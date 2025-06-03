<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';
include_once '../config/jwt.php';

if (!isAuthenticated()) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

$user = getCurrentUser();
if ($user->role !== 'teacher') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

$classId = isset($_GET['classId']) ? $_GET['classId'] : null;

if (!$classId) {
    http_response_code(400);
    echo json_encode(['message' => 'Class ID is required']);
    exit();
}

try {
    $query = "SELECT id, title, description, due_date, created_at FROM assignments WHERE class_id = ? ORDER BY created_at DESC";
    $stmt = $db->prepare($query);
    $stmt->execute([$classId]);
    $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

    http_response_code(200);
    echo json_encode($assignments);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error fetching assignments: ' . $e->getMessage()]);
}
?> 