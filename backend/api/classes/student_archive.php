<?php
// Archive or restore a class for a student by toggling class_enrollments.student_is_archived
// POST { class_id: number, action: 'archive' | 'restore' }

require_once __DIR__ . '/../../cors.php';
header('Content-Type: application/json');

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

function error_json($code, $msg) {
    http_response_code($code);
    echo json_encode(['status' => 'error', 'message' => $msg]);
    exit;
}

try {
    // Auth
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $authHeader = $headers['Authorization'] ?? ($headers['authorization'] ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '')));
    if (empty($authHeader) || !preg_match('/Bearer\s+(\S+)/i', $authHeader, $m)) {
        error_json(401, 'No token provided');
    }
    $token = trim($m[1], " \t\r\n\0\x0B\"'");
    $decoded = validateJWT($token);
    if (!$decoded) { error_json(401, 'Invalid or expired token'); }
    // Normalize claims for id and role from root, data, or user
    $uid = null; $role = null;
    $root = (array)$decoded;
    $uid = $root['id'] ?? ($root['userId'] ?? ($root['user_id'] ?? ($root['sub'] ?? null)));
    $role = $root['role'] ?? ($root['user_role'] ?? null);
    if (($uid === null || $role === null) && isset($decoded->data)) {
        $data = (array)$decoded->data;
        if ($uid === null) { $uid = $data['id'] ?? ($data['userId'] ?? ($data['user_id'] ?? ($data['sub'] ?? null))); }
        if ($role === null) { $role = $data['role'] ?? ($data['user_role'] ?? null); }
    }
    if (($uid === null || $role === null) && isset($decoded->user)) {
        $user = (array)$decoded->user;
        if ($uid === null) { $uid = $user['id'] ?? ($user['userId'] ?? ($user['user_id'] ?? ($user['sub'] ?? null))); }
        if ($role === null) { $role = $user['role'] ?? ($user['user_role'] ?? null); }
    }
    if ($uid === null) { error_json(401, 'Token missing id'); }
    if (!$role) { $role = 'Student'; }
    // Students only
    if (strtolower((string)$role) !== 'student') { error_json(403, 'Only students can archive their classes'); }

    // Input
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    if (!is_array($data)) { error_json(400, 'Invalid JSON'); }
    $classId = isset($data['class_id']) ? (int)$data['class_id'] : 0;
    $action = isset($data['action']) ? strtolower(trim($data['action'])) : '';
    if ($classId <= 0 || !in_array($action, ['archive','restore'])) { error_json(400, 'Provide class_id and action=archive|restore'); }

    $db = (new Database())->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Ensure column exists (safety if migration not yet applied)
    $colCheck = $db->prepare("SELECT COUNT(*) AS c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='class_enrollments' AND COLUMN_NAME='student_is_archived'");
    $colCheck->execute();
    $exists = (int)$colCheck->fetch(PDO::FETCH_ASSOC)['c'] > 0;
    if (!$exists) { error_json(500, "Missing column class_enrollments.student_is_archived. Run migration."); }

    // Verify enrollment exists and belongs to student
    $sel = $db->prepare("SELECT id, status FROM class_enrollments WHERE class_id = :cid AND student_id = :sid LIMIT 1");
    $sel->execute([':cid'=>$classId, ':sid'=>$uid]);
    $row = $sel->fetch(PDO::FETCH_ASSOC);
    if (!$row) { error_json(404, 'Enrollment not found'); }

    $desired = ($action === 'archive') ? 1 : 0;
    $upd = $db->prepare("UPDATE class_enrollments SET student_is_archived = :v WHERE class_id = :cid AND student_id = :sid");
    $upd->execute([':v'=>$desired, ':cid'=>$classId, ':sid'=>$uid]);

    echo json_encode([
        'status' => 'success',
        'message' => $action === 'archive' ? 'Class archived' : 'Class restored',
        'class_id' => $classId,
        'student_id' => (int)$uid,
        'student_is_archived' => $desired
    ]);
} catch (Throwable $e) {
    error_json(500, 'Server error: ' . $e->getMessage());
}
