<?php
// Enable error reporting for debugging
error_reporting(E_ALL);
ini_set('display_errors', 1);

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

try {
    // Simple database connection
    $host = "localhost";
    $db_name = "kodi_code";
    $username = "root";
    $password = "";
    
    $db = new PDO("mysql:host=" . $host . ";dbname=" . $db_name, $username, $password);
    $db->exec("set names utf8");
    
    // Create submissions table if it doesn't exist
    $createTableSQL = "
    CREATE TABLE IF NOT EXISTS submissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        assignment_id INT NOT NULL,
        student_id INT NOT NULL,
        answer TEXT NOT NULL,
        attachments JSON NULL,
        grade INT NULL DEFAULT NULL,
        feedback TEXT NULL,
        status ENUM('submitted', 'graded') DEFAULT 'submitted',
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        graded_at TIMESTAMP NULL DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        
        UNIQUE KEY unique_submission (assignment_id, student_id)
    )";
    
    $result = $db->exec($createTableSQL);
    
    // Check if table was created successfully
    $tableCheck = $db->query("SHOW TABLES LIKE 'submissions'");
    $tableExists = $tableCheck->rowCount() > 0;
    
    if ($tableExists) {
        // Get table structure
        $structure = $db->query("DESCRIBE submissions")->fetchAll(PDO::FETCH_ASSOC);
        
        echo json_encode([
            'status' => 'success',
            'message' => 'Submissions table created/verified successfully',
            'table_structure' => $structure
        ]);
    } else {
        echo json_encode([
            'status' => 'error',
            'message' => 'Failed to create submissions table'
        ]);
    }
    
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database error',
        'error' => $e->getMessage()
    ]);
}
?>
