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
    include_once __DIR__ . '/../../config/database.php';

    $database = new Database();
    $db = $database->getConnection();

    // Parse JSON body
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    if (!$data) {
        throw new Exception('Invalid JSON data received');
    }

    $email = trim($data['email'] ?? '');
    $newPassword = $data['new_password'] ?? '';
    $confirmPassword = $data['confirm_password'] ?? '';

    if ($email === '' || $newPassword === '' || $confirmPassword === '') {
        throw new Exception('Email and both password fields are required');
    }
    if ($newPassword !== $confirmPassword) {
        throw new Exception('Passwords do not match');
    }
    if (strlen($newPassword) < 6) {
        throw new Exception('Password must be at least 6 characters');
    }

    // Ensure user exists
    $stmt = $db->prepare('SELECT id FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$user) {
        throw new Exception('User not found');
    }

    // Update password (hash securely)
    $hash = password_hash($newPassword, PASSWORD_BCRYPT);
    $upd = $db->prepare('UPDATE users SET password = ? WHERE id = ?');
    $upd->execute([$hash, $user['id']]);

    http_response_code(200);
    echo json_encode([
        'success' => true,
        'message' => 'Password has been reset successfully.'
    ]);

} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([ 'success' => false, 'message' => $e->getMessage() ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([ 'success' => false, 'message' => 'Database error occurred' ]);
}
