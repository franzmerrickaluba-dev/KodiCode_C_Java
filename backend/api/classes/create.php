<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');

// Preflight check
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Include JWT functions
include_once __DIR__ . '/../config/jwt.php';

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
    echo json_encode(['status' => 'error', 'message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Check authentication
$headers = getallheaders();
if (!isset($headers['Authorization'])) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'No authorization header']);
    exit();
}

// Extract token
$authHeader = $headers['Authorization'];
if (!preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Invalid authorization format']);
    exit();
}

$token = $matches[1];

// Validate token
try {
    $decoded = validateJWT($token);
    if (!$decoded) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Invalid token']);
        exit();
    }
} catch (Exception $e) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Token validation failed']);
    exit();
}

// Check if user is teacher or admin (case-insensitive)
$role = isset($decoded->role) ? strtolower($decoded->role) : '';
if (!in_array($role, ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Access denied: Requires teacher or admin role']);
    exit();
}

// Get and validate input data
$input = file_get_contents('php://input');
$data = json_decode($input, true);

// Debug: Log received data
error_log('Create class - Received data: ' . json_encode($data));

if (!$data || !isset($data['subject']) || !isset($data['className']) || !isset($data['classCode'])) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Missing required fields: subject, className, classCode']);
    exit();
}

// ===== GENERATE UNIQUE CLASS CODE =====
function generateClassCode($length = 6) {
    $characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    $code = '';
    for ($i = 0; $i < $length; $i++) {
        $code .= $characters[rand(0, strlen($characters) - 1)];
    }
    return $code;
}

try {
    // Use the logged-in teacher's user ID
    $teacher_id = $decoded->id;

    // Use provided class code
    $classCode = $data['classCode'];
    
    // Ensure class code is unique
    $checkQuery = "SELECT id FROM classes WHERE class_code = ?";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->execute([$classCode]);
    if ($checkStmt->rowCount() > 0) {
        http_response_code(409);
        echo json_encode(['status' => 'error', 'message' => 'Class code already exists']);
        exit();
    }

    // Insert new class
    $query = "INSERT INTO classes (teacher_id, subject, section, schedule, edp_code, class_name, class_code, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    $stmt = $db->prepare($query);
    
    // Debug: Log the values being inserted
    $insertValues = [
        $teacher_id,
        $data['subject'] ?? '',
        $data['section'] ?? '',
        $data['schedule'] ?? '',
        $data['edpCode'] ?? '',
        $data['className'] ?? '',
        $classCode,
        $data['description'] ?? ''
    ];
    error_log('Create class - Inserting values: ' . json_encode($insertValues));
    
    $result = $stmt->execute($insertValues);

    if ($result) {
        $newClassId = $db->lastInsertId();
        http_response_code(201);
        echo json_encode([
            'status' => 'success',
            'message' => 'Class created successfully',
            'data' => [
                'id' => $newClassId,
                'classCode' => $classCode
            ]
        ]);
    } else {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Failed to create class']);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database error: ' . $e->getMessage()
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'General error: ' . $e->getMessage()
    ]);
}
?>
