<?php
// Include CORS configuration first
require_once __DIR__ . '/cors.php';

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('error_log', __DIR__ . '/error.log');

// Log request details for debugging
error_log("\n=== New Request ===");
error_log("Request Method: " . $_SERVER['REQUEST_METHOD']);
error_log("Request URI: " . $_SERVER['REQUEST_URI']);
error_log("Headers: " . print_r(getallheaders(), true));

// Set content type for the actual request
header('Content-Type: application/json; charset=UTF-8');

// Log that we've passed preflight
error_log("Passed preflight check, processing request");

// Function to send JSON response
function sendJsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit();
}

// Function to handle errors
function handleError($message, $statusCode = 400) {
    $response = [
        'success' => false,
        'message' => $message,
        'timestamp' => date('c')
    ];
    
    // Log the error
    error_log("API Error ($statusCode): " . $message);
    
    sendJsonResponse($response, $statusCode);
}

// Include required files
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/jwt.php';

// Include JWT autoloader
require_once __DIR__ . '/../vendor/autoload.php';

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

// Handle file uploads
function handleFileUpload($file, $uploadDir, $allowedTypes, $maxSize = 10 * 1024 * 1024) {
    if ($file['error'] !== UPLOAD_ERR_OK) {
        throw new Exception('File upload failed', 400);
    }
    
    // Create upload directory if it doesn't exist
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }
    
    // Generate unique filename
    $fileExtension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    if (!in_array($fileExtension, $allowedTypes)) {
        throw new Exception('Invalid file type. Allowed types: ' . implode(', ', $allowedTypes), 400);
    }
    
    if ($file['size'] > $maxSize) {
        throw new Exception('File size too large. Maximum size: ' . ($maxSize / (1024 * 1024)) . 'MB', 400);
    }
    
    $fileName = uniqid() . '_' . time() . '.' . $fileExtension;
    $filePath = $uploadDir . $fileName;
    
    if (!move_uploaded_file($file['tmp_name'], $filePath)) {
        throw new Exception('Failed to save uploaded file', 500);
    }
    
    return [
        'path' => str_replace('../../', '', $filePath),
        'name' => $file['name'],
        'size' => $file['size'],
        'type' => $file['type']
    ];
}

// Database connection
try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Get request data - handle both JSON and form-data
    $data = [];
    $files = [];
    
    if (!empty($_POST) || !empty($_FILES)) {
        // Handle form-data
        $data = $_POST;
        $files = $_FILES;
        
        // Debug: Log the incoming request
        error_log('POST data: ' . print_r($data, true));
        error_log('FILES data: ' . print_r($files, true));
        
        // Handle file uploads if present
        if (!empty($_FILES['files'])) {
            // Handle single file or multiple files
            $files = [];
            if (is_array($_FILES['files']['name'])) {
                // Multiple files
                $fileCount = count($_FILES['files']['name']);
                for ($i = 0; $i < $fileCount; $i++) {
                    $files[] = [
                        'name' => $_FILES['files']['name'][$i],
                        'type' => $_FILES['files']['type'][$i],
                        'tmp_name' => $_FILES['files']['tmp_name'][$i],
                        'error' => $_FILES['files']['error'][$i],
                        'size' => $_FILES['files']['size'][$i]
                    ];
                }
            } else {
                // Single file
                $files[] = $_FILES['files'];
            }
        }
    } else {
        // Handle JSON
        $input = file_get_contents('php://input');
        $data = json_decode($input, true) ?: [];
        
        // Debug: Log the JSON input
        error_log('JSON input: ' . $input);
    }
    
    // Validate request method
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        throw new Exception('Method not allowed', 405);
    }
    
    // Check if type is provided
    if (empty($data['type'])) {
        throw new Exception('Missing required field: type', 400);
    }
    
    // Route to appropriate handler based on type
    $result = [];
    switch ($data['type']) {
        case 'submission':
            $result = handleSubmission($db, $data, $files);
            break;
        case 'assignment':
            $result = handleAssignment($db, $data, $files);
            break;
        case 'announcement':
            $result = handleAnnouncement($db, $data);
            break;
        case 'class':
            $result = handleClass($db, $data);
            break;
        default:
            throw new Exception('Invalid type specified', 400);
    }
    
    // Return success response
    http_response_code(201);
    echo json_encode([
        'status' => 'success',
        'data' => $result
    ]);
    
} catch (Exception $e) {
    http_response_code($e->getCode() >= 400 && $e->getCode() < 600 ? $e->getCode() : 500);
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage(),
        'code' => $e->getCode()
    ]);
}


