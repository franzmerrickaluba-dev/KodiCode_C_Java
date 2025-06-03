<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../../config/database.php';
include_once '../../config/jwt.php';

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

// Check if user is a student
if ($decoded->role !== 'student') {
    http_response_code(403);
    echo json_encode(['message' => 'Access denied']);
    exit();
}

try {
    // Get all teachers
    $teacherQuery = "SELECT u.id, u.first_name, u.last_name, u.email, c.class_name 
                    FROM users u 
                    JOIN classes c ON u.id = c.teacher_id 
                    JOIN class_enrollments ce ON c.id = ce.class_id 
                    WHERE ce.student_id = ? AND ce.status = 'active' 
                    GROUP BY u.id";
    
    $teacherStmt = $db->prepare($teacherQuery);
    $teacherStmt->execute([$decoded->id]);
    $teachers = $teacherStmt->fetchAll(PDO::FETCH_ASSOC);

    // Get all students in the same classes
    $studentQuery = "SELECT DISTINCT u.id, u.first_name, u.last_name, u.email, c.class_name 
                    FROM users u 
                    JOIN class_enrollments ce1 ON u.id = ce1.student_id 
                    JOIN class_enrollments ce2 ON ce1.class_id = ce2.class_id 
                    JOIN classes c ON ce1.class_id = c.id 
                    WHERE ce2.student_id = ? 
                    AND ce1.status = 'active' 
                    AND ce2.status = 'active' 
                    AND u.id != ?";
    
    $studentStmt = $db->prepare($studentQuery);
    $studentStmt->execute([$decoded->id, $decoded->id]);
    $students = $studentStmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'teachers' => $teachers,
        'students' => $students
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error fetching people: ' . $e->getMessage()]);
} 