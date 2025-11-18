<?php
// Teacher rubric-based grading endpoint
// Allows a teacher/admin to store teacher_score and teacher_rubric_scores for a submission

require_once __DIR__ . '/../../config/cors.php';
header('Content-Type: application/json');

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit();
}

$token = getBearerToken();
if (!$token) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'No token provided']);
    exit();
}

$decoded = validateJWT($token);
if (!$decoded) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Invalid token']);
    exit();
}

$payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
$role = strtolower($payload['role'] ?? ($payload['user_role'] ?? ''));
if (!in_array($role, ['teacher', 'admin'], true)) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden - not a teacher']);
    exit();
}

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);
if (json_last_error() !== JSON_ERROR_NONE || !is_array($data)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid JSON body']);
    exit();
}

$assignmentId = isset($data['assignmentId']) ? (int)$data['assignmentId'] : 0;
$studentId = isset($data['studentId']) ? (int)$data['studentId'] : 0;
$teacherScore = isset($data['teacherScore']) ? (int)$data['teacherScore'] : null;
$rubricRows = isset($data['rubricRows']) && is_array($data['rubricRows']) ? $data['rubricRows'] : [];

if ($assignmentId <= 0 || $studentId <= 0) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'assignmentId and studentId are required']);
    exit();
}

// Basic validation of rubric rows scores within their maxPoints when provided
foreach ($rubricRows as &$row) {
    $maxPoints = isset($row['maxPoints']) ? (int)$row['maxPoints'] : null;
    $score = isset($row['score']) ? (int)$row['score'] : 0;
    if ($maxPoints !== null && $maxPoints >= 0) {
        if ($score < 0) $score = 0;
        if ($score > $maxPoints) $score = $maxPoints;
    }
    $row['score'] = $score;
}
unset($row);

try {
    $db = (new Database())->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Ensure columns exist (idempotent)
    $columnExists = function(PDO $db, string $column): bool {
        $sql = "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND COLUMN_NAME = :c";
        $st = $db->prepare($sql);
        $st->execute([':c' => $column]);
        return (bool)$st->fetchColumn();
    };

    if (!$columnExists($db, 'teacher_score')) {
        try { $db->exec("ALTER TABLE submissions ADD COLUMN teacher_score INT NULL"); } catch (Throwable $t) { /* ignore */ }
    }
    if (!$columnExists($db, 'teacher_rubric_scores')) {
        try { $db->exec("ALTER TABLE submissions ADD COLUMN teacher_rubric_scores JSON NULL"); } catch (Throwable $t) { /* ignore */ }
    }

    // Confirm submission exists
    $check = $db->prepare('SELECT id FROM submissions WHERE assignment_id = :aid AND student_id = :sid');
    $check->execute([':aid' => $assignmentId, ':sid' => $studentId]);
    $row = $check->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Submission not found']);
        exit();
    }

    $update = $db->prepare('UPDATE submissions SET teacher_score = :ts, teacher_rubric_scores = :trs WHERE assignment_id = :aid AND student_id = :sid');
    $update->execute([
        ':ts' => $teacherScore,
        ':trs' => !empty($rubricRows) ? json_encode($rubricRows) : null,
        ':aid' => $assignmentId,
        ':sid' => $studentId,
    ]);

    echo json_encode([
        'success' => true,
        'message' => 'Teacher grade saved',
        'teacherScore' => $teacherScore,
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error saving teacher grade', 'error' => $e->getMessage()]);
}