// Handle submission creation
function handleSubmission($db, $data, $files = []) {
    // Debug: Log the input
    error_log('handleSubmission called with data: ' . print_r($data, true));
    
    // Validate required fields
    $required = ['assignmentId'];
    foreach ($required as $field) {
        if (empty($data[$field])) {
            throw new Exception("Missing required field: $field", 400);
        }
    }
    
    // At least one of answer or files must be provided
    if (empty($data['answer']) && empty($_FILES)) {
        throw new Exception("Either answer text or files must be provided", 400);
    }
    
    // Get user from JWT
    $user = getCurrentUser();
    if (!$user) {
        throw new Exception('Unauthorized - Please log in to submit assignments', 401);
    }
    
    // Start transaction
    $db->beginTransaction();
    
    try {
        // Debug: Log the user and assignment ID
        error_log("User ID: " . $user->id);
        error_log("Assignment ID: " . $data['assignmentId']);
        // Insert submission
        $query = "INSERT INTO submissions (assignment_id, student_id, answer, submitted_at) 
                  VALUES (:assignment_id, :student_id, :answer, NOW())";
        
        $stmt = $db->prepare($query);
        $stmt->bindValue(':assignment_id', $data['assignmentId'], PDO::PARAM_INT);
        $stmt->bindValue(':student_id', $user->id, PDO::PARAM_INT);
        $stmt->bindValue(':answer', $data['answer'] ?? '');
        
        if (!$stmt->execute()) {
            throw new Exception('Failed to create submission: ' . implode(' ', $stmt->errorInfo()), 500);
        }
        
        $submissionId = $db->lastInsertId();
        $uploadedFiles = [];
        
        // Handle file uploads if present
        if (!empty($_FILES)) {
            error_log('Processing uploaded files: ' . print_r($_FILES, true));
            
            // Create upload directory if it doesn't exist
            $uploadDir = __DIR__ . '/../../uploads/submissions/' . $user->id . '/' . $data['assignmentId'] . '/';
            if (!file_exists($uploadDir)) {
                mkdir($uploadDir, 0777, true);
            }
            
            // Helper to process one file with .c/.java-only rule and possibly read as answer
            $processOne = function($file) use (&$uploadedFiles, &$data, $uploadDir, $db, $submissionId) {
                $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
                if (!in_array($ext, ['c','java'], true)) {
                    throw new Exception('Only .c or .java files are allowed for attachments', 400);
                }
                // If no text answer yet, try to read from this code file
                if (empty($data['answer']) && isset($file['tmp_name']) && is_readable($file['tmp_name'])) {
                    $code = @file_get_contents($file['tmp_name']);
                    if ($code !== false) {
                        $data['answer'] = (string)$code;
                    }
                }
                $uploadInfo = processFileUpload($file, $uploadDir, $db, $submissionId);
                if ($uploadInfo) {
                    $uploadedFiles[] = $uploadInfo;
                }
            };
            
            // Process each uploaded file
            foreach ($_FILES as $fileKey => $fileArray) {
                if (is_array($fileArray['name'])) {
                    // Multiple files
                    foreach ($fileArray['name'] as $index => $name) {
                        if ($fileArray['error'][$index] === UPLOAD_ERR_OK) {
                            $file = [
                                'name' => $fileArray['name'][$index],
                                'type' => $fileArray['type'][$index],
                                'tmp_name' => $fileArray['tmp_name'][$index],
                                'error' => $fileArray['error'][$index],
                                'size' => $fileArray['size'][$index]
                            ];
                            $processOne($file);
                        }
                    }
                } else {
                    // Single file
                    if ($fileArray['error'] === UPLOAD_ERR_OK) {
                        $processOne($fileArray);
                    }
                }
            }
        }
        
        // Auto-grade or set zero if answer empty
        $grade = null;
        $feedback = '';
        
        if (isset($data['answer']) && trim((string)$data['answer']) === '') {
            $grade = 0;
            $feedback = 'No answer content detected. Empty submission (uploaded code had no content).';
            // Persist zero grade immediately
            $updateQuery = "UPDATE submissions SET grade = :grade, feedback = :feedback WHERE id = :id";
            $updateStmt = $db->prepare($updateQuery);
            $updateStmt->execute([
                ':grade' => $grade,
                ':feedback' => $feedback,
                ':id' => $submissionId
            ]);
        } elseif (!empty($data['answer'])) {
            $grade = autoGradeSubmission($data['answer']);
            $feedback = "Auto-graded with score: $grade/100";
            
            // Update submission with grade
            $updateQuery = "UPDATE submissions SET grade = :grade, feedback = :feedback WHERE id = :id";
            $updateStmt = $db->prepare($updateQuery);
            $updateStmt->execute([
                ':grade' => $grade,
                ':feedback' => $feedback,
                ':id' => $submissionId
            ]);
        }
        
        // Commit transaction
        $db->commit();
        
        return [
            'id' => $submissionId,
            'grade' => $grade,
            'feedback' => $feedback,
            'attachments' => $uploadedFiles,
            'submittedAt' => date('c')
        ];
        
    } catch (Exception $e) {
        // Rollback transaction on error
        $db->rollBack();
        throw $e;
    }
}

