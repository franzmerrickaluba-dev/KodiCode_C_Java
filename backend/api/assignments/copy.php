<?php
ini_set('display_errors', 0);
require_once __DIR__ . '/../../config/cors.php';
header('Content-Type: application/json; charset=UTF-8');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Enable error reporting for debugging
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Function to generate a unique filename
function generateUniqueFilename($dir, $originalName) {
    $extension = pathinfo($originalName, PATHINFO_EXTENSION);
    $baseName = pathinfo($originalName, PATHINFO_FILENAME);
    $counter = 1;
    $newName = $originalName;
    
    while (file_exists($dir . '/' . $newName)) {
        $newName = $baseName . '_' . $counter . ($extension ? '.' . $extension : '');
        $counter++;
    }
    
    return $newName;
}

try {
    // Get request body
    $input = file_get_contents('php://input');
    $data = json_decode($input, true);
    
    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new Exception('Invalid JSON input');
    }
    
    $assignmentId = $data['assignmentId'] ?? 0;
    $targetClassIds = $data['targetClassIds'] ?? [];
    
    if (!$assignmentId || !is_array($targetClassIds) || empty($targetClassIds)) {
        throw new Exception('Missing required parameters');
    }
    
    // Validate JWT token and get user info
    $token = getBearerToken();
    if (!$token) { 
        http_response_code(401); 
        echo json_encode(['status' => 'error', 'message' => 'Unauthorized']); 
        exit; 
    }
    
    $user = validateJWT($token);
    if (!$user) { 
        http_response_code(401); 
        echo json_encode(['status' => 'error', 'message' => 'Invalid token']); 
        exit; 
    }
    
    $teacherId = (int)($user->id ?? ($user->data->id ?? ($user->user->id ?? 0)));
    if ($teacherId <= 0) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Invalid user']);
        exit;
    }
    
    $db = (new Database())->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    // Begin transaction
    $db->beginTransaction();
    
    try {
        // 1. Get the source assignment
        $stmt = $db->prepare("
            SELECT a.*, c.teacher_id 
            FROM assignments a 
            JOIN classes c ON a.class_id = c.id 
            WHERE a.id = :id AND (c.teacher_id = :teacher_id OR :is_admin = 1)
        ");
        
        $isAdmin = ($user->role ?? '') === 'admin';
        $stmt->execute([
            ':id' => $assignmentId,
            ':teacher_id' => $teacherId,
            ':is_admin' => $isAdmin ? 1 : 0
        ]);
        
        $assignment = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$assignment) {
            throw new Exception('Assignment not found or access denied');
        }
        
        // 2. Verify the teacher has access to all target classes
        $placeholders = rtrim(str_repeat('?,', count($targetClassIds)), ',');
        $stmt = $db->prepare("
            SELECT id FROM classes 
            WHERE id IN ($placeholders) AND teacher_id = ?
        ");
        $params = array_merge($targetClassIds, [$teacherId]);
        $stmt->execute($params);
        $validClassIds = $stmt->fetchAll(PDO::FETCH_COLUMN);
        
        if (count($validClassIds) !== count($targetClassIds)) {
            throw new Exception('Invalid target classes or access denied');
        }
        
        // 3. Get source assignment attachments
        $stmt = $db->prepare('SELECT * FROM assignment_attachments WHERE assignment_id = ?');
        $stmt->execute([$assignmentId]);
        $attachments = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // 4. Copy assignment to each target class
        $copiedCount = 0;
        $baseUploadDir = realpath(__DIR__ . '/../../uploads/assignments');
        if ($baseUploadDir === false) {
            $baseUploadDir = __DIR__ . '/../../uploads/assignments';
        }
        
        foreach ($targetClassIds as $classId) {
            // Skip if trying to copy to the same class
            if ((int)$classId === (int)$assignment['class_id']) {
                continue;
            }
            
            // Insert the new assignment
            $stmt = $db->prepare('INSERT INTO assignments (
                class_id, title, description, due_date, created_at, updated_at, 
                max_points, rubric, solution_text, solution_file_path, 
                solution_file_name, solution_file_type, solution_file_size, 
                solution_mime_type, allow_late_submissions, 
                late_submission_penalty, submission_instructions, 
                submission_format, submission_file_types, 
                submission_limit, group_submission, 
                group_size, visibility, 
                is_published, has_peer_review, 
                peer_review_deadline, peer_review_instructions, 
                peer_review_questions, plagiarism_check_enabled, 
                plagiarism_threshold, plagiarism_exclude_quotes, 
                plagiarism_exclude_citations, plagiarism_exclude_bibliography, 
                plagiarism_exclude_small_matches, plagiarism_exclude_type, 
                plagiarism_exclude_value, created_by, updated_by
            ) VALUES (
                :class_id, :title, :description, :due_date, NOW(), NOW(), 
                :max_points, :rubric, :solution_text, :solution_file_path, 
                :solution_file_name, :solution_file_type, :solution_file_size, 
                :solution_mime_type, :allow_late_submissions, 
                :late_submission_penalty, :submission_instructions, 
                :submission_format, :submission_file_types, 
                :submission_limit, :group_submission, 
                :group_size, :visibility, 
                :is_published, :has_peer_review, 
                :peer_review_deadline, :peer_review_instructions, 
                :peer_review_questions, :plagiarism_check_enabled, 
                :plagiarism_threshold, :plagiarism_exclude_quotes, 
                :plagiarism_exclude_citations, :plagiarism_exclude_bibliography, 
                :plagiarism_exclude_small_matches, :plagiarism_exclude_type, 
                :plagiarism_exclude_value, :created_by, :updated_by
            )");
            
            $stmt->execute([
                ':class_id' => $classId,
                ':title' => $assignment['title'],
                ':description' => $assignment['description'],
                ':due_date' => $assignment['due_date'],
                ':max_points' => $assignment['max_points'],
                ':rubric' => $assignment['rubric'],
                ':solution_text' => $assignment['solution_text'],
                ':solution_file_path' => $assignment['solution_file_path'],
                ':solution_file_name' => $assignment['solution_file_name'],
                ':solution_file_type' => $assignment['solution_file_type'],
                ':solution_file_size' => $assignment['solution_file_size'],
                ':solution_mime_type' => $assignment['solution_mime_type'],
                ':allow_late_submissions' => $assignment['allow_late_submissions'],
                ':late_submission_penalty' => $assignment['late_submission_penalty'],
                ':submission_instructions' => $assignment['submission_instructions'],
                ':submission_format' => $assignment['submission_format'],
                ':submission_file_types' => $assignment['submission_file_types'],
                ':submission_limit' => $assignment['submission_limit'],
                ':group_submission' => $assignment['group_submission'],
                ':group_size' => $assignment['group_size'],
                ':visibility' => $assignment['visibility'],
                ':is_published' => $assignment['is_published'],
                ':has_peer_review' => $assignment['has_peer_review'],
                ':peer_review_deadline' => $assignment['peer_review_deadline'],
                ':peer_review_instructions' => $assignment['peer_review_instructions'],
                ':peer_review_questions' => $assignment['peer_review_questions'],
                ':plagiarism_check_enabled' => $assignment['plagiarism_check_enabled'],
                ':plagiarism_threshold' => $assignment['plagiarism_threshold'],
                ':plagiarism_exclude_quotes' => $assignment['plagiarism_exclude_quotes'],
                ':plagiarism_exclude_citations' => $assignment['plagiarism_exclude_citations'],
                ':plagiarism_exclude_bibliography' => $assignment['plagiarism_exclude_bibliography'],
                ':plagiarism_exclude_small_matches' => $assignment['plagiarism_exclude_small_matches'],
                ':plagiarism_exclude_type' => $assignment['plagiarism_exclude_type'],
                ':plagiarism_exclude_value' => $assignment['plagiarism_exclude_value'],
                ':created_by' => $teacherId,
                ':updated_by' => $teacherId
            ]);
            
            $newAssignmentId = $db->lastInsertId();
            
            // Copy attachments if any
            if (!empty($attachments)) {
                $stmt = $db->prepare('INSERT INTO assignment_attachments (
                    assignment_id, file_name, file_path, file_size, mime_type, 
                    original_name, description, created_at, updated_at
                ) VALUES (
                    :assignment_id, :file_name, :file_path, :file_size, :mime_type, 
                    :original_name, :description, NOW(), NOW()
                )');
                
                foreach ($attachments as $attachment) {
                    $sourcePath = $baseUploadDir . '/' . ltrim($attachment['file_path'], '/');
                    
                    // Generate a new filename to avoid conflicts
                    $newFilename = generateUniqueFilename(
                        dirname($sourcePath),
                        basename($sourcePath)
                    );
                    
                    $newPath = dirname($sourcePath) . '/' . $newFilename;
                    
                    // Copy the file if it exists
                    if (file_exists($sourcePath)) {
                        if (!copy($sourcePath, $newPath)) {
                            error_log("Failed to copy file from $sourcePath to $newPath");
                            continue; // Skip this attachment but continue with others
                        }
                    }
                    
                    // Insert the attachment record with the new path
                    $relativePath = substr($newPath, strlen($baseUploadDir) + 1);
                    
                    $stmt->execute([
                        ':assignment_id' => $newAssignmentId,
                        ':file_name' => $newFilename,
                        ':file_path' => $relativePath,
                        ':file_size' => $attachment['file_size'],
                        ':mime_type' => $attachment['mime_type'],
                        ':original_name' => $attachment['original_name'],
                        ':description' => $attachment['description']
                    ]);
                }
            }
            
            $copiedCount++;
        }
        
        // Commit the transaction
        $db->commit();
        
        echo json_encode([
            'status' => 'success',
            'message' => "Assignment copied to $copiedCount " . ($copiedCount === 1 ? 'section' : 'sections')
        ]);
        
    } catch (Exception $e) {
        $db->rollBack();
        http_response_code(500);
        echo json_encode([
            'status' => 'error',
            'message' => 'Failed to copy assignment: ' . $e->getMessage(),
            'trace' => $e->getTraceAsString()
        ]);
    }
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Server error: ' . $e->getMessage()
    ]);
}
