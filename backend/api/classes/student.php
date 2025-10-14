<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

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
if ($user->role !== 'student') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $query = "SELECT c.id, 
                     c.class_name as className, 
                     c.class_code as classCode,
                     c.description, 
                     CONCAT(u.first_name, ' ', u.last_name) as teacherName,
                     c.schedule as schedule,
                     c.created_at
              FROM classes c
              JOIN class_enrollments ce ON c.id = ce.class_id
              LEFT JOIN users u ON c.teacher_id = u.id
              WHERE ce.student_id = :studentId 
                AND ce.status = 'active'
                AND (ce.student_is_archived = 0 OR ce.student_is_archived IS NULL)
              ORDER BY c.class_name";

    $stmt = $db->prepare($query);
    $stmt->bindParam(':studentId', $user->id);
    $stmt->execute();

    $classes = $stmt->fetchAll(PDO::FETCH_ASSOC);

    http_response_code(200);
    echo json_encode($classes);
    exit();
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
    exit();
}
