<?php
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET, PUT');
header('Access-Control-Allow-Headers: Access-Control-Allow-Headers, Content-Type, Access-Control-Allow-Methods, Authorization, X-Requested-With');

include_once '../../config/database.php';
include_once '../../config/jwt.php';

$database = new Database();
$db = $database->getConnection();

$user = getCurrentUser();
if (!$user) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

if ($user['role'] !== 'student') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $query = 'SELECT id, firstName, lastName, email FROM users WHERE id = :id';
    $stmt = $db->prepare($query);
    $stmt->bindParam(':id', $user['id']);
    $stmt->execute();
    $profile = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($profile) {
        http_response_code(200);
        echo json_encode($profile);
    } else {
        http_response_code(404);
        echo json_encode(['message' => 'Profile not found']);
    }
} elseif ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!isset($data['firstName']) || !isset($data['lastName']) || !isset($data['email'])) {
        http_response_code(400);
        echo json_encode(['message' => 'Missing required fields']);
        exit();
    }

    $query = 'UPDATE users SET firstName = :firstName, lastName = :lastName, email = :email WHERE id = :id';
    $stmt = $db->prepare($query);
    $stmt->bindParam(':firstName', $data['firstName']);
    $stmt->bindParam(':lastName', $data['lastName']);
    $stmt->bindParam(':email', $data['email']);
    $stmt->bindParam(':id', $user['id']);

    if ($stmt->execute()) {
        http_response_code(200);
        echo json_encode(['message' => 'Profile updated successfully']);
    } else {
        http_response_code(500);
        echo json_encode(['message' => 'Failed to update profile']);
    }
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
} 