<?php
require_once __DIR__ . '/../../cors.php';
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

include_once __DIR__ . '/../../config/database.php';

$database = new Database();
$db = $database->getConnection();

// Ensure activation-related columns exist on users table
$ensureCol = function(string $name, string $ddl) use ($db) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=:n";
    $st = $db->prepare($sql);
    $st->execute([':n' => $name]);
    $exists = (int)$st->fetch(PDO::FETCH_ASSOC)['c'] > 0;
    if (!$exists) {
        try { $db->exec($ddl); } catch (Throwable $e) { /* ignore */ }
    }
};

$ensureCol('is_email_verified', "ALTER TABLE users ADD COLUMN is_email_verified TINYINT(1) NOT NULL DEFAULT 0");
$ensureCol('activation_token', "ALTER TABLE users ADD COLUMN activation_token VARCHAR(255) NULL");
$ensureCol('activation_expires', "ALTER TABLE users ADD COLUMN activation_expires DATETIME NULL");

$data = json_decode(file_get_contents("php://input"));

if (
    !empty($data->email) &&
    !empty($data->password) &&
    !empty($data->firstName) &&
    !empty($data->lastName) &&
    !empty($data->role)
) {
    // Check if email already exists
    $check_query = "SELECT id FROM users WHERE email = ?";
    $check_stmt = $db->prepare($check_query);
    $check_stmt->execute([$data->email]);
    
    if ($check_stmt->rowCount() > 0) {
        http_response_code(400);
        echo json_encode(['message' => 'Email already exists']);
        exit();
    }
    
    // Hash password
    $hashed_password = password_hash($data->password, PASSWORD_DEFAULT);

    // Generate activation token and expiry (24 hours)
    $token = bin2hex(random_bytes(32));
    $expiresSql = "DATE_ADD(NOW(), INTERVAL 1 DAY)";

    // Insert new user with activation fields
    $query = "INSERT INTO users (email, password, first_name, last_name, role, is_email_verified, activation_token, activation_expires)
              VALUES (?, ?, ?, ?, ?, 0, ?, $expiresSql)";
    $stmt = $db->prepare($query);
    
    try {
        $stmt->execute([
            $data->email,
            $hashed_password,
            $data->firstName,
            $data->lastName,
            $data->role,
            $token
        ]);

        // Send activation email (simple mail; configure SMTP on server)
        $to = $data->email;
        $subject = 'KodiCode - Activate your account';
        $activateUrl = 'https://kodicode.pro/activate?token=' . urlencode($token);
        $message = "Hello " . $data->firstName . ",\n\n" .
                   "Thank you for registering with KodiCode. Please activate your account by clicking the link below:\n\n" .
                   $activateUrl . "\n\n" .
                   "If you did not register, please ignore this email.";
        $headers = 'From: no-reply@kodicode.pro' . "\r\n" .
                   'Reply-To: no-reply@kodicode.pro' . "\r\n" .
                   'X-Mailer: PHP/' . phpversion();

        // Suppress errors from mail() to avoid breaking API; you can replace with PHPMailer later
        @mail($to, $subject, $message, $headers);

        http_response_code(201);
        echo json_encode(['message' => 'Registration successful. Please check your email to activate your account.']);
    } catch(PDOException $e) {
        http_response_code(500);
        echo json_encode(['message' => 'Registration failed: ' . $e->getMessage()]);
    }
} else {
    http_response_code(400);
    echo json_encode(['message' => 'Missing required fields']);
}
?>