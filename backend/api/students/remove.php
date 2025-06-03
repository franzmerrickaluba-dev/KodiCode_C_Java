<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");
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

$data = json_decode(file_get_contents("php://input"));

if (!isset($data->classId) || !isset($data->studentId)) {
    http_response_code(400);
    echo json_encode(['message' => 'Missing required fields']);
    exit();
}

try {
    $query = "UPDATE class_enrollments SET status = 'inactive' WHERE class_id = ? AND student_id = ?";
    $stmt = $db->prepare($query);
    $stmt->execute([$data->classId, $data->studentId]);

    http_response_code(200);
    echo json_encode(['message' => 'Student removed successfully']);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error removing student: ' . $e->getMessage()]);
}
?> 