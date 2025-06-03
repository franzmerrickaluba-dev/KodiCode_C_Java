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
if ($user->role !== 'student') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

try {
    $query = "SELECT c.id, c.class_name, c.class_code, c.description, 
                     CONCAT(u.first_name, ' ', u.last_name) as teacher_name
              FROM classes c
              JOIN users u ON c.teacher_id = u.id
              JOIN class_enrollments ce ON c.id = ce.class_id
              WHERE ce.student_id = ? AND ce.status = 'active'
              ORDER BY c.created_at DESC";
              
    $stmt = $db->prepare($query);
    $stmt->execute([$user->id]);
    
    $classes = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $classes[] = [
            'id' => $row['id'],
            'className' => $row['class_name'],
            'classCode' => $row['class_code'],
            'description' => $row['description'],
            'teacherName' => $row['teacher_name']
        ];
    }
    
    http_response_code(200);
    echo json_encode($classes);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error fetching classes: ' . $e->getMessage()]);
}
?> 