<?php
require_once __DIR__ . '/../../cors.php';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// DB via shared config
try {
    $db = (new Database())->getConnection();
    $db->exec("set names utf8");
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Auth using robust bearer extraction
$token = getBearerToken();
if (!$token) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'No authorization header']); exit(); }
try {
    $decoded = validateJWT($token);
    if (!$decoded) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Invalid token']); exit(); }
} catch (Exception $e) {
    http_response_code(401); echo json_encode(['status'=>'error','message'=>'Token validation failed']); exit();
}

// Check if user is teacher or admin (case-insensitive) with flexible token shape
$role = strtolower($decoded->role ?? ($decoded->data->role ?? ($decoded->user->role ?? '')));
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

if (!$data || !is_array($data)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid request body']);
    exit();
}

// Require all fields except description
$subject   = trim((string)($data['subject']   ?? ''));
$className = trim((string)($data['className'] ?? ''));
$classCode = trim((string)($data['classCode'] ?? ''));
$section   = trim((string)($data['section']   ?? ''));
$schedule  = trim((string)($data['schedule']  ?? ''));
$edpCode   = trim((string)($data['edpCode']   ?? ''));

if ($subject === '' || $className === '' || $classCode === '' || $section === '' || $schedule === '' || $edpCode === '') {
    http_response_code(400);
    echo json_encode([
        'status' => 'error',
        'message' => 'Missing required fields: subject, className, classCode, section, schedule, edpCode (description is optional)'
    ]);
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
    // Use the logged-in teacher's user ID (flexible payload)
    $teacher_id = (int)($decoded->id ?? ($decoded->data->id ?? ($decoded->user->id ?? 0)));

    // Use provided class code
    $classCode = $classCode;
    
    // Ensure class code is unique
    $checkQuery = "SELECT id FROM classes WHERE class_code = ?";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->execute([$classCode]);
    if ($checkStmt->rowCount() > 0) {
        http_response_code(409);
        echo json_encode(['status' => 'error', 'message' => 'Class code already exists']);
        exit();
    }

    // Ensure EDP code is unique
    $checkEdpQuery = "SELECT id FROM classes WHERE edp_code = ?";
    $checkEdpStmt = $db->prepare($checkEdpQuery);
    $checkEdpStmt->execute([$edpCode]);
    if ($checkEdpStmt->rowCount() > 0) {
        http_response_code(409);
        echo json_encode(['status' => 'error', 'message' => 'EDP code already exists']);
        exit();
    }

    // Insert new class
    $query = "INSERT INTO classes (teacher_id, subject, section, schedule, edp_code, class_name, class_code, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    $stmt = $db->prepare($query);
    
    // Debug: Log the values being inserted
    $insertValues = [
        $teacher_id,
        $subject,
        $section,
        $schedule,
        $edpCode,
        $className,
        $classCode,
        ($data['description'] ?? '')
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
