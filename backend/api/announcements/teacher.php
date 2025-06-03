<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

require_once "../../config/database.php";
require_once "../../config/jwt.php";

// Check if user is authenticated
$user = authenticate();
if (!$user || $user["role"] !== "teacher") {
    http_response_code(401);
    echo json_encode(["message" => "Unauthorized"]);
    exit();
}

try {
    // Get all announcements for classes taught by the teacher
    $query = "SELECT a.*, c.class_name 
              FROM announcements a 
              JOIN classes c ON a.class_id = c.id 
              WHERE c.teacher_id = :teacher_id 
              ORDER BY a.created_at DESC";
    
    $stmt = $conn->prepare($query);
    $stmt->bindParam(":teacher_id", $user["id"]);
    $stmt->execute();
    
    $announcements = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    echo json_encode([
        "status" => "success",
        "announcements" => $announcements
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "status" => "error",
        "message" => "Database error: " . $e->getMessage()
    ]);
}
?> 