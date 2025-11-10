<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once __DIR__ . '/../../config/cors.php';
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Robust auth: parse bearer, validate, normalize payload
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
if (!in_array($role, ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

// Handle both JSON and FormData requests
if (isset($_POST['classId'])) {
    // FormData request (with potential file uploads)
    $classId = $_POST['classId'] ?? null;
    $title = $_POST['title'] ?? null;
    $description = $_POST['description'] ?? null;
    $dueDate = $_POST['dueDate'] ?? null;
    $attachment = $_FILES['attachment'] ?? null; // legacy single-file
    $attachments = $_FILES['attachments'] ?? null; // new multi-file array
} else {
    // JSON request (backward compatibility)
    $data = json_decode(file_get_contents("php://input"));
    $classId = $data->classId ?? null;
    $title = $data->title ?? null;
    $description = $data->description ?? null;
    $dueDate = $data->dueDate ?? null;
    $attachment = null;
    $attachments = null;
}

if (!$classId || !$title || !$description || !$dueDate) {
    http_response_code(400);
    echo json_encode(['message' => 'Missing required fields']);
    exit();
}

try {
    // Prepare upload directory
    $uploadDir = '../../uploads/assignments/';
    if (!is_dir($uploadDir)) { mkdir($uploadDir, 0755, true); }

    $allowedTypes = ['pdf','doc','docx','txt','jpg','jpeg','png'];
    $maxSize = 10 * 1024 * 1024; // 10MB

    // Collect uploaded paths
    $uploadedPaths = [];

    // Legacy single file support
    if ($attachment && $attachment['error'] === UPLOAD_ERR_OK) {
        $ext = strtolower(pathinfo($attachment['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, $allowedTypes)) { http_response_code(400); echo json_encode(['message'=>'Invalid file type']); exit(); }
        if ($attachment['size'] > $maxSize) { http_response_code(400); echo json_encode(['message'=>'File size too large']); exit(); }
        $fileName = uniqid() . '_' . time() . '.' . $ext;
        $fullPath = $uploadDir . $fileName;
        if (!move_uploaded_file($attachment['tmp_name'], $fullPath)) { http_response_code(500); echo json_encode(['message'=>'Failed to upload file']); exit(); }
        $uploadedPaths[] = 'uploads/assignments/' . $fileName;
    }

    // New multiple files support: attachments[] is a nested structure
    if ($attachments && isset($attachments['name']) && is_array($attachments['name'])) {
        $count = count($attachments['name']);
        for ($i = 0; $i < $count; $i++) {
            if (($attachments['error'][$i] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) { continue; }
            $name = $attachments['name'][$i];
            $tmp  = $attachments['tmp_name'][$i];
            $size = $attachments['size'][$i];
            $ext  = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            if (!in_array($ext, $allowedTypes)) { continue; }
            if ($size > $maxSize) { continue; }
            $fileName = uniqid() . '_' . time() . '_' . $i . '.' . $ext;
            $fullPath = $uploadDir . $fileName;
            if (move_uploaded_file($tmp, $fullPath)) {
                $uploadedPaths[] = 'uploads/assignments/' . $fileName;
            }
        }
    }

    // Insert assignment (keep attachment_path for backward compatibility: first file or NULL)
    $firstAttachment = $uploadedPaths[0] ?? null;
    if ($firstAttachment) {
        $query = "INSERT INTO assignments (class_id, title, description, due_date, attachment_path, created_at) VALUES (?, ?, ?, ?, ?, NOW())";
        $stmt = $db->prepare($query);
        $stmt->execute([$classId, $title, $description, $dueDate, $firstAttachment]);
    } else {
        $query = "INSERT INTO assignments (class_id, title, description, due_date, created_at) VALUES (?, ?, ?, ?, NOW())";
        $stmt = $db->prepare($query);
        $stmt->execute([$classId, $title, $description, $dueDate]);
    }

    $assignmentId = (int)$db->lastInsertId();

    // Ensure assignment_attachments table exists and insert any additional attachments
    if (!empty($uploadedPaths)) {
        $db->exec("CREATE TABLE IF NOT EXISTS assignment_attachments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            assignment_id INT NOT NULL,
            file_path VARCHAR(255) NOT NULL,
            original_filename VARCHAR(255) NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX (assignment_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        $ins = $db->prepare("INSERT INTO assignment_attachments (assignment_id, file_path, original_filename) VALUES (?, ?, ?)");

        // If we had a legacy single file, its original name may not be tracked; try from $_FILES
        if ($attachment && $attachment['error'] === UPLOAD_ERR_OK && $firstAttachment) {
            $ins->execute([$assignmentId, $firstAttachment, $attachment['name'] ?? basename($firstAttachment)]);
        }

        // For multiple attachments, iterate and store
        if ($attachments && isset($attachments['name']) && is_array($attachments['name'])) {
            $idx = 0;
            foreach ($uploadedPaths as $p) {
                // Skip first if it came from legacy single and already inserted
                if ($p === $firstAttachment && $attachment && $attachment['error'] === UPLOAD_ERR_OK) { $idx++; continue; }
                $orig = $attachments['name'][$idx] ?? basename($p);
                $ins->execute([$assignmentId, $p, $orig]);
                $idx++;
            }
        } elseif (count($uploadedPaths) > 1) {
            // Fallback: insert any remaining without known original names
            foreach ($uploadedPaths as $p) {
                if ($p === $firstAttachment) continue;
                $ins->execute([$assignmentId, $p, basename($p)]);
            }
        }
    }

    http_response_code(201);
    echo json_encode([
        'message' => 'Assignment created successfully',
        'assignmentId' => $assignmentId,
        'attachments' => $uploadedPaths
    ]);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error creating assignment: ' . $e->getMessage()]);
}
?>