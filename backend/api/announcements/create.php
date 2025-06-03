<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");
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

// Get posted data
$data = json_decode(file_get_contents("php://input"));

// Validate required fields
if (!isset($data->class_id) || !isset($data->title) || !isset($data->content)) {
    http_response_code(400);
    echo json_encode([
        "status" => "error",
        "message" => "Missing required fields"
    ]);
    exit();
}

try {
    // Verify that the teacher owns the class
    $verifyQuery = "SELECT id FROM classes WHERE id = :class_id AND teacher_id = :teacher_id";
    $verifyStmt = $conn->prepare($verifyQuery);
    $verifyStmt->bindParam(":class_id", $data->class_id);
    $verifyStmt->bindParam(":teacher_id", $user["id"]);
    $verifyStmt->execute();

    if ($verifyStmt->rowCount() === 0) {
        http_response_code(403);
        echo json_encode([
            "status" => "error",
            "message" => "You don't have permission to create announcements for this class"
        ]);
        exit();
    }

    // Create the announcement
    $query = "INSERT INTO announcements (class_id, title, content, created_at) 
              VALUES (:class_id, :title, :content, NOW())";
    
    $stmt = $conn->prepare($query);
    $stmt->bindParam(":class_id", $data->class_id);
    $stmt->bindParam(":title", $data->title);
    $stmt->bindParam(":content", $data->content);
    
    if ($stmt->execute()) {
        echo json_encode([
            "status" => "success",
            "message" => "Announcement created successfully"
        ]);
    } else {
        throw new PDOException("Failed to create announcement");
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "status" => "error",
        "message" => "Database error: " . $e->getMessage()
    ]);
}
?> 