// Handle assignment creation
function handleAssignment($db, $data, $files = []) {
    // Validate required fields
    $required = ['classId', 'title', 'description', 'dueDate'];
    foreach ($required as $field) {
        if (empty($data[$field])) {
            throw new Exception("Missing required field: $field", 400);
        }
    }
    
    // Get user from JWT
    $user = getCurrentUser();
    if (!$user || $user->role !== 'teacher') {
        throw new Exception('Unauthorized', 403);
    }
    
    // Handle file upload if present
    $attachmentPath = null;
    if (!empty($files['attachment'])) {
        $uploadInfo = handleFileUpload(
            $files['attachment'],
            __DIR__ . '/../../uploads/assignments/',
            ['pdf', 'doc', 'docx', 'txt', 'zip', 'rar']
        );
        $attachmentPath = $uploadInfo['path'];
    }
    
    // Insert assignment
    $query = "INSERT INTO assignments (class_id, title, description, due_date, attachment_path, created_at) 
              VALUES (:class_id, :title, :description, :due_date, :attachment_path, NOW())";
    
    $stmt = $db->prepare($query);
    $stmt->bindParam(':class_id', $data['classId']);
    $stmt->bindParam(':title', $data['title']);
    $stmt->bindParam(':description', $data['description']);
    $stmt->bindParam(':due_date', $data['dueDate']);
    $stmt->bindParam(':attachment_path', $attachmentPath);
    
    if (!$stmt->execute()) {
        throw new Exception('Failed to create assignment: ' . implode(' ', $stmt->errorInfo()), 500);
    }
    
    return [
        'id' => $db->lastInsertId(),
        'title' => $data['title'],
        'description' => $data['description'],
        'dueDate' => $data['dueDate'],
        'attachment' => $attachmentPath
    ];
}

// Handle announcement creation
function handleAnnouncement($db, $data) {
    // Validate required fields
    $required = ['classId', 'content'];
    foreach ($required as $field) {
        if (empty($data[$field])) {
            throw new Exception("Missing required field: $field", 400);
        }
    }
    
    // Get user from JWT
    $user = getCurrentUser();
    if (!$user || $user->role !== 'teacher') {
        throw new Exception('Unauthorized', 403);
    }
    
    $title = !empty($data['title']) ? $data['title'] : 'Announcement';
    
    // Insert announcement
    $query = "INSERT INTO announcements (class_id, title, content, created_at) 
              VALUES (:class_id, :title, :content, NOW())";
    
    $stmt = $db->prepare($query);
    $stmt->bindParam(':class_id', $data['classId']);
    $stmt->bindParam(':title', $title);
    $stmt->bindParam(':content', $data['content']);
    
    if (!$stmt->execute()) {
        throw new Exception('Failed to create announcement: ' . implode(' ', $stmt->errorInfo()), 500);
    }
    
    return [
        'id' => $db->lastInsertId(),
        'title' => $title,
        'content' => $data['content'],
        'createdAt' => date('Y-m-d H:i:s')
    ];
}

// Handle class creation
function handleClass($db, $data) {
    // Validate required fields
    $required = ['subject', 'className', 'classCode'];
    foreach ($required as $field) {
        if (empty($data[$field])) {
            throw new Exception("Missing required field: $field", 400);
        }
    }
    
    // Get user from JWT
    $user = getCurrentUser();
    if (!$user || $user->role !== 'teacher') {
        throw new Exception('Unauthorized', 403);
    }
    
    // Check if class code is unique
    $stmt = $db->prepare("SELECT id FROM classes WHERE class_code = :class_code");
    $stmt->bindParam(':class_code', $data['classCode']);
    $stmt->execute();
    
    if ($stmt->rowCount() > 0) {
        throw new Exception('Class code already in use', 400);
    }
    
    // Insert class
    $query = "INSERT INTO classes (teacher_id, subject, class_name, class_code, created_at) 
              VALUES (:teacher_id, :subject, :class_name, :class_code, NOW())";
    
    $stmt = $db->prepare($query);
    $stmt->bindParam(':teacher_id', $user->id);
    $stmt->bindParam(':subject', $data['subject']);
    $stmt->bindParam(':class_name', $data['className']);
    $stmt->bindParam(':class_code', $data['classCode']);
    
    if (!$stmt->execute()) {
        throw new Exception('Failed to create class: ' . implode(' ', $stmt->errorInfo()), 500);
    }
    
    $classId = $db->lastInsertId();
    
    // Enroll the teacher in their own class
    $query = "INSERT INTO class_enrollments (class_id, user_id, role, enrolled_at) 
              VALUES (:class_id, :user_id, 'teacher', NOW())";
    
    $stmt = $db->prepare($query);
    $stmt->bindParam(':class_id', $classId);
    $stmt->bindParam(':user_id', $user->id);
    
    if (!$stmt->execute()) {
        // If enrollment fails, delete the class to maintain consistency
        $db->exec("DELETE FROM classes WHERE id = $classId");
        throw new Exception('Failed to enroll teacher in class: ' . implode(' ', $stmt->errorInfo()), 500);
    }
    
    return [
        'id' => $classId,
        'subject' => $data['subject'],
        'className' => $data['className'],
        'classCode' => $data['classCode']
    ];
}

