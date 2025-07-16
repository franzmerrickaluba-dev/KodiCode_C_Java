<?php
// Add this at the very top, before any output
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Include your JWT helper functions
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../config/jwt.php'; // Path to your jwt.php file

$database = new Database();
$pdo = $database->getConnection();

// Get POST data
$data = json_decode(file_get_contents('php://input'), true);
$classCode = $data['classCode'] ?? '';

// --- MODIFIED SECTION ---
// Get user data from JWT token
$currentUser = getCurrentUser(); // This now calls your function from jwt.php

if (!$currentUser || !isset($currentUser->id)) { // Assuming 'id' is the user ID in your JWT payload 'data'
    http_response_code(401); // Unauthorized if user not authenticated or ID missing
    echo json_encode(['message' => 'Unauthorized: User not logged in or token invalid.']);
    exit;
}

$userId = (int) $currentUser->id; // Cast to integer to ensure correct type for database operations
// --- END MODIFIED SECTION ---

if (!$classCode) { // userId check moved into the above block
    http_response_code(400);
    echo json_encode(['message' => 'Missing class code.']);
    exit;
}

// Find class by code
$stmt = $pdo->prepare("SELECT id FROM classes WHERE class_code = ?");
$stmt->execute([$classCode]);
$class = $stmt->fetch(PDO::FETCH_ASSOC); // Fetch as associative array for easier access

if (!$class) {
    http_response_code(404);
    echo json_encode(['message' => 'Class not found.']);
    exit;
}

// Check if already enrolled
$stmt = $pdo->prepare("SELECT * FROM class_enrollments WHERE class_id = ? AND student_id = ?");
$stmt->execute([$class['id'], $userId]);
if ($stmt->fetch()) {
    http_response_code(400);
    echo json_encode(['message' => 'Already enrolled.']);
    exit;
}

// Enroll student
$stmt = $pdo->prepare("INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)");
$stmt->execute([$class['id'], $userId]);

http_response_code(200); // Explicitly set 200 OK status for success
echo json_encode(['message' => 'Joined class successfully!']);
?>