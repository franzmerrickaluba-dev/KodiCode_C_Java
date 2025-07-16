<?php
// Prevent PHP from outputting HTML errors
ini_set('display_errors', 0);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

try {
    include_once '../config/database.php';
    require_once '../config/jwt.php';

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

    // Generate JWT token
    global $key;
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