<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/../../vendor/autoload.php';
use Firebase\JWT\JWT;
use Firebase\JWT\Key;

$headers = getallheaders();
$authHeader = $headers['Authorization'] ?? '';
if (preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
    $token = $matches[1];
    try {
        $decoded = JWT::decode($token, new Key('mySuperSecret123', 'HS256'));
        $userId = $decoded->id ?? null;
        if (!$userId) {
            http_response_code(401);
            echo json_encode(['success' => false, 'message' => 'Invalid token payload']);
            exit();
        }
        // Get user from DB
        $stmt = $pdo->prepare("SELECT * FROM users WHERE id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        if (!$user || $user['role'] !== 'student') {
            http_response_code(401);
            echo json_encode(['success' => false, 'message' => 'Unauthorized']);
            exit();
        }
    } catch (Exception $e) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Invalid token']);
        exit();
    }
} else {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'No token provided']);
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