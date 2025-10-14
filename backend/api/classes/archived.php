<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once '../../config/database.php';
require_once '../../config/jwt.php';

try {
    // Read and validate JWT
    $headers = getallheaders();
    if (!isset($headers['Authorization'])) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'No token provided']);
        exit;
    }
    $token = str_replace('Bearer ', '', $headers['Authorization']);
    $decoded = validateJWT($token);
    if (!$decoded) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Invalid or expired token']);
        exit;
    }
    // Normalize claims (root, data, or user payload)
    $user = [];
    if (isset($decoded->id)) { $user['id'] = $decoded->id; }
    if (isset($decoded->role)) { $user['role'] = ucfirst(strtolower($decoded->role)); }
    if ((empty($user) || !isset($user['id']) || !isset($user['role'])) && isset($decoded->data)) {
        $data = (array)$decoded->data;
        if (isset($data['id'])) { $user['id'] = $data['id']; }
        if (isset($data['role'])) { $user['role'] = ucfirst(strtolower($data['role'])); }
    }
    if ((empty($user) || !isset($user['id']) || !isset($user['role'])) && isset($decoded->user)) {
        $ud = (array)$decoded->user;
        if (isset($ud['id'])) { $user['id'] = $ud['id']; }
        if (isset($ud['role'])) { $user['role'] = ucfirst(strtolower($ud['role'])); }
    }
    if (empty($user) || !isset($user['id']) || !isset($user['role'])) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Token missing required claims']);
        exit;
    }

    // Only teachers can view archived classes
    if ($user['role'] !== 'Teacher') {
        http_response_code(403);
        echo json_encode(['status' => 'error', 'message' => 'Only teachers can view archived classes']);
        exit;
    }

    $db = new Database();
    $conn = $db->getConnection();

    // Get archived classes for the current teacher
    $stmt = $conn->prepare("
        SELECT c.*, u.first_name, u.last_name 
        FROM classes c
        JOIN users u ON c.teacher_id = u.id
        WHERE c.teacher_id = ? AND c.is_archived = 1 
        ORDER BY c.created_at DESC
    ");
    
    $stmt->execute([$user['id']]);
    $classes = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    echo json_encode([
        'status' => 'success', 
        'data' => $classes,
        'count' => count($classes)
    ]);
    
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error', 
        'message' => 'Database error: ' . $e->getMessage()
    ]);
} catch (Exception $e) {
    http_response_code(401);
    echo json_encode([
        'status' => 'error', 
        'message' => 'Authentication error: ' . $e->getMessage()
    ]);
}