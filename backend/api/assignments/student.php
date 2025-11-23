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
        // Helper to check if a column exists
        $hasCol = function(PDO $db, string $table, string $col): bool {
            try {
                $sql = "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :t AND COLUMN_NAME = :c";
                $st = $db->prepare($sql);
                $st->execute([':t' => $table, ':c' => $col]);
                return (bool)$st->fetchColumn();
            } catch (Throwable $e) {
                return false;
            }
        };

        $fields = [
            'a.id',
            'a.title'
        ];
        if ($hasCol($db, 'assignments', 'description')) { $fields[] = 'a.description'; }
        if ($hasCol($db, 'assignments', 'due_date')) { $fields[] = 'a.due_date as dueDate'; }
        if ($hasCol($db, 'assignments', 'created_at')) { $fields[] = 'a.created_at as createdAt'; }
        if ($hasCol($db, 'assignments', 'attachment_path')) { $fields[] = 'a.attachment_path as attachmentPath'; }
        if ($hasCol($db, 'assignments', 'rubric_json')) { $fields[] = 'a.rubric_json as rubric'; }
        if ($hasCol($db, 'assignments', 'max_points')) { $fields[] = 'a.max_points as maxPoints'; }

        // classes.class_name or classes.name
        if ($hasCol($db, 'classes', 'class_name')) {
            $fields[] = 'c.class_name as className';
        } elseif ($hasCol($db, 'classes', 'name')) {
            $fields[] = 'c.name as className';
        }
        $fields[] = 'c.id as class_id';

        // submission status
        $fields[] = 'CASE WHEN s.id IS NOT NULL THEN "submitted" ELSE "pending" END as status';
        if ($hasCol($db, 'submissions', 'grade')) { $fields[] = 's.grade'; }
        if ($hasCol($db, 'submissions', 'feedback')) { $fields[] = 's.feedback'; }
        if ($hasCol($db, 'submissions', 'teacher_score')) { $fields[] = 's.teacher_score as teacherScore'; }

        $select = implode(",\n                         ", $fields);

        $query = "SELECT $select
                  FROM assignments a
                  JOIN classes c ON a.class_id = c.id
                  JOIN class_enrollments ce ON c.id = ce.class_id
                  LEFT JOIN submissions s ON a.id = s.assignment_id AND s.student_id = :sid1
                  WHERE ce.student_id = :sid2
                  AND ce.status = 'active'";

        // Order by due_date if it exists, otherwise created_at, otherwise id
        if ($hasCol($db, 'assignments', 'due_date')) {
            $query .= " ORDER BY a.due_date ASC";
        } elseif ($hasCol($db, 'assignments', 'created_at')) {
            $query .= " ORDER BY a.created_at DESC";
        } else {
            $query .= " ORDER BY a.id DESC";
        }

        $stmt = $db->prepare($query);
        $stmt->bindValue(':sid1', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':sid2', $userId, PDO::PARAM_INT);
        $stmt->execute();

        $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Attach attachments with absolute URLs per assignment
        $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        $toUrl = function($path) use ($scheme, $host) {
            // If already absolute (http, https, data), return as is
            if (preg_match('/^(?:https?:|data:)/i', $path)) { return $path; }
            $p = '/' . ltrim($path, '/');
            return $scheme . '://' . $host . $p;
        };

        foreach ($assignments as &$a) {
            $attachments = [];
            $aid = (int)($a['id'] ?? 0);
            if ($aid > 0) {
                // Legacy single attachment if column exists in selection
                if (!empty($a['attachmentPath'])) {
                    $attachments[] = [
                        'url' => $toUrl($a['attachmentPath']),
                        'path' => $a['attachmentPath'],
                        'name' => basename($a['attachmentPath'])
                    ];
                } else {
                    // Attempt to read legacy column directly to be safe
                    try {
                        $chk = $db->prepare("SELECT attachment_path FROM assignments WHERE id = :id");
                        $chk->execute([':id' => $aid]);
                        $row = $chk->fetch(PDO::FETCH_ASSOC);
                        if ($row && !empty($row['attachment_path'])) {
                            $attachments[] = [
                                'url' => $toUrl($row['attachment_path']),
                                'path' => $row['attachment_path'],
                                'name' => basename($row['attachment_path'])
                            ];
                        }
                    } catch (Throwable $t) { /* ignore */ }
                }

                // New multiple attachments table (support both file paths and blob-backed)
                try {
                    $att = $db->prepare("SELECT id, file_path, original_filename FROM assignment_attachments WHERE assignment_id = :id ORDER BY id ASC");
                    $att->execute([':id' => $aid]);
                    $rows = $att->fetchAll(PDO::FETCH_ASSOC);
                    foreach ($rows as $r) {
                        $fp = $r['file_path'] ?? '';
                        $name = $r['original_filename'] ?? ($fp ? basename($fp) : 'attachment');
                        if ($fp) {
                            $attachments[] = [
                                'url' => $toUrl($fp),
                                'path' => $fp,
                                'name' => $name
                            ];
                        } else {
                            $rid = (int)($r['id'] ?? 0);
                            if ($rid > 0) {
                                $endpoint = $scheme . '://' . $host . '/api/assignments/attachment.php?id=' . $rid;
                                if ($name) { $endpoint .= '&filename=' . rawurlencode($name); }
                                $attachments[] = [
                                    'url' => $endpoint,
                                    'path' => 'blob:' . $rid,
                                    'name' => $name
                                ];
                            }
                        }
                    }
                } catch (Throwable $t) { /* ignore */ }
            }
            $a['attachments'] = $attachments;
        }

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
