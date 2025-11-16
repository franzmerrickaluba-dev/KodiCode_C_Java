<?php
// Teacher view of a student's submission answer for an assignment
// Auth: teacher or admin

error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

require_once __DIR__ . '/../../config/cors.php';
header('Content-Type: application/json');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

function handleError($message, $statusCode = 500, $details = null) {
    error_log("[teacher_view.php] $statusCode $message" . ($details ? ("\n" . print_r($details, true)) : ''));
    http_response_code($statusCode);
    header('Content-Type: application/json');
    $resp = [ 'status' => 'error', 'message' => $message, 'timestamp' => date('c') ];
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
    $role = strtolower($user->role ?? ($user->data->role ?? ($user->user->role ?? '')));
    if (!in_array($role, ['teacher','admin'], true)) {
        handleError('Forbidden - teacher or admin only', 403);
    }

    // Input
    $assignmentId = isset($_GET['assignmentId']) ? (int)$_GET['assignmentId'] : 0;
    $studentId = isset($_GET['studentId']) ? (int)$_GET['studentId'] : 0;
    if ($assignmentId <= 0 || $studentId <= 0) {
        handleError('Missing or invalid assignmentId/studentId', 400);
    }

    // DB
    $database = new Database();
    $db = $database->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Helper to check column exists
    $columnExists = function(PDO $db, string $table, string $column) {
        $sql = "SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :t AND COLUMN_NAME = :c";
        $st = $db->prepare($sql);
        $st->execute([':t' => $table, ':c' => $column]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        return isset($row['cnt']) ? ((int)$row['cnt'] > 0) : false;
    };

    // Resolve answer column dynamically
    $answerColumn = 'answer';
    foreach (['answer', 'answer_text', 'code'] as $cand) {
        if ($columnExists($db, 'submissions', $cand)) { $answerColumn = $cand; break; }
    }
    $hasPlagiarismCol = $columnExists($db, 'submissions', 'plagiarism_data');

    // Fetch submission (optionally including plagiarism_data JSON)
    $extra = $hasPlagiarismCol ? ', s.plagiarism_data' : '';
    $select = "SELECT s.id, s.assignment_id, s.student_id, s.grade, s.feedback, s.submitted_at, s.$answerColumn AS answer{$extra},
                      u.first_name, u.last_name, u.email
               FROM submissions s
               JOIN users u ON u.id = s.student_id
               WHERE s.assignment_id = :aid AND s.student_id = :sid";
    $st = $db->prepare($select);
    $st->execute([':aid' => $assignmentId, ':sid' => $studentId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);

    if (!$row) {
        echo json_encode(['status' => 'success', 'data' => null]);
        exit();
    }

    // Decode plagiarism metadata if available
    $plagiarism = null;
    if ($hasPlagiarismCol && !empty($row['plagiarism_data'])) {
        $pdata = json_decode($row['plagiarism_data'], true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($pdata)) {
            $metrics = $pdata['metrics'] ?? [];
            $matchedLines = [];
            if (!empty($pdata['unique_matched_lines']) && is_array($pdata['unique_matched_lines'])) {
                $matchedLines = array_values(array_filter(array_map('strval', $pdata['unique_matched_lines'])));
            }
            $plagiarism = [
                'detected' => !empty($pdata['detected']) || !empty($matchedLines),
                'originality' => isset($metrics['originality_percent']) ? (float)$metrics['originality_percent'] : null,
                'similarity' => isset($metrics['similarity_percent']) ? (float)$metrics['similarity_percent'] : null,
                'matchCount' => isset($metrics['unique_matched_count']) ? (int)$metrics['unique_matched_count'] : (is_array($matchedLines) ? count($matchedLines) : null),
                'matchedLines' => $matchedLines,
            ];
        }
    }

    echo json_encode([
        'status' => 'success',
        'data' => [
            'submissionId' => (int)$row['id'],
            'assignmentId' => (int)$row['assignment_id'],
            'studentId' => (int)$row['student_id'],
            'studentName' => trim(($row['first_name'] ?? '') . ' ' . ($row['last_name'] ?? '')),
            'email' => $row['email'] ?? null,
            'grade' => $row['grade'] !== null ? (float)$row['grade'] : null,
            'feedback' => $row['feedback'] ?? null,
            'submittedAt' => $row['submitted_at'] ?? null,
            'answer' => (string)($row['answer'] ?? ''),
            'plagiarism' => $plagiarism,
        ]
    ]);
    exit();
} catch (Throwable $e) {
    handleError('Server error', 500, $e->getMessage());
}
