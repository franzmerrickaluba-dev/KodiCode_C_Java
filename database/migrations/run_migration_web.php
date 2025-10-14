<?php
header('Content-Type: application/json');

// Enable error reporting for debugging
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Load environment variables
require_once __DIR__ . '/../../config/database.php';

$response = [
    'status' => 'error',
    'message' => '',
    'output' => ''
];

try {
    // Database connection
    $database = new Database();
    $db = $database->getConnection();
    
    // Migration file to run
    $migrationFile = __DIR__ . '/add_is_archived_to_classes.sql';
    
    // Check if file exists
    if (!file_exists($migrationFile)) {
        throw new Exception("Migration file not found: $migrationFile");
    }
    
    // Read the SQL file
    $sql = file_get_contents($migrationFile);
    
    if ($sql === false) {
        throw new Exception("Failed to read migration file: $migrationFile");
    }
    
    // Start output buffering
    ob_start();
    
    // Split into individual queries
    $queries = explode(';', $sql);
    $successCount = 0;
    
    // Execute each query
    foreach ($queries as $query) {
        $query = trim($query);
        if (!empty($query)) {
            echo "Executing: $query\n";
            try {
                $db->exec($query);
                echo "✓ Success\n";
                $successCount++;
            } catch (PDOException $e) {
                echo "✗ Error: " . $e->getMessage() . "\n";
                throw $e;
            }
        }
    }
    
    // Get the output
    $output = ob_get_clean();
    
    $response = [
        'status' => 'success',
        'message' => "Migration completed successfully! $successCount queries executed.",
        'output' => $output
    ];
    
} catch (PDOException $e) {
    $output = ob_get_clean();
    $response = [
        'status' => 'error',
        'message' => 'Database Error: ' . $e->getMessage(),
        'output' => $output
    ];
} catch (Exception $e) {
    $output = ob_get_clean();
    $response = [
        'status' => 'error',
        'message' => 'Error: ' . $e->getMessage(),
        'output' => $output
    ];
}

echo json_encode($response, JSON_PRETTY_PRINT);
