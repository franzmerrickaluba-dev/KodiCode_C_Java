<?php
// Prevent PHP from outputting HTML errors
ini_set('display_errors', 0);
error_reporting(E_ALL);
// Log errors to stderr so Railway shows them
ini_set('log_errors', 1);
ini_set('error_log', 'php://stderr');

// Use central CORS handler (respects CORS_ORIGIN env and handles OPTIONS)
require_once __DIR__ . '/../../cors.php';
header("Content-Type: application/json; charset=UTF-8");

try {
    include_once __DIR__ . '/../../config/database.php';
    require_once __DIR__ . '/../../config/jwt.php';

    $database = new Database();
    $db = $database->getConnection();

    // Get the raw POST data
    $raw_data = file_get_contents("php://input");
    error_log("Received data: " . $raw_data); // Debug log

    $data = json_decode($raw_data);

    if (!$data) {
        throw new Exception('Invalid JSON data received');
    }

    if (empty($data->email) || empty($data->password)) {
        throw new Exception('Missing email or password');
    }

    // Ensure activation-related columns exist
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

    $query = "SELECT id, email, password, first_name, last_name, role, is_email_verified FROM users WHERE email = ?";
    $stmt = $db->prepare($query);
    $stmt->execute([$data->email]);
    
    if ($stmt->rowCount() === 0) {
        throw new Exception('User not found');
    }

    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!password_verify($data->password, $row['password'])) {
        throw new Exception('Invalid password');
    }

    // Email activation gate: block login if email not verified (except for admin roles)
    $roleLower = strtolower($row['role'] ?? '');
    if ($roleLower !== 'admin' && isset($row['is_email_verified']) && (int)$row['is_email_verified'] !== 1) {
        http_response_code(403);
        echo json_encode(['message' => 'Please activate your account from the link sent to your email before logging in.']);
        exit;
    }

    // Generate JWT token using shared helper (reads JWT_SECRET)
    $payload = [
        'id' => $row['id'],
        'email' => $row['email'],
        'firstName' => $row['first_name'],
        'lastName' => $row['last_name'],
        'role' => $row['role'],
        'iat' => time(),
        'exp' => time() + 3600 // 1 hour expiration
    ];
    $token = generateJWT($payload);
    
    // Return user data and token
    $user = [
        'id' => $row['id'],
        'email' => $row['email'],
        'firstName' => $row['first_name'],
        'lastName' => $row['last_name'],
        'role' => $row['role']
    ];
    
    http_response_code(200);
    echo json_encode([
        'message' => 'Login successful',
        'token' => $token,
        'user' => $user
    ]);

} catch (Exception $e) {
    error_log("Login error: " . $e->getMessage());
    http_response_code(401);
    echo json_encode(['message' => $e->getMessage()]);
} catch (PDOException $e) {
    error_log("Database error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['message' => 'Database error occurred']);
} catch (Throwable $e) {
    // Catch fatal errors (e.g., undefined function) and return JSON
    error_log("Fatal login error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['message' => 'Login failed due to a server error', 'error' => $e->getMessage()]);
}
?> 