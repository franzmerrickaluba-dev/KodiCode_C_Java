<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Include CORS configuration
require_once '../config/cors.php';

// Set content type to JSON
header('Content-Type: application/json');

try {
    require_once '../config/database.php';
    require_once '../config/jwt.php';

    // Check authentication
    if (!isAuthenticated()) {
        throw new Exception('Unauthorized access');
    }

    $user = getCurrentUser();
    if (!$user || $user->role !== 'teacher') {
        throw new Exception('Access denied: User is not a teacher');
    }

    // Database connection
    $database = new Database();
    $db = $database->getConnection();
    if (!$db) {
        throw new Exception('Database connection failed');
    }

    // Fetch classes
    $query = "SELECT id, class_name, class_code, description, created_at, schedule FROM classes WHERE teacher_id = ? ORDER BY created_at DESC";
    $stmt = $db->prepare($query);
    if (!$stmt) {
        throw new Exception('Failed to prepare database query');
    }

    $stmt->execute([$user->id]);
    $classes = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $classes[] = [
            'id' => $row['id'],
            'className' => $row['class_name'],
            'classCode' => $row['class_code'],
            'description' => $row['description'],
            'createdAt' => $row['created_at'],
            'schedule' => $row['schedule'],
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