/**
 * Process a single file upload and save to database
 */
function processFileUpload($file, $uploadDir, $db, $submissionId) {
    $allowedTypes = ['pdf', 'doc', 'docx', 'txt', 'java', 'py', 'c', 'cpp', 'js', 'php', 'zip', 'rar'];
    $maxFileSize = 10 * 1024 * 1024; // 10MB
    
    // Get file extension
    $fileExt = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    
    // Validate file type
    if (!in_array($fileExt, $allowedTypes)) {
        error_log("Invalid file type: " . $file['name']);
        return null;
    }
    
    // Validate file size
    if ($file['size'] > $maxFileSize) {
        error_log("File too large: " . $file['name']);
        return null;
    }
    
    // Generate a unique filename
    $fileName = uniqid() . '_' . preg_replace('/[^a-zA-Z0-9_.-]/', '_', $file['name']);
    $filePath = $uploadDir . $fileName;
    
    // Move the uploaded file
    if (!move_uploaded_file($file['tmp_name'], $filePath)) {
        error_log("Failed to move uploaded file: " . $file['name']);
        return null;
    }
    
    // Save file info to database
    $fileQuery = "INSERT INTO submission_files 
                 (submission_id, file_name, file_path, file_size, file_type, uploaded_at) 
                 VALUES (:submission_id, :file_name, :file_path, :file_size, :file_type, NOW())";
    
    $fileStmt = $db->prepare($fileQuery);
    $fileStmt->execute([
        ':submission_id' => $submissionId,
        ':file_name' => $file['name'],
        ':file_path' => str_replace('\\', '/', $filePath), // Ensure forward slashes for web
        ':file_size' => $file['size'],
        ':file_type' => $file['type']
    ]);
    
    return [
        'name' => $file['name'],
        'path' => str_replace('\\', '/', $filePath), // Ensure forward slashes for web
        'size' => $file['size'],
        'type' => $file['type']
    ];
}

// Simple auto-grading function
function autoGradeSubmission($answer) {
    // Basic grading logic - can be enhanced
    $score = 70; // Base score
    
    // Add points for code quality indicators
    if (strlen($answer) > 100) $score += 10;
    if (preg_match('/function\s+\w+\s*\(/', $answer)) $score += 10;
    if (preg_match('/class\s+\w+/', $answer)) $score += 10;
    
    // Ensure score doesn't exceed 100
    $score = min(100, $score);
    
    return $score;
}

// Main request handling
try {
    // Get request method and path
    $method = $_SERVER['REQUEST_METHOD'];
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $path = explode('/', trim($path, '/'));
    $endpoint = end($path);

    // Get request data
    $data = [];
    $input = file_get_contents('php://input');
    if (!empty($input)) {
        $data = json_decode($input, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            parse_str($input, $data);
        }
    }

    // Merge POST data
    if (!empty($_POST)) {
        $data = array_merge($data, $_POST);
    }

    // Get uploaded files
    $files = $_FILES ?? [];

    // Route the request
    switch ($endpoint) {
        case 'submissions':
            if ($method === 'POST') {
                $result = handleSubmission($db, $data, $files);
                // Return the result which already includes success status
                sendJsonResponse($result);
            }
            break;
            
        case 'assignments':
            if ($method === 'POST') {
                $result = handleAssignment($db, $data, $files);
                sendJsonResponse(['success' => true, 'data' => $result]);
            }
            break;
            
        case 'announcements':
            if ($method === 'POST') {
                $result = handleAnnouncement($db, $data);
                sendJsonResponse(['success' => true, 'data' => $result]);
            }
            break;
            
        case 'classes':
            if ($method === 'POST') {
                $result = handleClass($db, $data);
                sendJsonResponse(['success' => true, 'data' => $result]);
            }
            break;
            
        default:
            handleError('Invalid endpoint', 404);
    }
} catch (Exception $e) {
    handleError($e->getMessage(), $e->getCode() ?: 500);
}

