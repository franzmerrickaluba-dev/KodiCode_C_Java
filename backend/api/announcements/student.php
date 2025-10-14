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
        // Get class_id from query parameter if provided
    $class_id = isset($_GET['classId']) ? intval($_GET['classId']) : null;
    
    $query = 'SELECT a.id, a.title, a.content, a.created_at as createdAt, c.class_name as className, c.id as classId
              FROM announcements a
              JOIN classes c ON a.class_id = c.id
              JOIN class_enrollments ce ON c.id = ce.class_id
              WHERE ce.student_id = :studentId
              AND ce.status = "active"';
              
    if ($class_id) {
        $query .= ' AND a.class_id = :classId';
    }
    
    $query .= ' ORDER BY a.created_at DESC';
              
        $stmt = $db->prepare($query);
    $stmt->bindParam(':studentId', $user->id);
    
    if ($class_id) {
        $stmt->bindParam(':classId', $class_id, PDO::PARAM_INT);
    }
    
    $stmt->execute();
    
    $announcements = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    http_response_code(200);
    echo json_encode([
        'status' => 'success',
        'data' => $announcements
    ]);
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
} 