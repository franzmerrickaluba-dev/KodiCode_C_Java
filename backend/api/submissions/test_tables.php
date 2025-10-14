<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Include database configuration
require_once __DIR__ . '/../../config/database.php';

// Function to display table structure
function showTableStructure($db, $tableName) {
    echo "<h3>Table: $tableName</h3>";
    
    try {
        $stmt = $db->query("SHOW CREATE TABLE `$tableName`");
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (isset($row['Create Table'])) {
            echo "<pre>" . htmlspecialchars($row['Create Table']) . "</pre>";
        } else {
            echo "<p>Table structure not found.</p>";
        }
    } catch (PDOException $e) {
        echo "<p style='color: red;'>Error: " . htmlspecialchars($e->getMessage()) . "</p>";
    }
}

// Function to check if a table exists
function tableExists($db, $tableName) {
    try {
        $result = $db->query("SHOW TABLES LIKE '$tableName'");
        return $result->rowCount() > 0;
    } catch (PDOException $e) {
        return false;
    }
}

// Main function
try {
    // Create database connection
    $database = new Database();
    $db = $database->getConnection();
    
    echo "<h2>Database Connection Successful!</h2>";
    
    // Check for required tables
    $requiredTables = ['users', 'assignments', 'submissions'];
    $tablesExist = [];
    
    echo "<h3>Checking Required Tables:</h3><ul>";
    foreach ($requiredTables as $table) {
        $exists = tableExists($db, $table);
        $tablesExist[$table] = $exists;
        echo "<li>$table: " . ($exists ? "<span style='color:green'>Exists</span>" : "<span style='color:red'>Missing</span>") . "</li>";
    }
    echo "</ul>";
    
    // Show structure of existing tables
    foreach ($requiredTables as $table) {
        if ($tablesExist[$table]) {
            showTableStructure($db, $table);
        }
    }
    
    // If submissions table doesn't exist, try to create it without foreign keys first
    if (!$tablesExist['submissions']) {
        echo "<h3>Creating Submissions Table</h3>";
        
        try {
            // First create without foreign keys
            $createTable = "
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
                INDEX (assignment_id),
                INDEX (student_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
            
            $db->exec($createTable);
            echo "<p style='color: green;'>Submissions table created successfully without foreign keys.</p>";
            
            // Now try to add foreign keys if the other tables exist
            if ($tablesExist['users'] && $tablesExist['assignments']) {
                echo "<p>Attempting to add foreign key constraints...</p>";
                try {
                    // Add foreign key for assignments
                    $db->exec("
                        ALTER TABLE submissions
                        ADD CONSTRAINT fk_submissions_assignments
                        FOREIGN KEY (assignment_id) REFERENCES assignments(id)
                        ON DELETE CASCADE
                    ");
                    
                    // Add foreign key for users
                    $db->exec("
                        ALTER TABLE submissions
                        ADD CONSTRAINT fk_submissions_users
                        FOREIGN KEY (student_id) REFERENCES users(id)
                        ON DELETE CASCADE
                    ");
                    
                    echo "<p style='color: green;'>Foreign key constraints added successfully.</p>";
                    
                } catch (PDOException $e) {
                    echo "<p style='color: orange;'>Warning: Could not add foreign key constraints: " . 
                         htmlspecialchars($e->getMessage()) . "</p>";
                    echo "<p>You can still use the submissions table, but some referential integrity won't be enforced.</p>";
                }
            } else {
                echo "<p style='color: orange;'>Warning: Could not add foreign key constraints because some referenced tables are missing.</p>";
            }
            
            // Refresh the page to show the new table
            echo "<script>setTimeout(function(){ window.location.reload(); }, 2000);</script>";
            
        } catch (PDOException $e) {
            echo "<p style='color: red;'>Error creating table: " . htmlspecialchars($e->getMessage()) . "</p>";
            echo "<pre>" . htmlspecialchars($e->getTraceAsString()) . "</pre>";
        }
    }
    
} catch (PDOException $e) {
    echo "<h2 style='color: red;'>Database Error:</h2>";
    echo "<p><strong>Error:</strong> " . htmlspecialchars($e->getMessage()) . "</p>";
    echo "<p><strong>Code:</strong> " . htmlspecialchars($e->getCode()) . "</p>";
    echo "<h3>Database Configuration:</h3>";
    echo "<pre>";
    $db = new Database();
    echo "Host: " . $db->host . "\n";
    echo "Database: " . $db->db_name . "\n";
    echo "Username: " . $db->username . "\n";
    echo "Password: " . ($db->password ? '***' : '[empty]') . "\n";
    echo "</pre>
    <h3>Available Tables:</h3>
    <ul>";
    
    try {
        $db = new Database();
        $conn = $db->getConnection();
        $tables = $conn->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
        foreach ($tables as $table) {
            echo "<li>" . htmlspecialchars($table) . "</li>";
        }
    } catch (Exception $e) {
        echo "<li>Could not list tables: " . htmlspecialchars($e->getMessage()) . "</li>";
    }
    
    echo "</ul>";
}
?>
<!DOCTYPE html>
<html>
<head>
    <title>Database Tables Check</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; }
        pre { 
            background: #f5f5f5; 
            padding: 15px; 
            border-radius: 5px; 
            overflow-x: auto; 
            border-left: 4px solid #4CAF50;
            margin: 10px 0;
        }
        h1, h2, h3 { color: #333; }
        .success { color: #4CAF50; }
        .error { color: #f44336; }
        .warning { color: #ff9800; }
        .sql { 
            background: #272822; 
            color: #f8f8f2; 
            padding: 15px; 
            border-radius: 5px; 
            overflow-x: auto;
            font-family: 'Courier New', monospace;
        }
    </style>
</head>
<body>
    <h1>Database Tables Check</h1>
    <?php 
    // The main script runs automatically
    ?>
</body>
</html>
