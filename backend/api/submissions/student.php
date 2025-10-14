<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');

// Preflight check
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Include JWT functions
include_once '../../config/jwt.php';

// Simple database connection
try {
    $host = "localhost";
    $db_name = "kodi_code";
    $username = "root";
    $password = "";
    
    $db = new PDO("mysql:host=" . $host . ";dbname=" . $db_name, $username, $password);
    $db->exec("set names utf8");
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Database connection failed', 'error' => $e->getMessage()]);
    exit();
}

// Get student ID from JWT token
$headers = getallheaders();
if (!isset($headers['Authorization'])) {
    http_response_code(401);
    echo json_encode(['message' => 'No token provided']);
    exit();
}

$token = str_replace('Bearer ', '', $headers['Authorization']);
$user = validateJWT($token);

if (!$user) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid token']);
    exit();
}

if ($user->role !== 'student') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden - not a student']);
    exit();
}

$student_id = $user->id;
$assignment_id = isset($_GET['assignmentId']) ? intval($_GET['assignmentId']) : null;

try {
    if ($assignment_id) {
        // Get specific submission
        $query = "SELECT s.*, a.title as assignment_title, a.description as assignment_description
                  FROM submissions s
                  JOIN assignments a ON s.assignment_id = a.id
                  WHERE s.student_id = :studentId AND s.assignment_id = :assignmentId";
        
        $stmt = $db->prepare($query);
        $stmt->bindParam(':studentId', $student_id);
        $stmt->bindParam(':assignmentId', $assignment_id);
        $stmt->execute();
        $submission = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($submission) {
            // Parse attachments if they exist
            if ($submission['attachments']) {
                $submission['attachments'] = json_decode($submission['attachments'], true);
            }
        }
        
        echo json_encode([
            'status' => 'success',
            'data' => $submission
        ]);
    } else {
        // Get all submissions for student
        $query = "SELECT s.*, a.title as assignment_title, a.description as assignment_description, c.class_name
                  FROM submissions s
                  JOIN assignments a ON s.assignment_id = a.id
                  JOIN classes c ON a.class_id = c.id
                  WHERE s.student_id = :studentId
                  ORDER BY s.submitted_at DESC";
        
        $stmt = $db->prepare($query);
        $stmt->bindParam(':studentId', $student_id);
        $stmt->execute();
        $submissions = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Parse attachments for each submission
        foreach ($submissions as &$submission) {
            if ($submission['attachments']) {
                $submission['attachments'] = json_decode($submission['attachments'], true);
            }
        }
        
        echo json_encode([
            'status' => 'success',
            'data' => $submissions
        ]);
    }
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Server error',
        'error' => $e->getMessage()
    ]);
}
?>
