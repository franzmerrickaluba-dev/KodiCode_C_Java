<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Authorization, Content-Type");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

header("Content-Type: application/json; charset=UTF-8");

include_once '../../config/database.php';
require_once '../../config/jwt.php';

// Check if user is authenticated
$headers = getallheaders();
if (!isset($headers['Authorization'])) {
    http_response_code(401);
    echo json_encode(['message' => 'No token provided']);
    exit();
}

$token = str_replace('Bearer ', '', $headers['Authorization']);
$decoded = validateToken($token);

if (!$decoded) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid token']);
    exit();
}

// Check if user is a teacher
if ($decoded->role !== 'teacher') {
    http_response_code(403);
    echo json_encode(['message' => 'Access denied']);
    exit();
}

try {
    // Get all students in teacher's classes
    $query = "SELECT DISTINCT u.id, u.first_name, u.last_name, u.email, c.class_name 
              FROM users u 
              JOIN class_enrollments ce ON u.id = ce.student_id 
              JOIN classes c ON ce.class_id = c.id 
              WHERE c.teacher_id = ? 
              AND ce.status = 'active' 
              ORDER BY u.first_name, u.last_name";
    
    $stmt = $db->prepare($query);
    $stmt->execute([$decoded->id]);
    $students = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'students' => $students
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error fetching students: ' . $e->getMessage()]);
}