<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';
require_once __DIR__ . '/../../PlagiarismDetector.php';

// Enable CORS
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Verify JWT token
$userData = validateJWT();
if (!$userData) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized']);
    exit();
}

// Only teachers can check for plagiarism
if ($userData->role !== 'teacher') {
    http_response_code(403);
    echo json_encode(['error' => 'Only teachers can check for plagiarism']);
    exit();
}

try {
    $data = json_decode(file_get_contents('php://input'), true);
    $assignmentId = $data['assignment_id'] ?? null;
    $submissionId = $data['submission_id'] ?? null; // Optional: specific submission to check
    $nGramSize = $data['n_gram_size'] ?? 4;
    $threshold = $data['similarity_threshold'] ?? 0.7;

    if (!$assignmentId) {
        throw new Exception('Assignment ID is required');
    }

    // Configure the detector
    PlagiarismDetector::config([
        'n_gram_size' => $nGramSize,
        'similarity_threshold' => $threshold,
        'min_tokens' => 10
    ]);

    $db = getDBConnection();
    
    // Get all submissions for this assignment
    $query = "SELECT s.*, u.name as student_name 
              FROM submissions s 
              JOIN users u ON s.student_id = u.id 
              WHERE s.assignment_id = ?";
    $params = [$assignmentId];
    
    if ($submissionId) {
        $query .= " AND s.id = ?";
        $params[] = $submissionId;
    }
    
    $stmt = $db->prepare($query);
    $stmt->execute($params);
    $submissions = $stmt->fetchAll(PDO::FETCH_ASSOC);

    if (count($submissions) < 2) {
        throw new Exception('Need at least 2 submissions to check for plagiarism');
    }

    $results = [];
    $checkedPairs = [];

    // Compare each pair of submissions
    foreach ($submissions as $i => $sub1) {
        for ($j = $i + 1; $j < count($submissions); $j++) {
            $sub2 = $submissions[$j];
            
            // Skip if we've already checked this pair
            $pairKey = $sub1['id'] . '_' . $sub2['id'];
            if (in_array($pairKey, $checkedPairs)) continue;
            
            $checkedPairs[] = $pairKey;
            
            // Compare the two submissions
            $result = PlagiarismDetector::compareCode(
                $sub1['answer_text'],
                $sub2['answer_text']
            );

            // Store the result
            $comparison = [
                'submission1' => [
                    'id' => $sub1['id'],
                    'student_id' => $sub1['student_id'],
                    'student_name' => $sub1['student_name'],
                    'submitted_at' => $sub1['submitted_at']
                ],
                'submission2' => [
                    'id' => $sub2['id'],
                    'student_id' => $sub2['student_id'],
                    'student_name' => $sub2['student_name'],
                    'submitted_at' => $sub2['submitted_at']
                ],
                'similarity' => $result['similarity'],
                'similarity_percent' => $result['similarity_percent'],
                'similarity_level' => $result['similarity_level'],
                'is_plagiarism' => $result['is_plagiarism']
            ];

            // Save to database if similarity is above threshold
            if ($result['is_plagiarism']) {
                $stmt = $db->prepare("
                    INSERT INTO plagiarism_checks 
                    (submission1_id, submission2_id, similarity_score, is_plagiarism, details)
                    VALUES (?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE 
                    similarity_score = VALUES(similarity_score),
                    is_plagiarism = VALUES(is_plagiarism),
                    details = VALUES(details)
                ");
                
                $stmt->execute([
                    $sub1['id'],
                    $sub2['id'],
                    $result['similarity'],
                    $result['is_plagiarism'] ? 1 : 0,
                    json_encode($result)
                ]);
            }

            $results[] = $comparison;
        }
    }

    // Sort results by similarity (highest first)
    usort($results, function($a, $b) {
        return $b['similarity'] <=> $a['similarity'];
    });

    echo json_encode([
        'success' => true,
        'total_checks' => count($results),
        'potential_plagiarism' => count(array_filter($results, fn($r) => $r['is_plagiarism'])),
        'threshold' => $threshold,
        'results' => $results
    ]);

} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>
