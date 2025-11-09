<?php
// Prevent PHP from outputting HTML errors
ini_set('display_errors', 0);
error_reporting(E_ALL);

// include centralized CORS configuration
include_once __DIR__ . '/../../cors.php';

// header("Access-Control-Allow-Origin: http://localhost:5173");
// header("Access-Control-Allow-Methods: POST, OPTIONS");
// header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
// header("Access-Control-Allow-Credentials: true");
// header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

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

    $query = "SELECT id, email, password, first_name, last_name, role FROM users WHERE email = ?";
    $stmt = $db->prepare($query);
    $stmt->execute([$data->email]);
    
    if ($stmt->rowCount() === 0) {
        throw new Exception('User not found');
    }

    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!password_verify($data->password, $row['password'])) {
        throw new Exception('Invalid password');
    }

    // Approval gate: enforce approval for non-admin users
    try {
        $roleLower = strtolower($row['role'] ?? '');
        if ($roleLower !== 'admin') {
            // Ensure approvals table exists
            $db->exec("CREATE TABLE IF NOT EXISTS user_approvals (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL UNIQUE,
                status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
                INDEX (user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

            // Check this user's status
            $ap = $db->prepare("SELECT status FROM user_approvals WHERE user_id = :uid");
            $ap->execute([':uid' => $row['id']]);
            $apRow = $ap->fetch(PDO::FETCH_ASSOC);

            if (!$apRow) {
                // No approval record: treat as legacy approved
            } elseif ($apRow['status'] === 'pending') {
                http_response_code(403);
                echo json_encode(['message' => 'Your registration is awaiting admin approval.']);
                exit;
            }
            if ($apRow['status'] === 'rejected') {
                http_response_code(403);
                echo json_encode(['message' => 'Your registration was rejected by the admin.']);
                exit;
            }
        }
    } catch (PDOException $e) {
        // Fail closed (block) for non-admins if approval check cannot be completed
        error_log('Approval check error: ' . $e->getMessage());
        http_response_code(403);
        echo json_encode(['message' => 'Login temporarily unavailable. Please try again later.']);
        exit;
    }

    // Generate JWT token - use the same key as validation
    $key = "mySuperSecretKey2025!@#"; // Ensure same key as jwt.php
    $payload = [
        'id' => $row['id'],
        'email' => $row['email'],
        'firstName' => $row['first_name'],
        'lastName' => $row['last_name'],
        'role' => $row['role'],
        'iat' => time(),
        'exp' => time() + 3600 // 1 hour expiration
    ];
    $token = \Firebase\JWT\JWT::encode($payload, $key, 'HS256');
    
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
}
?> 