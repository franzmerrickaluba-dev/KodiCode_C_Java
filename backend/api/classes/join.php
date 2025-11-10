<?php
require_once __DIR__ . '/../../cors.php';
header('Content-Type: application/json');

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Auth
$token = getBearerToken();
if (!$token) { http_response_code(401); echo json_encode(['message' => 'No authorization header']); exit(); }
$decoded = validateJWT($token);
if (!$decoded) { http_response_code(401); echo json_encode(['message' => 'Invalid token']); exit(); }
$payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
$role = strtolower($payload['role'] ?? '');
if ($role !== 'student') { http_response_code(403); echo json_encode(['message' => 'Access denied: Not a student']); exit(); }
$userId = (int)($payload['id'] ?? ($payload['user_id'] ?? 0));
if ($userId <= 0) { http_response_code(401); echo json_encode(['message' => 'Invalid token payload']); exit(); }

// DB
try {
    $db = (new Database())->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$classCode = $data['classCode'] ?? '';

if (!$classCode) { // userId check moved into the above block
    http_response_code(400);
    echo json_encode(['message' => 'Missing class code.']);
    exit();
}

// Find class by code
$stmt = $db->prepare("SELECT id FROM classes WHERE class_code = ?");
$stmt->execute([$classCode]);
$class = $stmt->fetch(PDO::FETCH_ASSOC); // Fetch as associative array for easier access

if (!$class) {
    http_response_code(404);
    echo json_encode(['message' => 'Class not found.']);
    exit();
}

// Check if already enrolled
$stmt = $db->prepare("SELECT * FROM class_enrollments WHERE class_id = ? AND student_id = ?");
$stmt->execute([$class['id'], $userId]);
if ($stmt->fetch()) {
    http_response_code(400);
    echo json_encode(['message' => 'Already enrolled.']);
    exit();
}

// Enroll student
$stmt = $db->prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)");
$stmt->execute([$class['id'], $userId]);

http_response_code(200); // Explicitly set 200 OK status for success
echo json_encode(['message' => 'Joined class successfully!']);
?>