<?php
// List archived classes for the current student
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
    if (empty($authHeader) || !preg_match('/Bearer\s+(\S+)/i', $authHeader, $m)) { error_json(401, 'No token provided'); }
    $token = $m[1];
    $decoded = validateJWT($token);
    if (!$decoded) { error_json(401, 'Invalid or expired token'); }
    $uid = null;
    $root = (array)$decoded;
    $uid = $root['id'] ?? ($root['userId'] ?? ($root['user_id'] ?? ($root['sub'] ?? null)));
    if ($uid === null && isset($decoded->data)) {
        $data = (array)$decoded->data;
        $uid = $data['id'] ?? ($data['userId'] ?? ($data['user_id'] ?? ($data['sub'] ?? null)));
    }
    if ($uid === null && isset($decoded->user)) {
        $user = (array)$decoded->user;
        $uid = $user['id'] ?? ($user['userId'] ?? ($user['user_id'] ?? ($user['sub'] ?? null)));
    }
    if ($uid === null) { error_json(401, 'Token missing id'); }

    $db = (new Database())->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Ensure column exists
    $colCheck = $db->prepare("SELECT COUNT(*) AS c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='class_enrollments' AND COLUMN_NAME='student_is_archived'");
    $colCheck->execute();
    $exists = (int)$colCheck->fetch(PDO::FETCH_ASSOC)['c'] > 0;
    if (!$exists) { error_json(500, "Missing column class_enrollments.student_is_archived. Run migration."); }

    // Query archived enrollments for student with class metadata
    $sql = "SELECT c.id, c.class_name, c.class_code, c.section, c.subject, c.description, c.created_at,
                   e.student_is_archived
            FROM class_enrollments e
            JOIN classes c ON c.id = e.class_id
            WHERE e.student_id = :sid AND e.student_is_archived = 1
            ORDER BY c.created_at DESC";
    $st = $db->prepare($sql);
    $st->execute([':sid' => $uid]);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode(['status' => 'success', 'data' => $rows, 'count' => count($rows)]);
} catch (Throwable $e) {
    error_json(500, 'Server error: ' . $e->getMessage());
}
