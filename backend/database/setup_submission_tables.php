<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Include database configuration
require_once __DIR__ . '/../config/database.php';

echo "Starting database setup...\n";

try {
    // First, connect without database to create it if needed
    $dsn = "mysql:host=localhost;port=3306;charset=utf8mb4";
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];
    
    // Connect to MySQL (without database)
    $pdo = new PDO($dsn, 'root', '', $options);
    
    // Create database if not exists
    $pdo->exec("CREATE DATABASE IF NOT EXISTS kodi_code CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    echo "Database 'kodi_code' is ready\n";
    
    // Now connect to the specific database
    $pdo->exec("USE kodi_code");
    
    // Drop existing tables if they exist to avoid conflicts
    $pdo->exec("DROP TABLE IF EXISTS submission_files");
    $pdo->exec("DROP TABLE IF EXISTS submissions");
    
    // Create submissions table with all required columns
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS submissions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            assignment_id INT NOT NULL,
            student_id INT NOT NULL,
            answer TEXT,
            attachment_path TEXT NULL,
            grade DECIMAL(5,2) NULL,
            feedback TEXT,
            submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
            FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");
    echo "Table 'submissions' created successfully\n";
    
    // Create submission_files table
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS submission_files (
            id INT AUTO_INCREMENT PRIMARY KEY,
            submission_id INT NOT NULL,
            file_name VARCHAR(255) NOT NULL,
            file_path TEXT NOT NULL,
            file_size INT NOT NULL,
            file_type VARCHAR(100) NOT NULL,
            uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");
    echo "Table 'submission_files' created successfully\n";
    
    // Add sample data for testing if needed
    try {
        // Check if we have at least one assignment and user
        $stmt = $pdo->query("SELECT id FROM assignments LIMIT 1");
        $assignmentId = $stmt->fetchColumn();
        
        $stmt = $pdo->query("SELECT id FROM users WHERE role = 'student' LIMIT 1");
        $studentId = $stmt->fetchColumn();
        
        if ($assignmentId && $studentId) {
            $pdo->exec("
                INSERT INTO submissions (assignment_id, student_id, answer, grade, feedback, submitted_at)
                VALUES ($assignmentId, $studentId, 'Sample submission answer', 85.5, 'Good work! Keep it up!', NOW())
            ");
            echo "Added sample submission data\n";
        }
    } catch (Exception $e) {
        echo "Note: Could not add sample data - " . $e->getMessage() . "\n";
    }
    
    echo "\nDatabase setup completed successfully!\n";
    
} catch (PDOException $e) {
    die("Database setup failed: " . $e->getMessage() . "\n");
}
?>
