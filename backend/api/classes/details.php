<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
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
if ($user->role !== 'teacher') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

$classIdOrCode = isset($_GET['id']) ? $_GET['id'] : null;

if (!$classIdOrCode) {
    http_response_code(400);
    echo json_encode(['message' => 'Class ID or Code is required']);
    exit();
}

try {
    $isNumeric = is_numeric($classIdOrCode);
    if ($isNumeric) {
        $query = "SELECT id, subject, section, schedule, edp_code, class_name, class_code, description, created_at FROM classes WHERE id = ? AND teacher_id = ?";
    } else {
        $query = "SELECT id, subject, section, schedule, edp_code, class_name, class_code, description, created_at FROM classes WHERE class_code = ? AND teacher_id = ?";
    }
    $stmt = $db->prepare($query);
    $stmt->execute([$classIdOrCode, $user->id]);
    $classDetails = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$classDetails) {
        http_response_code(404);
        echo json_encode(['message' => 'Class not found']);
        exit();
    }

    http_response_code(200);
    echo json_encode($classDetails);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error fetching class details: ' . $e->getMessage()]);
}
?> 