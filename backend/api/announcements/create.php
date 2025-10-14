<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

include_once '../config/database.php';
include_once '../config/jwt.php';

if (!isAuthenticated()) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

$user = getCurrentUser();
$role = isset($user->role) ? strtolower($user->role) : '';
if (!in_array($role, ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$raw = file_get_contents("php://input");
$data = json_decode($raw);

// Only require content
if (
    !isset($data->classId) ||
    !isset($data->content) || trim($data->content) === ""
) {
    http_response_code(400);
    echo json_encode([
        'message' => 'Missing required fields',
        'received' => $data,
        'raw' => $raw
    ]);
    exit();
}

// Use default title if not provided
$title = isset($data->title) && trim($data->title) !== "" ? $data->title : "Announcement";

$database = new Database();
$db = $database->getConnection();

try {
    $query = "INSERT INTO announcements (class_id, title, content, created_at) VALUES (?, ?, ?, NOW())";
    $stmt = $db->prepare($query);
    $stmt->execute([$data->classId, $title, $data->content]);
    http_response_code(201);
    echo json_encode(['message' => 'Announcement created']);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error creating announcement: ' . $e->getMessage()]);
}
?>