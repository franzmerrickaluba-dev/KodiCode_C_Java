<?php
// Error reporting
ini_set('display_errors', 0);
error_reporting(E_ALL);

// CORS and content type headers are handled by cors.php
require_once __DIR__ . '/../../config/cors.php';

// Set JSON content type with charset
header('Content-Type: application/json; charset=UTF-8');

// Include JWT and database configuration
require_once __DIR__ . '/../../config/jwt.php';
require_once __DIR__ . '/../../config/database.php';

// Database connection (env-aware)
try {
    $database = new Database();
    $db = $database->getConnection();
    $db->exec("set names utf8");
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Get teacher ID and role from JWT token (robust parsing)
$token = getBearerToken();
if (!$token) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

$decoded = validateJWT($token);
if (!$decoded) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid token']);
    exit();
}

$payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
$roleRaw = $payload['role'] ?? ($payload['user_role'] ?? ($payload['type'] ?? ''));
$role = strtolower(trim((string)$roleRaw));
if ($role !== 'teacher' && $role !== 'admin') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden - not a teacher or admin']);
    exit();
}

$teacher_id = (int)($payload['id'] ?? ($payload['user_id'] ?? ($payload['teacher_id'] ?? 0)));

// Get class_id from query parameter if provided
$class_id = isset($_GET['classId']) ? intval($_GET['classId']) : null;

try {
    // Base query
    $query = "SELECT a.id, a.title, a.content, a.created_at as createdAt, c.class_name
              FROM announcements a
              JOIN classes c ON a.class_id = c.id";
    $params = [];

    // Filter by teacher if role is teacher
    if ($role === 'teacher') {
        $query .= " WHERE c.teacher_id = :teacherId";
        $params[':teacherId'] = $teacher_id;
    } else {
        // admin: no teacher filter
        $query .= " WHERE 1=1";
    }
    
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
