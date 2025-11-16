<?php
// Enable error reporting (log only, do not display to client)
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);
require_once __DIR__ . '/../../cors.php';

// Convert PHP warnings/notices into exceptions so we can return JSON consistently
set_error_handler(function($severity, $message, $file, $line) {
    if (!(error_reporting() & $severity)) {
        return false; // Respect @-operator and disabled levels
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

// Handle fatal errors and emit JSON

register_shutdown_function(function() {
    $error = error_get_last();
    if ($error && in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR])) {
        http_response_code(500);
        header('Content-Type: application/json');
        echo json_encode([
            'success' => false,
            'message' => 'A fatal error occurred during submission.',
            'timestamp' => date('c'),
            'details' => [
                'type' => $error['type'],
                'message' => $error['message'],
                'file' => $error['file'],
                'line' => $error['line']
            ]
        ]);
    }
});

// Preflight is handled in centralized cors.php

// Helper to check if a column exists in the current database for a table
function columnExists(PDO $db, string $table, string $column): bool {
    $sql = "SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = :column";
    $stmt = $db->prepare($sql);
    $stmt->execute([':table' => $table, ':column' => $column]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return isset($row['cnt']) ? ((int)$row['cnt'] > 0) : false;
}

// Set content type
header('Content-Type: application/json');

// Function to handle errors
function handleError($message, $statusCode = 500, $details = null) {
    // Log detailed error information
    $logMessage = "[$statusCode] $message";
    if ($details !== null) {
        if (is_array($details) || is_object($details)) {
            $logMessage .= "\n" . print_r($details, true);
        } else {
            $logMessage .= "\n$details";
        }
    }
    
    // Log to PHP error log
    error_log($logMessage);
    
    // Send error response
    http_response_code($statusCode);
    header('Content-Type: application/json');
    $response = [
        'success' => false,
        'message' => $message,
        'timestamp' => date('c')
    ];
    if ($details !== null) {
        $response['details'] = $details;
    }
    echo json_encode($response);
    exit();
}

// Include required files
$requiredFiles = [
    __DIR__ . '/../../config/database.php',
    __DIR__ . '/../../config/jwt.php',
    __DIR__ . '/../PlagiarismDetector.php' // <-- Added this line
];

foreach ($requiredFiles as $file) {
    if (!file_exists($file)) {
        handleError("Required file not found: " . basename($file), 500);
    }
    require_once $file;
}

// Read raw input ONCE so we don't consume the stream before JSON parsing
$__RAW_INPUT__ = null;
try {
    $__RAW_INPUT__ = file_get_contents('php://input');
} catch (Throwable $e) {
    $__RAW_INPUT__ = '';
}

// Log the request (best-effort, do not fail if fs not writable)
try {
    @file_put_contents(
        __DIR__ . '/../request_log.txt',
        "[" . date('Y-m-d H:i:s') . "] " .
        "Request Method: " . ($_SERVER['REQUEST_METHOD'] ?? '') . "\n" .
        "Content Type: " . ($_SERVER['CONTENT_TYPE'] ?? 'not set') . "\n" .
        "Request Data: " . ($__RAW_INPUT__ ?? '') . "\n\n",
        FILE_APPEND
    );
} catch (Throwable $e) {
    error_log('[create.php] request logging skipped: ' . $e->getMessage());
}

// Only handle POST requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    handleError('Method not allowed. Only POST is supported.', 405);
}


// Function to handle file uploads
function handleFileUpload($file, $submissionId) {
    $uploadDir = __DIR__ . '/../../uploads/submissions/' . $submissionId . '/';
    
    // Create directory if it doesn't exist
    if (!file_exists($uploadDir)) {
        @mkdir($uploadDir, 0777, true);
    }
    
    // Generate a unique filename
    $fileExt = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    // Only allow .c or .java files for student submissions
    if (!in_array($fileExt, ['c', 'java'], true)) {
        throw new Exception('Only .c or .java files are allowed for attachments');
    }
    $fileName = uniqid() . '.' . $fileExt;
    $targetPath = $uploadDir . $fileName;
    
    // Move the uploaded file
    if (!@move_uploaded_file($file['tmp_name'], $targetPath)) {
        // On read-only FS (Railway), skip persisting file to disk. We already read code into answer.
        error_log('[create.php] Skipping file persist, move_uploaded_file failed for ' . ($file['name'] ?? 'unknown'));
        return null;
    }
    
    return 'uploads/submissions/' . $submissionId . '/' . $fileName;
}

try {
    // Only handle POST requests
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        handleError('Method not allowed', 405);
    }

    // Get JWT token from headers (robust across SAPIs)
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $authHeader = $headers['Authorization'] ?? ($headers['authorization'] ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? ''));
    $authHeader = is_string($authHeader) ? trim($authHeader) : '';
    if (stripos($authHeader, 'Bearer ') === 0) {
        $token = substr($authHeader, 7);
    } else {
        $token = '';
    }
    $token = trim($token, " \t\r\n\0\x0B\"'");
    if ($token === '') {
        handleError('No token provided', 401);
    }
    
    // Validate JWT token and normalize student id
    $decoded = validateJWT($token);
    if (!$decoded) {
        handleError('Invalid or expired token', 401);
    }
    $studentId = null;
    // Prefer root claims, then data.*, then user.*; accept common aliases
    $root = (array)$decoded;
    $studentId = $root['id'] ?? ($root['userId'] ?? ($root['user_id'] ?? ($root['sub'] ?? null)));
    if ($studentId === null && isset($decoded->data)) {
        $data = (array)$decoded->data;
        $studentId = $data['id'] ?? ($data['userId'] ?? ($data['user_id'] ?? ($data['sub'] ?? null)));
    }
    if ($studentId === null && isset($decoded->user)) {
        $user = (array)$decoded->user;
        $studentId = $user['id'] ?? ($user['userId'] ?? ($user['user_id'] ?? ($user['sub'] ?? null)));
    }
    if ($studentId === null) {
        handleError('Token missing required claims', 401);
    }

    // Initialize variables
    $assignmentId = null;
    $answer = '';
    $files = [];
    
    // Check if this is a multipart form data request (file upload or just text)
    $isMultipart = !empty($_POST) || !empty($_FILES);
    // Debug: log inbound payload shape
    if ($isMultipart) {
        error_log('[create.php] Multipart POST keys: ' . implode(',', array_keys($_POST)));
        error_log('[create.php] FILES keys: ' . implode(',', array_keys($_FILES)));
        if (!empty($_FILES)) {
            error_log('[create.php] FILES structure: ' . print_r($_FILES, true));
        }
    }
    
    if ($isMultipart) {
        $assignmentId = $_POST['assignmentId'] ?? null;
        $answer = $_POST['answer'] ?? '';
        if (!empty($_FILES['attachments'])) {
            if (is_array($_FILES['attachments']['name'])) {
                for ($i = 0; $i < count($_FILES['attachments']['name']); $i++) {
                    if ($_FILES['attachments']['error'][$i] === UPLOAD_ERR_OK) {
                        $files[] = [
                            'name' => $_FILES['attachments']['name'][$i],
                            'type' => $_FILES['attachments']['type'][$i],
                            'tmp_name' => $_FILES['attachments']['tmp_name'][$i],
                            'error' => $_FILES['attachments']['error'][$i],
                            'size' => $_FILES['attachments']['size'][$i]
                        ];
                    }
                }
            } else {
                if ($_FILES['attachments']['error'] === UPLOAD_ERR_OK) {
                    $files[] = $_FILES['attachments'];
                }
            }
        }
        // If no text answer provided, but a .c or .java file exists, read its content as the answer
        if (empty(trim($answer)) && !empty($files)) {
            foreach ($files as $f) {
                $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
                if ((($ext === 'c') || ($ext === 'java')) && isset($f['tmp_name']) && is_readable($f['tmp_name'])) {
                    $content = @file_get_contents($f['tmp_name']);
                    if ($content !== false) {
                        $answer = (string)$content;
                        break;
                    }
                }
            }
        }
    } else {
        $data = json_decode($__RAW_INPUT__ ?? '', true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            handleError('Invalid JSON data');
        }
        $assignmentId = $data['assignmentId'] ?? null;
        $answer = $data['answer'] ?? '';
    }
    
    if (empty($assignmentId)) {
        handleError('Missing required field: assignmentId');
    }
    
    if (empty(trim($answer)) && empty($files)) {
        handleError('Either answer text or file must be provided');
    }

    // Database connection
    $database = new Database();
    $db = $database->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Ensure submissions table exists (idempotent, safe if already present)
    // Do this BEFORE starting a transaction, since MySQL DDL causes implicit commits.
    try {
        $db->exec("CREATE TABLE IF NOT EXISTS submissions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            assignment_id INT NOT NULL,
            student_id INT NOT NULL,
            answer TEXT NULL,
            grade INT NULL,
            feedback TEXT NULL,
            plagiarism_data LONGTEXT NULL,
            is_late TINYINT(1) NOT NULL DEFAULT 0,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
            INDEX (assignment_id),
            INDEX (student_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Throwable $t) {
        // If creation fails (e.g., insufficient perms), proceed and let subsequent ops error explicitly
        error_log('[create.php] submissions table ensure failed: ' . $t->getMessage());
    }

    // Start transaction AFTER DDL to avoid implicit commit issues
    $db->beginTransaction();
    
    // Discover schema differences at runtime
    $answerColumn = 'answer';
    foreach (['answer', 'answer_text', 'code'] as $candidate) {
        if (columnExists($db, 'submissions', $candidate)) {
            $answerColumn = $candidate;
            break;
        }
    }
    $hasPlagiarismCol = columnExists($db, 'submissions', 'plagiarism_data');
    $hasUpdatedAtCol = columnExists($db, 'submissions', 'updated_at');
    $hasCreatedAtCol = columnExists($db, 'submissions', 'created_at');
    $hasIsLateCol = columnExists($db, 'submissions', 'is_late');
    $hasSolutionClosenessCol = columnExists($db, 'submissions', 'solution_closeness');
    if (!$hasSolutionClosenessCol) {
        try {
            $db->exec('ALTER TABLE submissions ADD COLUMN solution_closeness TINYINT NULL');
            $hasSolutionClosenessCol = true;
        } catch (Throwable $t) {
            error_log('[create.php] Could not add solution_closeness column: ' . $t->getMessage());
        }
    }
    if (!$hasIsLateCol) {
        try {
            $db->exec('ALTER TABLE submissions ADD COLUMN is_late TINYINT(1) NOT NULL DEFAULT 0');
            $hasIsLateCol = true;
        } catch (Throwable $t) {
            // ignore if cannot alter; we will simply not set is_late
            error_log('[create.php] Could not add is_late column: ' . $t->getMessage());
        }
    }

    // Determine lateness and load teacher solution for this assignment
    $isLate = 0;
    $teacherSolutionCode = null;
    try {
        $dueStmt = $db->prepare('SELECT due_date, solution_code FROM assignments WHERE id = :id');
        $dueStmt->bindParam(':id', $assignmentId, PDO::PARAM_INT);
        $dueStmt->execute();
        $dueRow = $dueStmt->fetch(PDO::FETCH_ASSOC);
        if ($dueRow) {
            if (!empty($dueRow['due_date'])) {
                $nowTs = time();
                $dueTs = strtotime($dueRow['due_date']);
                if ($dueTs !== false && $nowTs > $dueTs) {
                    $isLate = 1;
                }
            }
            if (!empty($dueRow['solution_code'])) {
                $teacherSolutionCode = (string)$dueRow['solution_code'];
            }
        }
    } catch (Throwable $t) {
        error_log('[create.php] Failed to evaluate due date / solution: ' . $t->getMessage());
    }
    
    // Check for existing submission
    $checkQuery = "SELECT id, grade, feedback FROM submissions WHERE assignment_id = :assignmentId AND student_id = :studentId";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':assignmentId', $assignmentId, PDO::PARAM_INT);
    $checkStmt->bindParam(':studentId', $studentId, PDO::PARAM_INT);
    $checkStmt->execute();
    $existingSubmission = $checkStmt->fetch(PDO::FETCH_ASSOC);
    $isResubmission = ($existingSubmission !== false);
    
    // Initialize grade, feedback, and plagiarism data
    $grade = 100;
    $feedback = "Submission received. Your work will be reviewed shortly.";
    $plagiarismData = json_encode(['detected' => false, 'checked_at' => date('Y-m-d H:i:s')]);

    // Prepare content for plagiarism check (text answer or file content)
    $answerForCheck = $answer;
    if (empty($answerForCheck) && !empty($files)) {
        // Try to read the first uploaded file content (from tmp_name) for comparison
        try {
            $firstFile = $files[0];
            if (isset($firstFile['tmp_name']) && is_readable($firstFile['tmp_name'])) {
                $candidate = @file_get_contents($firstFile['tmp_name']);
                if ($candidate !== false && is_string($candidate)) {
                    $answerForCheck = $candidate;
                }
            }
        } catch (Throwable $t) {
            error_log('[create.php] Unable to read uploaded file for plagiarism check: ' . $t->getMessage());
        }
    }

    // If answer content is empty (including empty uploaded code), set grade to 0 and skip plagiarism
    if (trim((string)$answerForCheck) === '') {
        $grade = 0;
        $feedback = "No answer content detected. Empty submission (uploaded code had no content).";
    }

    // Initialize plagiarism tracking
    $matchCount = 0;
    $plagiarismDetected = false;
    $hasIdentical = false;
    $identicalWithSubmissionId = null;
    // Initialize similarity/originality defaults
    $originalityPercent = 100;
    $similarityPercent = 0;

    // Plagiarism Check (guarded)
    if (trim((string)$answerForCheck) !== '') {
        try {
            $detectorAvailable = class_exists('PlagiarismDetector');
            // Dynamically select fields we know exist and prefer the one that actually has content using COALESCE
            $answerCols = [];
            foreach (['answer', 'answer_text', 'code'] as $cand) {
                if (columnExists($db, 'submissions', $cand)) { $answerCols[] = "s.$cand"; }
            }
            if (empty($answerCols)) { $answerCols[] = "s.$answerColumn"; }
            $answerExpr = 'COALESCE(' . implode(', ', $answerCols) . ')';
            $selectFields = $answerExpr . " AS answer, s.id, u.first_name, u.last_name";
            if ($hasCreatedAtCol) { $selectFields .= ", s.created_at"; }
            $otherSubmissionsQuery = "SELECT $selectFields FROM submissions s JOIN users u ON s.student_id = u.id WHERE s.assignment_id = :assignmentId AND s.student_id != :studentId";
            $stmt = $db->prepare($otherSubmissionsQuery);
            $stmt->bindParam(':assignmentId', $assignmentId, PDO::PARAM_INT);
            $stmt->bindParam(':studentId', $studentId, PDO::PARAM_INT);
            $stmt->execute();
            $otherSubmissions = $stmt->fetchAll(PDO::FETCH_ASSOC);

            if ($detectorAvailable) {
                // Configure detector only for cleaning here
                PlagiarismDetector::config([
                    'n_gram_size' => 2,
                    'similarity_threshold' => 0.45,
                    'min_tokens' => 1
                ]);
                // Normalize current answer into non-empty trimmed lines
                $cleanCurrent = PlagiarismDetector::cleanSourceCode($answerForCheck);
            } else {
                $cleanCurrent = $answerForCheck;
            }
            $currentLinesRaw = preg_split('/\r\n|\r|\n/', $cleanCurrent);
            $currentLines = [];
            foreach ($currentLinesRaw as $ln) { $t = trim($ln); if ($t !== '') { $currentLines[] = $t; } }
            $totalCurrentLines = count($currentLines);
            $perStudentLineMatches = [];
            $matchedLineSet = [];

            foreach ($otherSubmissions as $otherSubmission) {
                try {
                    $otherAnswer = isset($otherSubmission['answer']) ? (string)$otherSubmission['answer'] : '';
                    $cleanOther = $detectorAvailable ? PlagiarismDetector::cleanSourceCode($otherAnswer) : $otherAnswer;
                    if (!$hasIdentical && $totalCurrentLines > 0 && $cleanOther === $cleanCurrent) {
                        $hasIdentical = true;
                        $identicalWithSubmissionId = $otherSubmission['id'] ?? null;
                    }
                    $otherLinesRaw = preg_split('/\r\n|\r|\n/', $cleanOther);
                    $otherLineSet = [];
                    foreach ($otherLinesRaw as $oln) { $ot = trim($oln); if ($ot !== '') { $otherLineSet[$ot] = true; } }
                    $perCount = 0;
                    foreach ($currentLines as $cl) { if (isset($otherLineSet[$cl])) { $perCount++; $matchedLineSet[$cl] = true; } }
                    $perStudentLineMatches[] = [
                        'student_name' => ($otherSubmission['first_name'] ?? '') . ' ' . ($otherSubmission['last_name'] ?? ''),
                        'matched_lines' => $perCount
                    ];
                } catch (Throwable $t) { error_log('[create.php] Line match compare error: ' . $t->getMessage()); continue; }
            }

            $uniqueMatchedCount = count($matchedLineSet);
            $deduction = max(0, min(100, $uniqueMatchedCount * 2));
            $grade = max(0, 100 - $deduction);
            $originalityPercent = 100 - $deduction;
            $similarityPercent = ($totalCurrentLines > 0) ? (int)round(($uniqueMatchedCount / $totalCurrentLines) * 100) : 0;
            if ($hasIdentical && $totalCurrentLines > 0) { $originalityPercent = 0; $similarityPercent = 100; }
            $origLabel = '';
            if ($originalityPercent <= 40) { $origLabel = ' (Likely Plagiarized)'; }
            elseif ($originalityPercent >= 70) { $origLabel = ' (Original)'; }
            if ($hasIdentical && $totalCurrentLines > 0) { $origLabel = ' (Plagiarized)'; }
            if ($uniqueMatchedCount > 0) {
                $feedback .= "\n\nPlagiarism check: {$uniqueMatchedCount} matching code line(s) found across other submissions. Deducted {$deduction} point(s). Originality: {$originalityPercent}%. Similarity: {$similarityPercent}%.{$origLabel}";
            } else {
                $feedback .= "\n\nPlagiarism check: No matching code lines found. Originality: {$originalityPercent}%. Similarity: {$similarityPercent}%.{$origLabel}";
            }
            $plagiarismData = json_encode([
                'detected' => (($uniqueMatchedCount > 0) || $hasIdentical),
                'identical_match' => $hasIdentical,
                'identical_with_submission_id' => $identicalWithSubmissionId,
                'per_student' => $perStudentLineMatches,
                'unique_matched_lines' => array_values(array_keys($matchedLineSet)),
                'metrics' => [
                    'total_current_lines' => $totalCurrentLines,
                    'unique_matched_count' => $uniqueMatchedCount,
                    'deduction_points' => $deduction,
                    'originality_percent' => $originalityPercent,
                    'similarity_percent' => $similarityPercent
                ],
                'checked_at' => date('Y-m-d H:i:s')
            ]);
            $plagiarismDetected = (($uniqueMatchedCount > 0) || $hasIdentical);
            error_log('[plagiarism-summary] others=' . count($otherSubmissions)
                . ', uniqueMatchedLines=' . $uniqueMatchedCount
                . ', totalCurrentLines=' . $totalCurrentLines
                . ', originality=' . $originalityPercent . '%');
        } catch (Throwable $t) {
            // Do not fail submission due to plagiarism pipeline issues
            error_log('[create.php] Plagiarism pipeline error: ' . $t->getMessage());
        }
    }

    // Removed resubmission override rule to allow plagiarism penalties to lower resubmission grades

    // Compute closeness to teacher solution (if a solution is stored and we have answer content)
    $solutionCloseness = null;
    if ($teacherSolutionCode !== null && trim((string)$answerForCheck) !== '') {
        try {
            // Simple normalization: lowercase, remove extra spaces and blank lines
            $normalize = function(string $code): array {
                $code = str_replace(["\r\n", "\r"], "\n", $code);
                $lines = explode("\n", $code);
                $tokens = [];
                foreach ($lines as $line) {
                    $line = trim($line);
                    if ($line === '') { continue; }
                    // Remove simple C/Java style comments
                    $line = preg_replace('/\/\/.*$/', '', $line); // // comment
                    $line = preg_replace('/\/\*.*?\*\//s', '', $line); // /* */ comment
                    $line = trim($line);
                    if ($line === '') { continue; }
                    // Split into tokens on non-word characters
                    $parts = preg_split('/[^A-Za-z0-9_]+/', strtolower($line));
                    foreach ($parts as $p) {
                        if ($p !== '') { $tokens[] = $p; }
                    }
                }
                return $tokens;
            };

            $teacherTokens = $normalize($teacherSolutionCode);
            $studentTokens = $normalize($answerForCheck);
            $total = max(count($teacherTokens), 1);
            if (!empty($teacherTokens) && !empty($studentTokens)) {
                // Count how many teacher tokens appear in student tokens (set-based for simplicity)
                $studentSet = [];
                foreach ($studentTokens as $t) { $studentSet[$t] = true; }
                $matched = 0;
                foreach ($teacherTokens as $t) {
                    if (isset($studentSet[$t])) { $matched++; }
                }
                $solutionCloseness = (int)round(($matched / $total) * 100);
            } else {
                $solutionCloseness = 0;
            }
        } catch (Throwable $t) {
            error_log('[create.php] Solution closeness computation error: ' . $t->getMessage());
            $solutionCloseness = null;
        }
    }

    // Insert or Update submission (schema-aware)
    if ($isResubmission) {
        $setParts = [];
        $setParts[] = "$answerColumn = :answer";
        $setParts[] = "grade = :grade";
        $setParts[] = "feedback = :feedback";
        if ($hasPlagiarismCol) {
            $setParts[] = "plagiarism_data = :plagiarismData";
        }
        if ($hasIsLateCol) {
            $setParts[] = "is_late = :isLate";
        }
        if ($hasSolutionClosenessCol && $solutionCloseness !== null) {
            $setParts[] = "solution_closeness = :solutionCloseness";
        }
        if ($hasUpdatedAtCol) {
            $setParts[] = "updated_at = NOW()";
        }
        $query = "UPDATE submissions SET " . implode(', ', $setParts) . " WHERE id = :id";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':id', $existingSubmission['id'], PDO::PARAM_INT);
    } else {
        $columns = ['assignment_id', 'student_id', $answerColumn, 'grade', 'feedback'];
        $placeholders = [':assignmentId', ':studentId', ':answer', ':grade', ':feedback'];
        if ($hasPlagiarismCol) {
            $columns[] = 'plagiarism_data';
            $placeholders[] = ':plagiarismData';
        }
        if ($hasIsLateCol) {
            $columns[] = 'is_late';
            $placeholders[] = ':isLate';
        }
        if ($hasSolutionClosenessCol && $solutionCloseness !== null) {
            $columns[] = 'solution_closeness';
            $placeholders[] = ':solutionCloseness';
        }
        $query = "INSERT INTO submissions (" . implode(',', $columns) . ") VALUES (" . implode(',', $placeholders) . ")";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':assignmentId', $assignmentId, PDO::PARAM_INT);
        $stmt->bindParam(':studentId', $studentId, PDO::PARAM_INT);
    }

    $stmt->bindParam(':answer', $answer, PDO::PARAM_STR);
    $stmt->bindParam(':grade', $grade);
    $stmt->bindParam(':feedback', $feedback, PDO::PARAM_STR);
    if ($hasPlagiarismCol) {
        $stmt->bindParam(':plagiarismData', $plagiarismData, PDO::PARAM_STR);
    }
    if ($hasIsLateCol) {
        $stmt->bindParam(':isLate', $isLate, PDO::PARAM_INT);
    }
    if ($hasSolutionClosenessCol && $solutionCloseness !== null) {
        $stmt->bindParam(':solutionCloseness', $solutionCloseness, PDO::PARAM_INT);
    }
    $stmt->execute();

    $submissionId = $isResubmission ? $existingSubmission['id'] : $db->lastInsertId();

    // Handle file uploads
    if (!empty($files)) {
        foreach ($files as $file) {
            // Enforce .c or .java only at upload stage as well
            $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            if (!in_array($ext, ['c', 'java'], true)) {
                throw new Exception('Only .c or .java files are allowed for attachments');
            }
            handleFileUpload($file, $submissionId);
        }
    }

    if ($db->inTransaction()) { $db->commit(); }

    header('Content-Type: application/json');
    http_response_code(200);
    echo json_encode([
        'success' => true,
        'message' => $isResubmission ? 'Submission updated successfully' : 'Submission created successfully',
        'submissionId' => $submissionId,
        'grade' => $grade,
        'feedback' => $feedback,
        'isResubmission' => $isResubmission,
        'originality' => $originalityPercent,
        'similarity' => $similarityPercent,
        'solutionCloseness' => $solutionCloseness
    ]);
    exit;
} catch (Exception $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    handleError('An unexpected error occurred during submission.', 500, ['error' => $e->getMessage()]);
}
