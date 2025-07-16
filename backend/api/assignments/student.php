<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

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
    $query = 'SELECT a.id, a.title, a.description, a.due_date as dueDate, 
                     a.created_at as createdAt, c.class_name as className,
                     COALESCE(s.status, "pending") as status,
                     s.grade
              FROM assignments a
              JOIN classes c ON a.class_id = c.id
              JOIN class_enrollments ce ON c.id = ce.class_id
              LEFT JOIN assignment_submissions s ON a.id = s.assignment_id AND s.student_id = :studentId
              WHERE ce.student_id = :studentId
              AND ce.status = "active"
              ORDER BY a.due_date ASC';
              
    $stmt = $db->prepare($query);
    $stmt->bindParam(':studentId', $user['id']);
    $stmt->execute();
    
    $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    http_response_code(200);
    echo json_encode($assignments);
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
} 