<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once __DIR__ . '/../../cors.php';
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight early
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Robust auth: parse bearer, validate, normalize payload
$token = getBearerToken();
if (!$token) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

$decoded = validateJWT($token);
if (!$decoded) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid token']);
    exit();
}

$payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
$roleRaw = $payload['role'] ?? ($payload['user_role'] ?? ($payload['type'] ?? ''));
$role = strtolower(trim((string)$roleRaw));
if (!in_array($role, ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

$database = new Database();
$db = $database->getConnection();

// Handle both JSON and FormData requests, supporting multiple classIds, optional teacher solution, and optional rubric JSON
$classIds = [];
$solutionLanguage = null;
$solutionCode = null;
$solutionFile = null;
$rubricJson = null;
$curveBandsJson = null;
$maxPoints = null;
if (isset($_POST['classId']) || isset($_POST['classIds'])) {
    // FormData request (with potential file uploads)
    $title = $_POST['title'] ?? null;
    $description = $_POST['description'] ?? null;
    $dueDate = $_POST['dueDate'] ?? null;
    $attachment = $_FILES['attachment'] ?? null; // legacy single-file
    $attachments = $_FILES['attachments'] ?? null; // new multi-file array

    // Optional teacher solution fields
    $solutionLanguage = isset($_POST['solutionLanguage']) ? trim((string)$_POST['solutionLanguage']) : null;
    $solutionCode = isset($_POST['solutionCode']) ? (string)$_POST['solutionCode'] : null;
    $solutionFile = $_FILES['solutionFile'] ?? null;

    // Optional max points (perfect score per assignment)
    if (isset($_POST['maxPoints'])) {
        $mpRaw = trim((string)$_POST['maxPoints']);
        if ($mpRaw !== '' && is_numeric($mpRaw)) {
            $mpVal = (int)$mpRaw;
            if ($mpVal > 0) {
                $maxPoints = $mpVal;
            }
        }
    }

    // Optional curve bands JSON (string). Frontend should send JSON.stringify([...]) as `curveBands`.
    if (isset($_POST['curveBands'])) {
        $bandsRaw = (string)$_POST['curveBands'];
        $trimmed = trim($bandsRaw);
        if ($trimmed !== '') {
            $decodedBands = json_decode($trimmed, true);
            if (json_last_error() === JSON_ERROR_NONE && (is_array($decodedBands) || is_object($decodedBands))) {
                $curveBandsJson = json_encode($decodedBands, JSON_UNESCAPED_UNICODE);
            }
        }
    }

    // Optional rubric JSON (string). Frontend should send JSON.stringify([...]) as `rubric`.
    if (isset($_POST['rubric'])) {
        $rubricRaw = (string)$_POST['rubric'];
        $trimmed = trim($rubricRaw);
        if ($trimmed !== '') {
            // Basic validation: must decode to array or object; if invalid JSON, ignore to avoid breaking creation.
            $decodedRubric = json_decode($trimmed, true);
            if (json_last_error() === JSON_ERROR_NONE && (is_array($decodedRubric) || is_object($decodedRubric))) {
                $rubricJson = json_encode($decodedRubric, JSON_UNESCAPED_UNICODE);
            }
        }
    }

    // Normalize classIds from FormData: accept classIds[] array or single classId
    if (isset($_POST['classIds'])) {
        $rawIds = $_POST['classIds'];
        if (!is_array($rawIds)) {
            $rawIds = [$rawIds];
        }
        foreach ($rawIds as $cid) {
            $cid = (int)$cid;
            if ($cid > 0) {
                $classIds[] = $cid;
            }
        }
    }

    if (empty($classIds) && isset($_POST['classId'])) {
        $singleId = (int)$_POST['classId'];
        if ($singleId > 0) {
            $classIds[] = $singleId;
        }
    }
} else {
    // JSON request (backward compatibility)
    $data = json_decode(file_get_contents("php://input"));
    $title = $data->title ?? null;
    $description = $data->description ?? null;
    $dueDate = $data->dueDate ?? null;
    $attachment = null;
    $attachments = null;

    $solutionLanguage = isset($data->solutionLanguage) ? trim((string)$data->solutionLanguage) : null;
    $solutionCode = isset($data->solutionCode) ? (string)$data->solutionCode : null;

    if (isset($data->maxPoints)) {
        $mpVal = (int)$data->maxPoints;
        if ($mpVal > 0) {
            $maxPoints = $mpVal;
        }
    }

    // Optional rubric JSON from JSON body
    if (isset($data->rubric)) {
        $decodedRubric = json_decode(json_encode($data->rubric), true);
        if (is_array($decodedRubric) || is_object($decodedRubric)) {
            $rubricJson = json_encode($decodedRubric, JSON_UNESCAPED_UNICODE);
        }
    }

    // Optional curve bands JSON from JSON body
    if (isset($data->curveBands)) {
        $decodedBands = json_decode(json_encode($data->curveBands), true);
        if (is_array($decodedBands) || is_object($decodedBands)) {
            $curveBandsJson = json_encode($decodedBands, JSON_UNESCAPED_UNICODE);
        }
    }

    if (isset($data->classIds) && is_array($data->classIds)) {
        foreach ($data->classIds as $cid) {
            $cid = (int)$cid;
            if ($cid > 0) {
                $classIds[] = $cid;
            }
        }
    }

    if (empty($classIds) && isset($data->classId)) {
        $singleId = (int)$data->classId;
        if ($singleId > 0) {
            $classIds[] = $singleId;
        }
    }
}

if (empty($classIds) || !$title || !$description || !$dueDate) {
    http_response_code(400);
    echo json_encode(['message' => 'Missing required fields']);
    exit();
}

try {
    // Normalize teacher solution from optional upload: if solutionCode empty but solutionFile uploaded (.c/.java), read its content
    if ($solutionCode === null || trim($solutionCode) === '') {
        if ($solutionFile && is_array($solutionFile) && ($solutionFile['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
            $ext = strtolower(pathinfo($solutionFile['name'] ?? '', PATHINFO_EXTENSION));
            if (in_array($ext, ['c','java'], true) && isset($solutionFile['tmp_name']) && is_readable($solutionFile['tmp_name'])) {
                $content = @file_get_contents($solutionFile['tmp_name']);
                if ($content !== false && is_string($content)) {
                    $solutionCode = $content;
                }
            }
        }
    }

    // Prepare upload directory (absolute FS path) and relative URL path
    $baseDir = realpath(__DIR__ . '/../../');
    if ($baseDir === false) { $baseDir = dirname(__DIR__, 2); }
    $fsUploadDir = rtrim($baseDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'assignments' . DIRECTORY_SEPARATOR;
    $relUploadDir = 'uploads/assignments/';
    if (!is_dir($fsUploadDir)) { @mkdir($fsUploadDir, 0775, true); }

    // Check writability; if not writable, we'll still try, but avoid hard failure
    $dirWritable = is_dir($fsUploadDir) && is_writable($fsUploadDir);

    $allowedTypes = ['pdf','doc','docx','txt','jpg','jpeg','png'];
    $maxSize = 10 * 1024 * 1024; // 10MB

    // Collect uploaded files with original names
    $uploaded = [];
    $uploadAttempts = 0;
    $uploadErrors = [];
    $failedFiles = [];

    // Helper to save a single uploaded temp file to destination with fallbacks
    $saveUploaded = function(string $tmp, string $dest) {
        // Try move_uploaded_file first
        if (@move_uploaded_file($tmp, $dest)) { return true; }
        // Fallbacks: rename or copy
        if (@rename($tmp, $dest)) { return true; }
        if (@copy($tmp, $dest)) { return true; }
        // As a last resort, read and write
        $data = @file_get_contents($tmp);
        if ($data !== false && @file_put_contents($dest, $data) !== false) { return true; }
        return false;
    };

    // Legacy single file support
    if ($attachment && $attachment['error'] === UPLOAD_ERR_OK) {
        $ext = strtolower(pathinfo($attachment['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, $allowedTypes)) { http_response_code(400); echo json_encode(['message'=>'Invalid file type']); exit(); }
        if ($attachment['size'] > $maxSize) { http_response_code(400); echo json_encode(['message'=>'File size too large']); exit(); }
        $fileName = uniqid() . '_' . time() . '.' . $ext;
        $fullFsPath = $fsUploadDir . $fileName;
        // Try to save; don't abort on failure, just skip adding if it truly fails
        $uploadAttempts++;
        if ($saveUploaded($attachment['tmp_name'], $fullFsPath)) {
            $uploaded[] = [
                'path' => $relUploadDir . $fileName,
                'name' => $attachment['name']
            ];
        } else {
            $uploadErrors[] = 'legacy: failed to persist file (move/rename/copy/write)';
            $failedFiles[] = [
                'tmp' => $attachment['tmp_name'],
                'name' => $attachment['name'],
                'size' => (int)$attachment['size'],
                'type' => $attachment['type'] ?? null,
            ];
        }
    }

    // New multiple files support: attachments[] is a nested structure
    if ($attachments && isset($attachments['name']) && is_array($attachments['name'])) {
        $count = count($attachments['name']);
        for ($i = 0; $i < $count; $i++) {
            if (($attachments['error'][$i] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) { continue; }
            $name = $attachments['name'][$i];
            $tmp  = $attachments['tmp_name'][$i];
            $size = $attachments['size'][$i];
            $ext  = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            if (!in_array($ext, $allowedTypes)) { continue; }
            if ($size > $maxSize) { continue; }
            $fileName = uniqid() . '_' . time() . '_' . $i . '.' . $ext;
            $fullFsPath = $fsUploadDir . $fileName;
            $uploadAttempts++;
            if ($saveUploaded($tmp, $fullFsPath)) {
                $uploaded[] = [
                    'path' => $relUploadDir . $fileName,
                    'name' => $name
                ];
            } else {
                $uploadErrors[] = "attachments[$i]: failed to persist file (move/rename/copy/write)";
                $failedFiles[] = [
                    'tmp' => $tmp,
                    'name' => $name,
                    'size' => (int)$size,
                    'type' => $attachments['type'][$i] ?? null,
                ];
            }
        }
    }

    // Ensure assignment_attachments table exists and includes blob columns
    $db->exec("CREATE TABLE IF NOT EXISTS assignment_attachments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        assignment_id INT NOT NULL,
        file_path VARCHAR(255) NULL,
        original_filename VARCHAR(255) NULL,
        file_blob LONGBLOB NULL,
        mime_type VARCHAR(255) NULL,
        file_size INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (assignment_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    // Helper to ensure a column exists (compatible with MySQL/MariaDB without IF NOT EXISTS)
    $ensureColumn = function(PDO $db, string $table, string $column, string $definition) {
        try {
            $q = $db->prepare("SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :t AND COLUMN_NAME = :c");
            $q->execute([':t' => $table, ':c' => $column]);
            $exists = (int)$q->fetchColumn() > 0;
            if (!$exists) {
                $db->exec("ALTER TABLE `" . str_replace("`","``", $table) . "` ADD COLUMN `" . str_replace("`","``", $column) . "` " . $definition);
            }
        } catch (Throwable $e) {
            // Swallow errors to avoid 500; inserts will skip blob path if still missing
        }
    };

    $ensureColumn($db, 'assignment_attachments', 'file_blob', 'LONGBLOB NULL');
    $ensureColumn($db, 'assignment_attachments', 'mime_type', 'VARCHAR(255) NULL');
    $ensureColumn($db, 'assignment_attachments', 'file_size', 'INT NULL');

    // Determine if blob columns exist now
    $hasBlobCols = false;
    try {
        $q = $db->query("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assignment_attachments' AND COLUMN_NAME IN ('file_blob','mime_type','file_size')");
        $cnt = (int)$q->fetchColumn();
        $hasBlobCols = ($cnt >= 3);
    } catch (Throwable $e) { $hasBlobCols = false; }

    // Ensure file_path is nullable to allow blob-only rows
    try {
        $q = $db->query("SELECT IS_NULLABLE, COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assignment_attachments' AND COLUMN_NAME = 'file_path'");
        $info = $q->fetch(PDO::FETCH_ASSOC);
        if ($info && strtoupper($info['IS_NULLABLE'] ?? '') !== 'YES') {
            // Preserve existing type length
            $colType = trim($info['COLUMN_TYPE'] ?? 'VARCHAR(255)');
            $db->exec("ALTER TABLE assignment_attachments MODIFY COLUMN file_path ${colType} NULL");
        }
    } catch (Throwable $e) { /* ignore */ }

    // Ensure assignments table has rubric_json TEXT column to store rubric definition
    try {
        $q = $db->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assignments' AND COLUMN_NAME = 'rubric_json'");
        $q->execute();
        $exists = (int)$q->fetchColumn() > 0;
        if (!$exists) {
            $db->exec("ALTER TABLE assignments ADD COLUMN rubric_json TEXT NULL");
        }
    } catch (Throwable $e) {
        // Ignore errors; rubric will simply not be stored if column cannot be created
    }

    // Ensure assignments table has curve_bands_json TEXT column to store percentile bucket configuration
    try {
        $q = $db->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assignments' AND COLUMN_NAME = 'curve_bands_json'");
        $q->execute();
        $exists = (int)$q->fetchColumn() > 0;
        if (!$exists) {
            $db->exec("ALTER TABLE assignments ADD COLUMN curve_bands_json TEXT NULL");
        }
    } catch (Throwable $e) {
        // Ignore errors; curve bands will simply not be stored if column cannot be created
    }

    // Ensure assignments table has max_points column to store per-assignment perfect score
    try {
        $q = $db->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assignments' AND COLUMN_NAME = 'max_points'");
        $q->execute();
        $exists = (int)$q->fetchColumn() > 0;
        if (!$exists) {
            $db->exec("ALTER TABLE assignments ADD COLUMN max_points INT NULL");
        }
    } catch (Throwable $e) {
        // Ignore errors; max points will simply not be stored if column cannot be created
    }

    // For each selected class, insert an assignment and its attachments, including optional teacher solution and rubric
    $firstAttachment = $uploaded[0]['path'] ?? null;
    $assignmentIds = [];

    if (!empty($classIds)) {
        // Build INSERT with optional attachment_path, solution fields, rubric, curve bands, and max points
        $hasAttachmentPath = (bool)$firstAttachment;
        $fields = ['class_id', 'title', 'description', 'due_date'];
        $placeholders = ['?', '?', '?', '?'];
        $valuesBase = function($cid) use ($title, $description, $dueDate) {
            return [$cid, $title, $description, $dueDate];
        };

        if ($hasAttachmentPath) {
            $fields[] = 'attachment_path';
            $placeholders[] = '?';
        }
        if ($solutionLanguage !== null && trim($solutionLanguage) !== '') {
            $fields[] = 'solution_language';
            $placeholders[] = '?';
        }
        if ($solutionCode !== null && trim($solutionCode) !== '') {
            $fields[] = 'solution_code';
            $placeholders[] = '?';
        }
        if ($rubricJson !== null && trim($rubricJson) !== '') {
            $fields[] = 'rubric_json';
            $placeholders[] = '?';
        }
        if ($curveBandsJson !== null && trim($curveBandsJson) !== '') {
            $fields[] = 'curve_bands_json';
            $placeholders[] = '?';
        }
        if ($maxPoints !== null) {
            $fields[] = 'max_points';
            $placeholders[] = '?';
        }
        $fields[] = 'created_at';
        $placeholders[] = 'NOW()';

        $query = "INSERT INTO assignments (" . implode(',', $fields) . ") VALUES (" . implode(',', $placeholders) . ")";
        $stmt = $db->prepare($query);

        foreach ($classIds as $cid) {
            $vals = $valuesBase($cid);
            if ($hasAttachmentPath) {
                $vals[] = $firstAttachment;
            }
            if ($solutionLanguage !== null && trim($solutionLanguage) !== '') {
                $vals[] = $solutionLanguage;
            }
            if ($solutionCode !== null && trim($solutionCode) !== '') {
                $vals[] = $solutionCode;
            }
            if ($rubricJson !== null && trim($rubricJson) !== '') {
                $vals[] = $rubricJson;
            }
            if ($curveBandsJson !== null && trim($curveBandsJson) !== '') {
                $vals[] = $curveBandsJson;
            }
            if ($maxPoints !== null) {
                $vals[] = $maxPoints;
            }

            $stmt->execute($vals);

            $assignmentId = (int)$db->lastInsertId();
            $assignmentIds[] = $assignmentId;

            // Insert file-path based attachments
            if (!empty($uploaded)) {
                $ins = $db->prepare("INSERT INTO assignment_attachments (assignment_id, file_path, original_filename, file_blob, mime_type, file_size) VALUES (?, ?, ?, NULL, NULL, NULL)");
                foreach ($uploaded as $u) {
                    $ins->execute([$assignmentId, $u['path'], $u['name'] ?? basename($u['path'])]);
                }
            }

            // Insert blob-based attachments for failed files
            if (!empty($failedFiles)) {
                if ($hasBlobCols) {
                    $insB = $db->prepare("INSERT INTO assignment_attachments (assignment_id, file_path, original_filename, file_blob, mime_type, file_size) VALUES (?, NULL, ?, ?, ?, ?)");
                    foreach ($failedFiles as $f) {
                        $data = @file_get_contents($f['tmp']);
                        if ($data === false) { continue; }
                        $mime = $f['type'] ?: (function($name){ $ext=strtolower(pathinfo($name, PATHINFO_EXTENSION)); $map=['pdf'=>'application/pdf','doc'=>'application/msword','docx'=>'application/vnd.openxmlformats-officedocument.wordprocessingml.document','txt'=>'text/plain','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','png'=>'image/png']; return $map[$ext] ?? 'application/octet-stream'; })($f['name']);
                        $insB->bindParam(1, $assignmentId, PDO::PARAM_INT);
                        $orig = $f['name'];
                        $insB->bindParam(2, $orig, PDO::PARAM_STR);
                        $insB->bindParam(3, $data, PDO::PARAM_LOB);
                        $insB->bindParam(4, $mime, PDO::PARAM_STR);
                        $size = (int)$f['size'];
                        $insB->bindParam(5, $size, PDO::PARAM_INT);
                        $insB->execute();
                    }
                } else {
                    // Record a debug error when blob columns are not present
                    $uploadErrors[] = 'blob_columns_missing: could not store attachments in DB due to missing columns';
                }
            }
        }
    }

    http_response_code(201);
    echo json_encode([
        'message' => 'Assignment(s) created successfully',
        'assignmentIds' => $assignmentIds,
        'attachments' => array_map(function($u){ return $u['path']; }, $uploaded),
        // Debug info to help diagnose missing uploads in production
        'debug' => [
            'upload_dir' => $fsUploadDir,
            'attempts' => $uploadAttempts,
            'errors' => $uploadErrors,
            'dir_exists' => is_dir($fsUploadDir),
            'dir_writable' => is_writable($fsUploadDir),
        ]
    ]);
}
 catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Error creating assignment: ' . $e->getMessage()]);
}
?>