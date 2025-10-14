<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Enable CORS
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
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

try {
    $assignmentId = $_GET['assignment_id'] ?? null;
    $limit = $_GET['limit'] ?? 50;
    $offset = $_GET['offset'] ?? 0;
    $minSimilarity = $_GET['min_similarity'] ?? 0.7;

    if (!$assignmentId) {
        throw new Exception('Assignment ID is required');
    }

    $db = getDBConnection();
    
    // Get total count
    $stmt = $db->prepare("
        SELECT COUNT(*) as total 
        FROM plagiarism_checks pc
        JOIN submissions s1 ON pc.submission1_id = s1.id
        WHERE s1.assignment_id = ? AND pc.similarity_score >= ?
    ");
    $stmt->execute([$assignmentId, $minSimilarity]);
    $total = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    // Get results with pagination
    $query = "
        SELECT 
            pc.*,
            s1.student_id as student1_id,
            u1.name as student1_name,
            s2.student_id as student2_id,
            u2.name as student2_name,
            s1.submitted_at as submitted1_at,
            s2.submitted_at as submitted2_at
        FROM plagiarism_checks pc
        JOIN submissions s1 ON pc.submission1_id = s1.id
        JOIN submissions s2 ON pc.submission2_id = s2.id
        JOIN users u1 ON s1.student_id = u1.id
        JOIN users u2 ON s2.student_id = u2.id
        WHERE s1.assignment_id = ? AND pc.similarity_score >= ?
        ORDER BY pc.similarity_score DESC
        LIMIT ? OFFSET ?
    ";
    
    $stmt = $db->prepare($query);
    $stmt->execute([$assignmentId, $minSimilarity, $limit, $offset]);
    $results = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Format the results
    $formattedResults = array_map(function($row) {
        return [
            'id' => $row['id'],
            'similarity' => (float)$row['similarity_score'],
            'similarity_percent' => round($row['similarity_score'] * 100, 2),
            'is_plagiarism' => (bool)$row['is_plagiarism'],
            'checked_at' => $row['checked_at'],
            'submission1' => [
                'id' => $row['submission1_id'],
                'student_id' => $row['student1_id'],
                'student_name' => $row['student1_name'],
                'submitted_at' => $row['submitted1_at']
            ],
            'submission2' => [
                'id' => $row['submission2_id'],
                'student_id' => $row['student2_id'],
                'student_name' => $row['student2_name'],
                'submitted_at' => $row['submitted2_at']
            ],
            'details' => $row['details'] ? json_decode($row['details'], true) : null
        ];
    }, $results);

    echo json_encode([
        'success' => true,
        'total' => (int)$total,
        'count' => count($formattedResults),
        'offset' => (int)$offset,
        'limit' => (int)$limit,
        'results' => $formattedResults
    ]);

} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>
