<?php
// filepath: c:\Users\Franz Aluba\OneDrive\Desktop\KodiCode_C_Java\backend\api\announcements\announcement.php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/../../config/database.php'; 
require_once __DIR__ . '/../config/jwt.php';       

// Initialize database connection
$database = new Database();
$pdo = $database->getConnection();

// Get user data (student ID) from JWT token
$currentUser = getCurrentUser(); // This function comes from jwt.php

if (!$currentUser || !isset($currentUser->id)) { // Check if user is authenticated and ID exists in JWT data
    http_response_code(401); // Unauthorized
    echo json_encode(['message' => 'Unauthorized: User not logged in or token invalid.']);
    exit;
}

$userId = (int) $currentUser->id; // Cast to integer for database operations

// Get all class IDs the student is enrolled in
$stmt = $pdo->prepare("SELECT class_id FROM class_enrollments WHERE student_id = ?");
$stmt->execute([$userId]);
$classIds = $stmt->fetchAll(PDO::FETCH_COLUMN); // Fetches a simple array of IDs

// If the student is not enrolled in any classes, return an empty array of announcements
if (empty($classIds)) {
    http_response_code(200); // OK, but no data
    echo json_encode([]);
    exit;
}

$inPlaceholders = implode(',', array_fill(0, count($classIds), '?'));

$query = "SELECT a.*, c.class_name, CONCAT(u.first_name, ' ', u.last_name) as teacher_name
          FROM announcements a
          JOIN classes c ON a.class_id = c.id
          LEFT JOIN users u ON c.teacher_id = u.id AND u.role = 'teacher'
          WHERE a.class_id IN ($inPlaceholders)
          ORDER BY a.created_at DESC";

try {
    $stmt = $pdo->prepare($query);
    $stmt->execute($classIds); // Pass the array of class IDs directly to execute
    $announcements = $stmt->fetchAll(PDO::FETCH_ASSOC);

    http_response_code(200); // OK
    echo json_encode($announcements);
} catch (PDOException $e) {
    // Log the error for debugging
    error_log("Database error fetching announcements: " . $e->getMessage());
    http_response_code(500); // Internal Server Error
    // Show the real error message for debugging:
    echo json_encode(['message' => $e->getMessage()]);
}
?>