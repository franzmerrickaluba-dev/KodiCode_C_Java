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

// Get teacher ID from JWT token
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

if ($user->role !== 'teacher' && $user->role !== 'student' && $user->role !== 'admin') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden - not a teacher, student, or admin']);
    exit();
}

$user_id = $user->id;

// Get class ID from query parameter
$classId = isset($_GET['classId']) ? (int)$_GET['classId'] : 0;

if (!$classId) {
    http_response_code(400);
    echo json_encode(['message' => 'Class ID is required']);
    exit();
}

try {
    // Verify access based on user role
    if ($user->role === 'teacher') {
        // Teachers can only see classes they own
        $verifyQuery = "SELECT id FROM classes WHERE id = :classId AND teacher_id = :userId";
        $verifyStmt = $db->prepare($verifyQuery);
        $verifyStmt->bindParam(':classId', $classId);
        $verifyStmt->bindParam(':userId', $user_id);
        $verifyStmt->execute();
        
        if ($verifyStmt->rowCount() === 0) {
            http_response_code(403);
            echo json_encode(['message' => 'Access denied - not your class']);
            exit();
        }
    } else if ($user->role === 'student') {
        // Students can only see classes they're enrolled in
        $verifyQuery = "SELECT ce.id FROM class_enrollments ce WHERE ce.class_id = :classId AND ce.student_id = :userId AND ce.status = 'active'";
        $verifyStmt = $db->prepare($verifyQuery);
        $verifyStmt->bindParam(':classId', $classId);
        $verifyStmt->bindParam(':userId', $user_id);
        $verifyStmt->execute();
        
        if ($verifyStmt->rowCount() === 0) {
            http_response_code(403);
            echo json_encode(['message' => 'Access denied - not enrolled in this class']);
            exit();
        }
    } else if ($user->role === 'admin') {
        // Admins bypass ownership/enrollment checks
        // No verification needed
    }
    
    // Get class details including teacher info
    $classQuery = "SELECT c.id, c.subject, c.section, c.schedule, c.edp_code, 
                          c.class_name, c.class_code, c.description,
                          CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
                          u.email as teacher_email
                   FROM classes c
                   LEFT JOIN users u ON c.teacher_id = u.id
                   WHERE c.id = :classId";
    
    $classStmt = $db->prepare($classQuery);
    $classStmt->bindParam(':classId', $classId);
    $classStmt->execute();
    $classInfo = $classStmt->fetch(PDO::FETCH_ASSOC);
    
    // Get enrolled students
    $studentsQuery = "SELECT u.id, u.first_name, u.last_name, u.email, 
                             ce.status
                      FROM class_enrollments ce
                      JOIN users u ON ce.student_id = u.id
                      WHERE ce.class_id = :classId AND ce.status = 'active'
                      ORDER BY u.last_name, u.first_name";
    
    $studentsStmt = $db->prepare($studentsQuery);
    $studentsStmt->bindParam(':classId', $classId);
    $studentsStmt->execute();
    $students = $studentsStmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Format the response
    $response = [
        'status' => 'success',
        'data' => [
            'class' => $classInfo,
            'teacher' => [
                'name' => $classInfo['teacher_name'],
                'email' => $classInfo['teacher_email'],
                'role' => 'Teacher'
            ],
            'students' => array_map(function($student) {
                return [
                    'id' => $student['id'],
                    'name' => $student['first_name'] . ' ' . $student['last_name'],
                    'firstName' => $student['first_name'],
                    'lastName' => $student['last_name'],
                    'email' => $student['email'],
                    'status' => $student['status'],
                    'role' => 'Student'
                ];
            }, $students),
            'totalStudents' => count($students)
        ]
    ];
    
    echo json_encode($response);
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Server error',
        'error' => $e->getMessage()
    ]);
}
?>
