<?php
// Grade or update feedback for a student's assignment submission (teacher-only)
// Supports upsert: if no submission exists, creates a placeholder row and sets grade/feedback

error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

function sendCors(): void {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (!empty($origin)) {
        header("Access-Control-Allow-Origin: $origin");
    } else {
        header("Access-Control-Allow-Origin: http://localhost:5173");
    }
    header("Vary: Origin");
    header("Access-Control-Allow-Credentials: true");
    $reqMethod = $_SERVER['HTTP_ACCESS_CONTROL_REQUEST_METHOD'] ?? '';
    $allowMethods = 'GET, POST, PUT, DELETE, OPTIONS';
    if (!empty($reqMethod) && stripos($allowMethods, $reqMethod) === false) {
        $allowMethods .= ', ' . $reqMethod;
    }
    header("Access-Control-Allow-Methods: $allowMethods");
    $reqHeaders = $_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS'] ?? '';
    if (!empty($reqHeaders)) {
        header("Access-Control-Allow-Headers: $reqHeaders");
    } else {
        header("Access-Control-Allow-Headers: Content-Type, Authorization");
    }
    header("Access-Control-Max-Age: 86400");
}

sendCors();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit();
}
header('Content-Type: application/json');

function handleError($message, $statusCode = 500, $details = null) {
    error_log("[grade.php] $statusCode $message" . ($details ? ("\n" . print_r($details, true)) : ''));
    http_response_code($statusCode);
    sendCors();
    header('Content-Type: application/json');
    $resp = [ 'success' => false, 'message' => $message, 'timestamp' => date('c') ];
    if ($details !== null) { $resp['details'] = $details; }
    echo json_encode($resp);
    exit();
}

require_once __DIR__ . '/../../config/jwt.php';
require_once __DIR__ . '/../../config/database.php';

try {
    // Auth
    $headers = getallheaders();
    $authHeader = $headers['Authorization'] ?? '';
    if (empty($authHeader) || !preg_match('/Bearer\s(\S+)/', $authHeader, $m)) {
        handleError('No token provided', 401);
    }
    $token = $m[1];
    $user = validateJWT($token);
    if (!$user) { handleError('Invalid token', 401); }
    if (!isset($user->role) || strtolower($user->role) !== 'teacher') {
        handleError('Forbidden - teacher only', 403);
    }

    // Input (JSON or form)
    $assignmentId = null; $studentId = null; $grade = null; $feedback = null;
    if (!empty($_POST)) {
        $assignmentId = $_POST['assignmentId'] ?? null;
        $studentId = $_POST['studentId'] ?? null;
        $grade = $_POST['grade'] ?? null;
        $feedback = $_POST['feedback'] ?? null;
    } else {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($data)) {
            $assignmentId = $data['assignmentId'] ?? null;
            $studentId = $data['studentId'] ?? null;
            $grade = $data['grade'] ?? null;
            $feedback = $data['feedback'] ?? null;
        }
    }

    if (empty($assignmentId) || empty($studentId) || ($grade === null && $feedback === null)) {
        handleError('Missing required fields: assignmentId, studentId, and at least one of grade or feedback', 400);
    }

    // Validate grade range 0-100 only if provided
    $gradeNum = null;
    if ($grade !== null) {
        if (!is_numeric($grade)) { handleError('Grade must be numeric', 400); }
        $gradeNum = floatval($grade);
        if ($gradeNum < 0 || $gradeNum > 100) { handleError('Grade must be between 0 and 100', 400); }
    }
    $feedback = $feedback !== null ? trim((string)$feedback) : null;

    // DB
    $database = new Database();
    $db = $database->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Helper to check column
    $columnExists = function(PDO $db, string $table, string $column) {
        $sql = "SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :t AND COLUMN_NAME = :c";
        $st = $db->prepare($sql);
        $st->execute([':t' => $table, ':c' => $column]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        return isset($row['cnt']) ? ((int)$row['cnt'] > 0) : false;
    };

    $db->beginTransaction();

    // Resolve answer column
    $answerColumn = 'answer';
    foreach (['answer', 'answer_text', 'code'] as $cand) {
        if ($columnExists($db, 'submissions', $cand)) { $answerColumn = $cand; break; }
    }
    $hasUpdatedAt = $columnExists($db, 'submissions', 'updated_at');

    // Ensure the submission row exists for the (assignmentId, studentId)
    $sel = $db->prepare('SELECT id FROM submissions WHERE assignment_id = :aid AND student_id = :sid');
    $sel->execute([':aid' => $assignmentId, ':sid' => $studentId]);
    $existing = $sel->fetch(PDO::FETCH_ASSOC);

    if ($existing) {
        // Build dynamic SET parts based on provided fields
        $setParts = [];
        if ($gradeNum !== null) { $setParts[] = 'grade = :g'; }
        if ($feedback !== null) { $setParts[] = 'feedback = :f'; }
        if (empty($setParts)) {
            // No-op update request
            $db->commit();
            echo json_encode(['success' => true, 'message' => 'No changes', 'data' => ['submissionId' => (int)$existing['id']]]);
            exit();
        }
        if ($hasUpdatedAt) { $setParts[] = 'updated_at = NOW()'; }
        $sql = 'UPDATE submissions SET ' . implode(', ', $setParts) . ' WHERE id = :id';
        $st = $db->prepare($sql);
        if ($gradeNum !== null) { $st->bindValue(':g', $gradeNum); }
        if ($feedback !== null) { $st->bindValue(':f', $feedback); }
        $st->bindValue(':id', $existing['id'], PDO::PARAM_INT);
        $st->execute();
        $submissionId = (int)$existing['id'];
    } else {
        // Insert placeholder submission; include only provided fields
        $cols = ['assignment_id', 'student_id', $answerColumn];
        $vals = [':aid', ':sid', ':ans'];
        if ($gradeNum !== null) { $cols[] = 'grade'; $vals[] = ':g'; }
        if ($feedback !== null) { $cols[] = 'feedback'; $vals[] = ':f'; }
        $sql = 'INSERT INTO submissions (' . implode(',', $cols) . ') VALUES (' . implode(',', $vals) . ')';
        $st = $db->prepare($sql);
        $st->bindValue(':aid', $assignmentId, PDO::PARAM_INT);
        $st->bindValue(':sid', $studentId, PDO::PARAM_INT);
        $st->bindValue(':ans', '');
        if ($gradeNum !== null) { $st->bindValue(':g', $gradeNum); }
        if ($feedback !== null) { $st->bindValue(':f', $feedback); }
        $st->execute();
        $submissionId = (int)$db->lastInsertId();
    }

    $db->commit();

    http_response_code(200);
    echo json_encode([
        'success' => true,
        'message' => 'Saved',
        'data' => [
            'submissionId' => $submissionId,
            'assignmentId' => (int)$assignmentId,
            'studentId' => (int)$studentId,
            'grade' => $gradeNum,
            'feedback' => $feedback,
        ]
    ]);
    exit();
} catch (Throwable $e) {
    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }
    handleError('Server error while saving grade', 500, $e->getMessage());
}
