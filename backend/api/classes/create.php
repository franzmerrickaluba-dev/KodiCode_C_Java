<?php
// ===== CORS HEADERS =====
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

include_once '../config/database.php';
include_once '../config/jwt.php';

// ===== AUTH CHECK =====
if (!isAuthenticated()) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

$user = getCurrentUser();
if (!$user || !isset($user->role)) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid or expired token']);
    exit();
}

if ($user->role !== 'teacher') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

// ===== VALIDATE INPUT =====
$data = json_decode(file_get_contents("php://input"));
if (empty($data->subject) || empty($data->className) || empty($data->classCode)) {
    http_response_code(400);
    echo json_encode(['message' => 'Subject, Class Name, and Class Code are required']);
    exit();
}

// ===== DATABASE INIT =====
$database = new Database();
$db = $database->getConnection();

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
    $teacher_id = $user->id;

    // Use provided class code or generate one if not provided
    $classCode = $data->classCode;
    // Ensure class code is unique
    $checkQuery = "SELECT id FROM classes WHERE class_code = ?";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->execute([$classCode]);
    if ($checkStmt->rowCount() > 0) {
        http_response_code(409);
        echo json_encode(['message' => 'Class code already exists']);
        exit();
    }

    $query = "INSERT INTO classes (teacher_id, subject, section, schedule, edp_code, class_name, class_code, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    $stmt = $db->prepare($query);
    $stmt->execute([
        $teacher_id,
        $data->subject,
        $data->section ?? '',
        $data->schedule ?? '',
        $data->edpCode ?? '',
        $data->className,
        $classCode,
        $data->description ?? ''
    ]);

    $newClassId = $db->lastInsertId();

    http_response_code(201);
    echo json_encode([
        'message' => 'Class created successfully',
        'classCode' => $classCode,
        'id' => $newClassId
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'message' => 'Error creating class',
        'error' => $e->getMessage()
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'message' => 'General error',
        'error' => $e->getMessage()
    ]);
}
?>
