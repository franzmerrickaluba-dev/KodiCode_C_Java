<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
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
$role = isset($user->role) ? strtolower($user->role) : '';
if (!in_array($role, ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

// Handle both JSON and FormData requests
if (isset($_POST['classId'])) {
    // FormData request (with potential file upload)
    $classId = $_POST['classId'] ?? null;
    $title = $_POST['title'] ?? null;
    $description = $_POST['description'] ?? null;
    $dueDate = $_POST['dueDate'] ?? null;
    $attachment = $_FILES['attachment'] ?? null;
} else {
    // JSON request (backward compatibility)
    $data = json_decode(file_get_contents("php://input"));
    $classId = $data->classId ?? null;
    $title = $data->title ?? null;
    $description = $data->description ?? null;
    $dueDate = $data->dueDate ?? null;
    $attachment = null;
}

if (!$classId || !$title || !$description || !$dueDate) {
    http_response_code(400);
    echo json_encode(['message' => 'Missing required fields']);
    exit();
}

try {
    // Handle file upload if present
    $attachmentPath = null;
    if ($attachment && $attachment['error'] === UPLOAD_ERR_OK) {
        $uploadDir = '../../uploads/assignments/';
        
        // Create upload directory if it doesn't exist
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }
        
        // Generate unique filename
        $fileExtension = pathinfo($attachment['name'], PATHINFO_EXTENSION);
        $fileName = uniqid() . '_' . time() . '.' . $fileExtension;
        $attachmentPath = $uploadDir . $fileName;
        
        // Validate file type and size
        $allowedTypes = ['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png'];
        if (!in_array(strtolower($fileExtension), $allowedTypes)) {
            http_response_code(400);
            echo json_encode(['message' => 'Invalid file type']);
            exit();
        }
        
        if ($attachment['size'] > 10 * 1024 * 1024) { // 10MB limit
            http_response_code(400);
            echo json_encode(['message' => 'File size too large']);
            exit();
        }
        
        // Move uploaded file
        if (!move_uploaded_file($attachment['tmp_name'], $attachmentPath)) {
            http_response_code(500);
            echo json_encode(['message' => 'Failed to upload file']);
            exit();
        }
        
        // Store relative path for database
        $attachmentPath = 'uploads/assignments/' . $fileName;
    }
    
    // Insert assignment with optional attachment
    if ($attachmentPath) {
        $query = "INSERT INTO assignments (class_id, title, description, due_date, attachment_path, created_at) VALUES (?, ?, ?, ?, ?, NOW())";
        $stmt = $db->prepare($query);
        $stmt->execute([$classId, $title, $description, $dueDate, $attachmentPath]);
    } else {
        $query = "INSERT INTO assignments (class_id, title, description, due_date, created_at) VALUES (?, ?, ?, ?, NOW())";
        $stmt = $db->prepare($query);
        $stmt->execute([$classId, $title, $description, $dueDate]);
    }

    http_response_code(201);
    echo json_encode([
        'message' => 'Assignment created successfully',
        'attachment' => $attachmentPath ? basename($attachmentPath) : null
    ]);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error creating assignment: ' . $e->getMessage()]);
}
?>