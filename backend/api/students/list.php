<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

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
    $query = "SELECT u.id, u.first_name, u.last_name, u.email FROM users u JOIN class_enrollments ce ON u.id = ce.student_id WHERE ce.class_id = ? AND ce.status = 'active'";
    $stmt = $db->prepare($query);
    $stmt->execute([$classId]);
    $students = $stmt->fetchAll(PDO::FETCH_ASSOC);

    http_response_code(200);
    echo json_encode($students);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error fetching students: ' . $e->getMessage()]);
}
?>