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
    // Debug info
    $debug = [
        'user_id' => $user->id,
        'user_role' => $user->role,
        'user_email' => $user->email ?? 'N/A'
    ];
    
    // Check enrollments for this user
    $enrollQuery = 'SELECT ce.class_id, c.class_name, ce.status 
                   FROM class_enrollments ce 
                   JOIN classes c ON ce.class_id = c.id 
                   WHERE ce.student_id = :studentId';
    $enrollStmt = $db->prepare($enrollQuery);
    $enrollStmt->bindParam(':studentId', $user->id);
    $enrollStmt->execute();
    $enrollments = $enrollStmt->fetchAll(PDO::FETCH_ASSOC);
    $debug['enrollments'] = $enrollments;
    
    // Check assignments in enrolled classes
    $assignQuery = 'SELECT a.id, a.title, a.class_id, c.class_name
                   FROM assignments a
                   JOIN classes c ON a.class_id = c.id
                   JOIN class_enrollments ce ON c.id = ce.class_id
                   WHERE ce.student_id = :studentId
                   AND ce.status = "active"';
    $assignStmt = $db->prepare($assignQuery);
    $assignStmt->bindParam(':studentId', $user->id);
    $assignStmt->execute();
    $availableAssignments = $assignStmt->fetchAll(PDO::FETCH_ASSOC);
    $debug['available_assignments'] = $availableAssignments;
    
    // Main query
    $query = 'SELECT a.id, a.title, a.description, a.due_date as dueDate, 
                     a.created_at as createdAt, a.attachment_path as attachmentPath,
                     c.class_name as className,
                     CASE 
                         WHEN s.id IS NOT NULL THEN "submitted"
                         ELSE "pending"
                     END as status,
                     s.grade,
                     s.feedback
              FROM assignments a
              JOIN classes c ON a.class_id = c.id
              JOIN class_enrollments ce ON c.id = ce.class_id
              LEFT JOIN submissions s ON a.id = s.assignment_id AND s.student_id = :studentId
              WHERE ce.student_id = :studentId
              AND ce.status = "active"
              ORDER BY a.due_date ASC';

    $stmt = $db->prepare($query);
    $stmt->bindParam(':studentId', $user->id);
    $stmt->execute();

    $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

    http_response_code(200);
    echo json_encode([
        "debug" => $debug,
        "assignments" => $assignments
    ]);
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
}
?>
