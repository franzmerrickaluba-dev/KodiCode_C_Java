<?php
// Teacher-only: create/update a per-student note (separate from feedback) for an assignment submission
// Upsert behavior: ensures a submission row exists, then updates teacher_note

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
    if (!empty($reqHeaders)) { header("Access-Control-Allow-Headers: $reqHeaders"); }
    else { header("Access-Control-Allow-Headers: Content-Type, Authorization"); }
    header("Access-Control-Max-Age: 86400");
}

sendCors();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit(); }
header('Content-Type: application/json');

function handleError($message, $statusCode = 500, $details = null) {
    error_log("[note.php] $statusCode $message" . ($details ? ("\n" . print_r($details, true)) : ''));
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

    // Input
    $assignmentId = null; $studentId = null; $note = null;
    if (!empty($_POST)) {
        $assignmentId = $_POST['assignmentId'] ?? null;
        $studentId = $_POST['studentId'] ?? null;
        $note = $_POST['note'] ?? '';
    } else {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($data)) {
            $assignmentId = $data['assignmentId'] ?? null;
            $studentId = $data['studentId'] ?? null;
            $note = $data['note'] ?? '';
        }
    }

    if (empty($assignmentId) || empty($studentId)) {
        handleError('Missing required fields: assignmentId and studentId', 400);
    }
    $note = trim((string)$note);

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

    // Ensure teacher_note column exists
    if (!$columnExists($db, 'submissions', 'teacher_note')) {
        $db->exec('ALTER TABLE submissions ADD COLUMN teacher_note TEXT NULL');
    }

    $db->beginTransaction();

    // Ensure submission row exists
    $sel = $db->prepare('SELECT id FROM submissions WHERE assignment_id = :aid AND student_id = :sid');
    $sel->execute([':aid' => $assignmentId, ':sid' => $studentId]);
    $existing = $sel->fetch(PDO::FETCH_ASSOC);

    if ($existing) {
        $sql = 'UPDATE submissions SET teacher_note = :n' . ($columnExists($db, 'submissions', 'updated_at') ? ', updated_at = NOW()' : '') . ' WHERE id = :id';
        $st = $db->prepare($sql);
        $st->bindValue(':n', $note, PDO::PARAM_STR);
        $st->bindValue(':id', $existing['id'], PDO::PARAM_INT);
        $st->execute();
        $submissionId = (int)$existing['id'];
    } else {
        // Resolve answer column just to satisfy NOT NULL schemas
        $answerColumn = 'answer';
        $candCols = ['answer', 'answer_text', 'code'];
        foreach ($candCols as $cand) { $q = $columnExists($db, 'submissions', $cand); if ($q) { $answerColumn = $cand; break; } }
        $sql = 'INSERT INTO submissions (assignment_id, student_id, ' . $answerColumn . ', teacher_note) VALUES (:aid, :sid, :ans, :n)';
        $st = $db->prepare($sql);
        $st->bindValue(':aid', $assignmentId, PDO::PARAM_INT);
        $st->bindValue(':sid', $studentId, PDO::PARAM_INT);
        $st->bindValue(':ans', '');
        $st->bindValue(':n', $note, PDO::PARAM_STR);
        $st->execute();
        $submissionId = (int)$db->lastInsertId();
    }

    $db->commit();

    http_response_code(200);
    echo json_encode([
        'success' => true,
        'message' => 'Note saved',
        'data' => [
            'submissionId' => $submissionId,
            'assignmentId' => (int)$assignmentId,
            'studentId' => (int)$studentId,
            'note' => $note,
        ]
    ]);
    exit();
} catch (Throwable $e) {
    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }
    handleError('Server error while saving note', 500, $e->getMessage());
}
