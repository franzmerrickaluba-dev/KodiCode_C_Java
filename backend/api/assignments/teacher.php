<?php
ini_set('display_errors', 0);
require_once __DIR__ . '/../../config/cors.php';
header('Content-Type: application/json; charset=UTF-8');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// DB connection via shared config (Railway env aware)
try {
    $db = (new Database())->getConnection();
    $db->exec("set names utf8");
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Get teacher from JWT token using robust header parsing
$token = getBearerToken();
if (!$token) { http_response_code(401); echo json_encode(['message' => 'No token provided']); exit(); }
$user = validateJWT($token);

if (!$user) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid token']);
    exit();
}

// Support different token shapes (decoded->data->role etc.)
$role = strtolower($user->role ?? ($user->data->role ?? ($user->user->role ?? '')));
if ($role !== 'teacher' && $role !== 'admin') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden - not a teacher or admin']);
    exit();
}

$teacher_id = (int)($user->id ?? ($user->data->id ?? ($user->user->id ?? 0)));

// Get class_id from query parameter if provided
$class_id = isset($_GET['classId']) ? intval($_GET['classId']) : null;

try {
    if ($class_id) {
        // Get assignments for specific class (include rubric_json for rubric-based grading)
        $query = "SELECT a.id, a.title, a.description, a.due_date as dueDate, a.created_at as createdAt, a.rubric_json, c.class_name
                  FROM assignments a
                  JOIN classes c ON a.class_id = c.id
                  WHERE c.teacher_id = :teacherId AND a.class_id = :classId
                  ORDER BY a.created_at DESC";
        
        $stmt = $db->prepare($query);
        $stmt->bindParam(':teacherId', $teacher_id);
        $stmt->bindParam(':classId', $class_id);
    } else {
        // Get all assignments for teacher's classes (include rubric_json)
        $query = "SELECT a.id, a.title, a.description, a.due_date as dueDate, a.created_at as createdAt, a.rubric_json, c.class_name
                  FROM assignments a
                  JOIN classes c ON a.class_id = c.id
                  WHERE c.teacher_id = :teacherId
                  ORDER BY a.created_at DESC";
        
        $stmt = $db->prepare($query);
        $stmt->bindParam(':teacherId', $teacher_id);
    }
    
    $stmt->execute();
    $assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Helper to check optional columns on submissions table
    $columnExists = function(PDO $db, string $table, string $column) {
        $sql = "SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :t AND COLUMN_NAME = :c";
        $st = $db->prepare($sql);
        $st->execute([':t' => $table, ':c' => $column]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        return isset($row['cnt']) ? ((int)$row['cnt'] > 0) : false;
    };

    $hasSolutionCloseness = $columnExists($db, 'submissions', 'solution_closeness');
    
    // Get submissions and attachments for each assignment
    foreach ($assignments as &$assignment) {
        // Include solution_closeness if the column exists
        $selectCols = "s.student_id as studentId, s.grade, s.feedback, s.submitted_at as submittedAt, s.plagiarism_data";
        if ($hasSolutionCloseness) {
            $selectCols .= ", s.solution_closeness";
        }
        $selectCols .= ", u.first_name as firstName, u.last_name as lastName, u.email";

        $submissionQuery = "SELECT $selectCols
                           FROM submissions s
                           JOIN users u ON s.student_id = u.id
                           WHERE s.assignment_id = :assignmentId";
                           
        $submissionStmt = $db->prepare($submissionQuery);
        $submissionStmt->bindParam(':assignmentId', $assignment['id']);
        $submissionStmt->execute();
        $submissions = $submissionStmt->fetchAll(PDO::FETCH_ASSOC);

        // Convert grades to numbers and format the data, computing originality/similarity from plagiarism_data
        $assignment['submissions'] = array_map(function($sub) {
            $originality = null;
            $similarity = null;
            $matchCount = null;
            if (!empty($sub['plagiarism_data'])) {
                $pdata = json_decode($sub['plagiarism_data'], true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($pdata)) {
                    // Preferred (new) fields from submissions/create.php
                    if (isset($pdata['metrics']) && is_array($pdata['metrics'])) {
                        if (isset($pdata['metrics']['originality_percent'])) {
                            $originality = max(0, min(100, (float)$pdata['metrics']['originality_percent']));
                        }
                        if (isset($pdata['metrics']['similarity_percent'])) {
                            $similarity = max(0, min(100, (float)$pdata['metrics']['similarity_percent']));
                        }
                        if (isset($pdata['metrics']['unique_matched_count'])) {
                            $matchCount = (int)$pdata['metrics']['unique_matched_count'];
                        }
                    }
                    if ($matchCount === null && isset($pdata['unique_matched_lines']) && is_array($pdata['unique_matched_lines'])) {
                        $matchCount = count($pdata['unique_matched_lines']);
                    }

                    // Backward-compatible fallback (old structure using max_similarity/matches)
                    if ($originality === null) {
                        $maxSim = 0.0;
                        if (isset($pdata['metrics']['max_similarity'])) {
                            $maxSim = (float)$pdata['metrics']['max_similarity']; // already percent 0..100
                        } elseif (!empty($pdata['detected']) && isset($pdata['matches']) && is_array($pdata['matches'])) {
                            $maxSim = (float)max(array_map(function($m){ return is_array($m) && isset($m['similarity']) ? (float)$m['similarity'] : 0; }, $pdata['matches']));
                        }
                        $originality = max(0, min(100, 100 - $maxSim));
                        if ($similarity === null) {
                            $similarity = max(0, min(100, $maxSim));
                        }
                    }
                    if ($matchCount === null) {
                        if (isset($pdata['metrics']['match_count'])) {
                            $matchCount = (int)$pdata['metrics']['match_count'];
                        } elseif (isset($pdata['matches']) && is_array($pdata['matches'])) {
                            $matchCount = count($pdata['matches']);
                        } else {
                            $matchCount = 0;
                        }
                    }
                }
            }
            return [
                'studentId' => (int)$sub['studentId'],
                'grade' => $sub['grade'] !== null ? (float)$sub['grade'] : null,
                'feedback' => $sub['feedback'],
                'submittedAt' => $sub['submittedAt'],
                'studentName' => trim($sub['firstName'] . ' ' . $sub['lastName']),
                'email' => $sub['email'],
                'originality' => $originality,
                'similarity' => $similarity,
                'matchCount' => $matchCount,
                'solutionCloseness' => isset($sub['solution_closeness']) && $sub['solution_closeness'] !== null
                    ? (int)$sub['solution_closeness']
                    : null
            ];
        }, $submissions);

        // Attachments: include legacy attachment_path plus any from assignment_attachments
        try {
            $attachments = [];
            // Legacy single attachment on assignments table
            if (isset($assignment['id'])) {
                $aid = (int)$assignment['id'];
                // Try to read legacy column if it exists
                $legacyPath = null;
                try {
                    $chk = $db->prepare("SELECT attachment_path FROM assignments WHERE id = :id");
                    $chk->execute([':id' => $aid]);
                    $row = $chk->fetch(PDO::FETCH_ASSOC);
                    if ($row && !empty($row['attachment_path'])) { $legacyPath = $row['attachment_path']; }
                } catch (Throwable $t) { /* ignore */ }

                $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
                $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
                $toUrl = function($path) use ($scheme, $host) {
                    $p = '/' . ltrim($path, '/');
                    return $scheme . '://' . $host . $p;
                };

                if ($legacyPath) {
                    $attachments[] = [
                        'url' => $toUrl($legacyPath),
                        'path' => $legacyPath,
                        'name' => basename($legacyPath)
                    ];
                }

                // New multiple attachments table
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
                            // Blob-backed file; serve via attachment endpoint
                            $aidRow = (int)($r['id'] ?? 0);
                            if ($aidRow > 0) {
                                $endpoint = $scheme . '://' . $host . '/api/assignments/attachment.php?id=' . $aidRow;
                                // Append filename hint
                                if ($name) { $endpoint .= '&filename=' . rawurlencode($name); }
                                $attachments[] = [
                                    'url' => $endpoint,
                                    'path' => 'blob:' . $aidRow,
                                    'name' => $name
                                ];
                            }
                        }
                    }
                } catch (Throwable $t) { /* ignore */ }
            }
            $assignment['attachments'] = $attachments;
        } catch (Throwable $t) {
            $assignment['attachments'] = [];
        }
    }

    echo json_encode([
        'status' => 'success',
        'data' => $assignments
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Server error', 
        'error' => $e->getMessage()
    ]);
}
?>
