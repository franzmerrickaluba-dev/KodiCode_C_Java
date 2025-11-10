<?php
require_once __DIR__ . '/../../cors.php';
header('Content-Type: application/json');

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Auth
$token = getBearerToken();
if (!$token) { http_response_code(401); echo json_encode(['message'=>'No token provided']); exit(); }
$decoded = validateJWT($token);
if (!$decoded) { http_response_code(401); echo json_encode(['message'=>'Invalid token']); exit(); }
$payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
$role = strtolower($payload['role'] ?? '');
if ($role !== 'student') { http_response_code(403); echo json_encode(['message'=>'Forbidden - not a student']); exit(); }
$student_id = (int)($payload['id'] ?? ($payload['user_id'] ?? 0));
if ($student_id <= 0) { http_response_code(401); echo json_encode(['message'=>'Invalid token payload']); exit(); }

// DB
try {
    $db = (new Database())->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}
$assignment_id = isset($_GET['assignmentId']) ? intval($_GET['assignmentId']) : null;

try {
    if ($assignment_id) {
        // Get specific submission
        $query = "SELECT s.*, a.title as assignment_title, a.description as assignment_description
                  FROM submissions s
                  JOIN assignments a ON s.assignment_id = a.id
                  WHERE s.student_id = :studentId AND s.assignment_id = :assignmentId";
        
        $stmt = $db->prepare($query);
        $stmt->bindParam(':studentId', $student_id);
        $stmt->bindParam(':assignmentId', $assignment_id);
        $stmt->execute();
        $submission = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($submission) {
            // Parse attachments if they exist
            if ($submission['attachments']) {
                $submission['attachments'] = json_decode($submission['attachments'], true);
            }
        }
        
        echo json_encode([
            'status' => 'success',
            'data' => $submission
        ]);
    } else {
        // Get all submissions for student
        $query = "SELECT s.*, a.title as assignment_title, a.description as assignment_description, c.class_name
                  FROM submissions s
                  JOIN assignments a ON s.assignment_id = a.id
                  JOIN classes c ON a.class_id = c.id
                  WHERE s.student_id = :studentId
                  ORDER BY s.submitted_at DESC";
        
        $stmt = $db->prepare($query);
        $stmt->bindParam(':studentId', $student_id);
        $stmt->execute();
        $submissions = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Parse attachments for each submission
        foreach ($submissions as &$submission) {
            if ($submission['attachments']) {
                $submission['attachments'] = json_decode($submission['attachments'], true);
            }
        }
        
        echo json_encode([
            'status' => 'success',
            'data' => $submissions
        ]);
    }
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Server error',
        'error' => $e->getMessage()
    ]);
}
?>
