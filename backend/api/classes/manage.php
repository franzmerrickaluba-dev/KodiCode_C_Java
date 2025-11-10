<?php
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once '../../config/database.php';
require_once '../../middleware/auth.php';

// Verify JWT token
$auth = new Auth();
$user = $auth->validateToken();

if (!$user) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Unauthorized']);
    exit;
}

// Only teachers or admins can manage classes
$role = isset($user['role']) ? strtolower($user['role']) : '';
if (!in_array($role, ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Only teachers or admins can manage classes']);
    exit;
}

// Get the request body
$data = json_decode(file_get_contents('php://input'), true);
$class_id = isset($data['class_id']) ? intval($data['class_id']) : 0;
$action = isset($data['action']) ? trim($data['action']) : ''; // 'archive' or 'restore'

// Validate input
if ($class_id <= 0 || !in_array($action, ['archive', 'restore'])) {
    http_response_code(400);
    echo json_encode([
        'status' => 'error', 
        'message' => 'Invalid request. Please provide a valid class_id and action (archive/restore).'
    ]);
    exit;
}

try {
    $db = new Database();
    $conn = $db->getConnection();

    // Start transaction
    $conn->beginTransaction();

    try {
        // Verify the class exists and belongs to the teacher
        $stmt = $conn->prepare("
            SELECT id, teacher_id, is_archived 
            FROM classes 
            WHERE id = ? AND teacher_id = ?
            FOR UPDATE
        ");
        $stmt->execute([$class_id, $user['id']]);
        $class = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$class) {
            throw new Exception('Class not found or access denied');
        }

        // Check if the class is already in the desired state
        $desired_state = ($action === 'archive') ? 1 : 0;
        if ($class['is_archived'] == $desired_state) {
            $message = $action === 'archive' 
                ? 'Class is already archived' 
                : 'Class is already active';
            
            http_response_code(200);
            echo json_encode([
                'status' => 'success',
                'message' => $message,
                'is_archived' => $class['is_archived']
            ]);
            exit;
        }

        // Update the is_archived status
        $stmt = $conn->prepare("UPDATE classes SET is_archived = ? WHERE id = ?");
        $stmt->execute([$desired_state, $class_id]);

        // If archiving, also archive any active assignments
        if ($action === 'archive') {
            $stmt = $conn->prepare("
                UPDATE assignments 
                SET is_archived = 1 
                WHERE class_id = ? AND is_archived = 0
            
            ");
            $stmt->execute([$class_id]);
        }

        // Commit transaction
        $conn->commit();

        http_response_code(200);
        echo json_encode([
            'status' => 'success',
            'message' => $action === 'archive' 
                ? 'Class archived successfully' 
                : 'Class restored successfully',
            'is_archived' => $desired_state
        ]);

    } catch (Exception $e) {
        // Rollback transaction on error
        $conn->rollBack();
        throw $e;
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error', 
        'message' => 'Database error',
        'details' => $e->getMessage()
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error', 
        'message' => $e->getMessage()
    ]);
}
