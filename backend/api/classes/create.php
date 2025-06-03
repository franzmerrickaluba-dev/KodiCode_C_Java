<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';
include_once '../config/jwt.php';

if (!isAuthenticated()) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

$user = getCurrentUser();
if ($user->role !== 'teacher') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$data = json_decode(file_get_contents("php://input"));
if (empty($data->className)) {
    http_response_code(400);
    echo json_encode(['message' => 'Class name is required']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

// Generate a unique class code
function generateClassCode($length = 6) {
    $characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    $code = '';
    for ($i = 0; $i < $length; $i++) {
        $code .= $characters[rand(0, strlen($characters) - 1)];
    }
    return $code;
}

try {
    // Ensure class code is unique
    do {
        $classCode = generateClassCode();
        $checkQuery = "SELECT id FROM classes WHERE class_code = ?";
        $checkStmt = $db->prepare($checkQuery);
        $checkStmt->execute([$classCode]);
    } while ($checkStmt->rowCount() > 0);

    $query = "INSERT INTO classes (teacher_id, class_name, class_code, description) VALUES (?, ?, ?, ?)";
    $stmt = $db->prepare($query);
    $stmt->execute([
        $user->id,
        $data->className,
        $classCode,
        $data->description ?? ''
    ]);

    http_response_code(201);
    echo json_encode(['message' => 'Class created successfully', 'classCode' => $classCode]);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error creating class: ' . $e->getMessage()]);
}
?> 