<?php
// Enable error reporting for debugging
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Add this at the very top, before any output
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Include JWT functions
include_once __DIR__ . '/../config/jwt.php';

// Simple database connection (same as working create.php)
try {
    $host = "localhost";
    $db_name = "kodi_code";
    $username = "root";
    $password = "";
    
    $db = new PDO("mysql:host=" . $host . ";dbname=" . $db_name, $username, $password);
    $db->exec("set names utf8");
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Check authentication
$headers = getallheaders();

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$classCode = $data['classCode'] ?? '';

// --- AUTHENTICATION SECTION ---
// Check authentication using direct JWT validation (same as working endpoints)
if (!isset($headers['Authorization'])) {
    http_response_code(401);
    echo json_encode(['message' => 'No authorization header']);
    exit();
}

// Extract token
$authHeader = $headers['Authorization'];
if (!preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid authorization format']);
    exit();
}

$token = $matches[1];

// Debug: Log the token for comparison
error_log('Join.php - Token received: ' . substr($token, 0, 20) . '...');

// Validate token using validateJWT function (same as working endpoints)
try {
    $decoded = validateJWT($token);
    error_log('Join.php - validateJWT result: ' . ($decoded ? 'SUCCESS' : 'NULL'));
    if ($decoded) {
        error_log('Join.php - Decoded user ID: ' . $decoded->id . ', Role: ' . $decoded->role);
    }
    if (!$decoded) {
        http_response_code(401);
        echo json_encode(['message' => 'Invalid token - validateJWT returned null']);
        exit();
    }
} catch (Exception $e) {
    error_log('Join.php - JWT Exception: ' . $e->getMessage());
    http_response_code(401);
    echo json_encode(['message' => 'Token validation failed: ' . $e->getMessage()]);
    exit();
}

// Check if user is student
if (!isset($decoded->role) || $decoded->role !== 'student') {
    http_response_code(403);
    echo json_encode(['message' => 'Access denied: Not a student']);
    exit();
}

$userId = (int) $decoded->id;
// --- END AUTHENTICATION SECTION ---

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