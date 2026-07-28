<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Include centralized CORS handler (emits ACAO for localhost in PHP built-in server)
require_once __DIR__ . '/../../cors.php';

// Set content type to JSON
header('Content-Type: application/json');

// Handle preflight requests early
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

try {
    require_once __DIR__ . '/../../config/database.php';
    require_once __DIR__ . '/../../config/jwt.php';

    // Check authentication
    if (!isAuthenticated()) {
        throw new Exception('Unauthorized access');
    }

    $user = getCurrentUser();
    if (!$user) {
        throw new Exception('Unauthorized access');
    }

    // Normalize payload (token may store fields directly or under data)
    $payload = isset($user->data) ? (array)$user->data : (array)$user;
    $role = strtolower($payload['role'] ?? '');
    // Allow both teachers and admins to access teacher endpoints
    if (!in_array($role, ['teacher', 'admin'])) {
        throw new Exception('Access denied: User is not a teacher');
    }

    // Resolve user id from common keys
    $userId = null;
    foreach (['id', 'user_id', 'userId', 'uid', 'sub'] as $k) {
        if (isset($payload[$k]) && $payload[$k] !== '') { $userId = (int)$payload[$k]; break; }
    }
    if (!$userId) {
        throw new Exception('Unauthorized access: missing user id');
    }

    // Database connection
    $database = new Database();
    $db = $database->getConnection();
    if (!$db) {
        throw new Exception('Database connection failed');
    }

    // Fetch classes
    $query = "SELECT id, subject, section, schedule, edp_code, class_name, class_code, description, created_at
              FROM classes
              WHERE teacher_id = ? AND (is_archived = 0 OR is_archived IS NULL)
              ORDER BY created_at DESC";
    $stmt = $db->prepare($query);
    if (!$stmt) {
        throw new Exception('Failed to prepare database query');
    }

    $stmt->execute([$userId]);
    $classes = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $classes[] = [
            'id' => $row['id'],
            'subject' => $row['subject'],
            'section' => $row['section'],
            'schedule' => $row['schedule'],
            'edp_code' => $row['edp_code'],
            'className' => $row['class_name'],
            'classCode' => $row['class_code'],
            'description' => $row['description'],
            'createdAt' => $row['created_at'],
        ];
    }

    echo json_encode([
        'status' => 'success',
        'data' => $classes
    ]);

} catch (Exception $e) {
    error_log('Error in teacher.php: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage(),
        'debug' => [
            'file' => $e->getFile(),
            'line' => $e->getLine()
        ]
    ]);
}
?> 