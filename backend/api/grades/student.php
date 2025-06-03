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
    // Get all grades for the student
    $query = "SELECT g.id, c.class_name, a.title as assignment_title, 
                     g.score, a.total_points, g.submitted_at
              FROM grades g
              JOIN assignments a ON g.assignment_id = a.id
              JOIN classes c ON a.class_id = c.id
              JOIN class_enrollments ce ON c.id = ce.class_id
              WHERE ce.student_id = ? 
              AND ce.status = 'active'
              ORDER BY g.submitted_at DESC";
    
    $stmt = $db->prepare($query);
    $stmt->execute([$decoded->id]);
    $grades = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'grades' => $grades
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error fetching grades: ' . $e->getMessage()]);
} 