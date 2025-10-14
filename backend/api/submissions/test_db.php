<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Include database configuration
require_once __DIR__ . '/../../config/database.php';

// Function to test database connection and table structure
function testDatabase() {
    try {
        // Create database connection
        $database = new Database();
        $db = $database->getConnection();
        
        echo "<h2>Database Connection Successful!</h2>";
        
        // Check if submissions table exists
        $stmt = $db->query("SHOW TABLES LIKE 'submissions'");
        if ($stmt->rowCount() > 0) {
            echo "<h3>Submissions Table Exists</h3>";
            
            // Show table structure
            $stmt = $db->query("DESCRIBE submissions");
            echo "<h4>Table Structure:</h4>";
            echo "<table border='1' cellpadding='5'>";
            echo "<tr><th>Field</th><th>Type</th><th>Null</th><th>Key</th><th>Default</th><th>Extra</th></tr>";
            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                echo "<tr>";
                echo "<td>" . htmlspecialchars($row['Field']) . "</td>";
                echo "<td>" . htmlspecialchars($row['Type']) . "</td>";
                echo "<td>" . htmlspecialchars($row['Null']) . "</td>";
                echo "<td>" . htmlspecialchars($row['Key']) . "</td>";
                echo "<td>" . htmlspecialchars($row['Default'] ?? 'NULL') . "</td>";
                echo "<td>" . htmlspecialchars($row['Extra']) . "</td>";
                echo "</tr>";
            }
            echo "</table>";
            
            // Show sample data
            $stmt = $db->query("SELECT * FROM submissions LIMIT 5");
            $count = $stmt->rowCount();
            echo "<h4>Sample Data ($count rows):</h4>";
            if ($count > 0) {
                echo "<table border='1' cellpadding='5'>";
                $first = true;
                while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                    if ($first) {
                        echo "<tr>";
                        foreach (array_keys($row) as $key) {
                            echo "<th>" . htmlspecialchars($key) . "</th>";
                        }
                        echo "</tr>";
                        $first = false;
                    }
                    echo "<tr>";
                    foreach ($row as $value) {
                        $display = is_null($value) ? 'NULL' : (strlen($value) > 100 ? substr($value, 0, 100) . '...' : $value);
                        echo "<td>" . htmlspecialchars($display) . "</td>";
                    }
                    echo "</tr>";
                }
                echo "</table>";
            } else {
                echo "<p>No data found in submissions table.</p>";
            }
        } else {
            echo "<h3 style='color: red;'>Submissions table does not exist!</h3>";
            
            // Try to create the table
            echo "<h4>Attempting to create submissions table...</h4>";
            try {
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
                    
                    FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
                    FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
                    
                    UNIQUE KEY unique_submission (assignment_id, student_id)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
                
                $db->exec($createTable);
                echo "<p style='color: green;'>Submissions table created successfully!</p>";
                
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
        echo "Host: " . $db->host . "
";
        echo "Database: " . $db->db_name . "
";
        echo "Username: " . $db->username . "
";
        echo "Password: " . ($db->password ? '***' : '[empty]') . "
";
        echo "</pre>";
    }
}

// Run the test
?>
<!DOCTYPE html>
<html>
<head>
    <title>Database Test</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        table { border-collapse: collapse; margin-bottom: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; }
        pre { background: #f5f5f5; padding: 10px; border-radius: 5px; overflow-x: auto; }
    </style>
</head>
<body>
    <h1>Database Connection Test</h1>
    <?php testDatabase(); ?>
</body>
</html>
