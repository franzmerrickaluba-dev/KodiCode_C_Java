<?php
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET');
header('Access-Control-Allow-Headers: Access-Control-Allow-Headers, Content-Type, Access-Control-Allow-Methods, Authorization, X-Requested-With');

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

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $classId = isset($_GET['id']) ? $_GET['id'] : die();
    
    $query = 'SELECT c.id, c.class_name as className, c.class_code as classCode, 
                     c.description, CONCAT(u.firstName, " ", u.lastName) as teacherName
              FROM classes c
              JOIN users u ON c.teacher_id = u.id
              WHERE c.id = :classId';
              
    $stmt = $db->prepare($query);
    $stmt->bindParam(':classId', $classId);
    $stmt->execute();
    
    $class = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($class) {
        http_response_code(200);
        echo json_encode($class);
    } else {
        http_response_code(404);
        echo json_encode(['message' => 'Class not found']);
    }
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
} 