<?php
ini_set('display_errors', 0);
ini_set('display_startup_errors', 0);
error_reporting(E_ALL);

require_once __DIR__ . '/../../config/cors.php';
header("Content-Type: application/json; charset=UTF-8");

// Ensure JSON error output for any error level, including fatal
set_error_handler(function($severity, $message, $file, $line) {
    if (!(error_reporting() & $severity)) { return; }
    throw new ErrorException($message, 0, $severity, $file, $line);
});
set_exception_handler(function($e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Unhandled server error',
        'error' => $e->getMessage()
    ]);
});
register_shutdown_function(function() {
    $err = error_get_last();
    if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR])) {
        http_response_code(500);
        echo json_encode([
            'status' => 'error',
            'message' => 'Fatal server error',
            'error' => $err['message']
        ]);
    }
});

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Auth (robust bearer parsing)
$token = getBearerToken();
if (!$token) { http_response_code(401); echo json_encode(['message' => 'Unauthorized']); exit(); }
$decoded = validateJWT($token);
if (!$decoded) { http_response_code(401); echo json_encode(['message' => 'Unauthorized']); exit(); }
$payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
$roleRaw = $payload['role'] ?? ($payload['user_role'] ?? ($payload['type'] ?? ''));
$role = strtolower(trim((string)$roleRaw));
if ($role !== 'student') { http_response_code(403); echo json_encode(['message' => 'Forbidden']); exit(); }
$userId = (int)($payload['id'] ?? ($payload['user_id'] ?? ($payload['student_id'] ?? 0)));
if ($userId <= 0) { http_response_code(401); echo json_encode(['message' => 'Unauthorized']); exit(); }

$database = new Database();
$db = $database->getConnection();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        $query = 'SELECT a.id, a.title, a.description, a.due_date as dueDate, 
                         a.created_at as createdAt, a.attachment_path as attachmentPath,
                         c.class_name as className, c.id as class_id,
                         CASE 
                             WHEN s.id IS NOT NULL THEN "submitted"
                             ELSE "pending"
                         END as status,
                         s.grade,
                         s.feedback
                  FROM assignments a
                  JOIN classes c ON a.class_id = c.id
                  JOIN class_enrollments ce ON c.id = ce.class_id
                  LEFT JOIN submissions s ON a.id = s.assignment_id AND s.student_id = :studentId
                  WHERE ce.student_id = :studentId
                  AND ce.status = 'active'
                  ORDER BY a.due_date ASC';

        $stmt = $db->prepare($query);
        $stmt->bindParam(':studentId', $userId, PDO::PARAM_INT);
        $stmt->execute();

        $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

        http_response_code(200);
        echo json_encode([
            'status' => 'success',
            'assignments' => $assignments
        ]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode([
            'status' => 'error',
            'message' => 'Database error fetching assignments',
            'error' => $e->getMessage()
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode([
            'status' => 'error',
            'message' => 'Server error fetching assignments',
            'error' => $e->getMessage()
        ]);
    }
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
}
