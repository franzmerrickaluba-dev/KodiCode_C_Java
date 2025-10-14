<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');

// Preflight check
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Include JWT functions
include_once '../../config/jwt.php';

// Simple database connection
try {
    $host = "localhost";
    $db_name = "kodi_code";
    $username = "root";
    $password = "";
    
    $db = new PDO("mysql:host=" . $host . ";dbname=" . $db_name, $username, $password);
    $db->exec("set names utf8");
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Get teacher ID from JWT token
$headers = getallheaders();
if (!isset($headers['Authorization'])) {
    http_response_code(401);
    echo json_encode(['message' => 'No token provided']);
    exit();
}

$token = str_replace('Bearer ', '', $headers['Authorization']);
$user = validateJWT($token);

if (!$user) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid token']);
    exit();
}

if ($user->role !== 'teacher' && $user->role !== 'admin') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden - not a teacher or admin']);
    exit();
}

$teacher_id = $user->id;

// Get class_id from query parameter if provided
$class_id = isset($_GET['classId']) ? intval($_GET['classId']) : null;

try {
    // Always filter by class_id if provided
    $query = "SELECT a.id, a.title, a.content, a.created_at as createdAt, c.class_name
              FROM announcements a
              JOIN classes c ON a.class_id = c.id
              WHERE c.teacher_id = :teacherId";
    
    $params = [':teacherId' => $teacher_id];
    
    if ($class_id) {
        $query .= " AND a.class_id = :classId";
        $params[':classId'] = $class_id;
    }
    
    $query .= " ORDER BY a.created_at DESC";
    
    $stmt = $db->prepare($query);
    foreach ($params as $key => $value) {
        $stmt->bindValue($key, $value);
    }
    
    $stmt->execute();
    $announcements = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'status' => 'success',
        'data' => $announcements
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Server error', 
        'error' => $e->getMessage()
    ]);
}
?>
