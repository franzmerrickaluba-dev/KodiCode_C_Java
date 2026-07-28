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

        // Send activation email via SendGrid API v3 using env SMTP_* configuration
        $to = $data->email;
        $subject = 'KodiCode - Activate your account';
        // Build activation link that works in deployment and localhost
        $envBase = getenv('PUBLIC_BACKEND_URL') ?: '';
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host = $_SERVER['HTTP_HOST'] ?? '';
        $derivedBase = $host ? ($scheme . '://' . $host) : '';
        $fallbackBase = 'https://kodicodecjava-production-5d05.up.railway.app';
        $base = $envBase ?: ($derivedBase ?: $fallbackBase);
        $activateUrl = rtrim($base, '/') . '/api/auth/activate.php?token=' . urlencode($token);
        $plainText = "Hello " . $data->firstName . ",\n\n" .
                     "Thank you for registering with KodiCode. Please activate your account by clicking the link below:\n\n" .
                     $activateUrl . "\n\n" .
                     "If you did not register, please ignore this email.";

        $fromEmail = getenv('SMTP_FROM') ?: 'no-reply@kodicode.pro';
        $fromName  = getenv('SMTP_FROM_NAME') ?: 'KodiCode';
        $apiKey    = getenv('SMTP_PASS') ?: '';

        if ($apiKey) {
            $payload = [
                'personalizations' => [[
                    'to' => [[ 'email' => $to ]]
                ]],
                'from' => [
                    'email' => $fromEmail,
                    'name'  => $fromName,
                ],
                'subject' => $subject,
                'content' => [[
                    'type'  => 'text/plain',
                    'value' => $plainText,
                ]],
            ];

            try {
                $ch = curl_init('https://api.sendgrid.com/v3/mail/send');
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    'Authorization: Bearer ' . $apiKey,
                    'Content-Type: application/json',
                ]);
                curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                $responseBody = curl_exec($ch);
                $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                if ($responseBody === false) {
                    error_log('SendGrid error: ' . curl_error($ch));
                } elseif ($httpCode >= 400) {
                    error_log('SendGrid HTTP ' . $httpCode . ' response: ' . $responseBody);
                }
                curl_close($ch);
            } catch (Throwable $e) {
                error_log('SendGrid exception: ' . $e->getMessage());
            }
        } else {
            // Fallback: try PHP mail if API key not configured
            $headers = 'From: ' . $fromEmail . "\r\n" .
                       'Reply-To: ' . $fromEmail . "\r\n" .
                       'X-Mailer: PHP/' . phpversion();
            @mail($to, $subject, $plainText, $headers);
        }

        // Always log activation link for local testing
        error_log('Activation link for ' . $to . ': ' . $activateUrl);

        http_response_code(201);
        echo json_encode([
            'message' => 'Registration successful. Please check your email to activate your account.',
            // Include the link to aid local testing where email may not be delivered
            'activationLink' => $activateUrl
        ]);
    } catch(PDOException $e) {
        http_response_code(500);
        echo json_encode(['message' => 'Registration failed: ' . $e->getMessage()]);
    }
} else {
    http_response_code(400);
    echo json_encode(['message' => 'Missing required fields']);
}
?>