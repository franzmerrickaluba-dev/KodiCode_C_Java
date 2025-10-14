<?php
require_once __DIR__ . '/../../../backend/config/database.php';

header('Content-Type: application/json');

function checkSubmissionsTable($db) {
    $result = [
        'table_exists' => false,
        'columns' => [],
        'missing_columns' => [],
        'resubmission_count_exists' => false
    ];

    try {
        // Check if table exists
        $stmt = $db->query("SHOW TABLES LIKE 'submissions'");
        $result['table_exists'] = $stmt->rowCount() > 0;

        if ($result['table_exists']) {
            // Get table structure
            $stmt = $db->query("DESCRIBE submissions");
            $columns = $stmt->fetchAll(PDO::FETCH_COLUMN);
            $result['columns'] = $columns;
            
            // Check for required columns
            $required_columns = ['id', 'assignment_id', 'student_id', 'answer', 'submitted_at', 'status', 'grade', 'feedback', 'resubmission_count'];
            
            foreach ($required_columns as $col) {
                if (!in_array($col, $columns)) {
                    $result['missing_columns'][] = $col;
                }
            }
            
            $result['resubmission_count_exists'] = in_array('resubmission_count', $columns);
        }
    } catch (PDOException $e) {
        $result['error'] = $e->getMessage();
    }
    
    return $result;
}

// Main execution
try {
    $database = new Database();
    $db = $database->getConnection();
    
    $result = [
        'database_connection' => 'success',
        'submissions_table' => checkSubmissionsTable($db)
    ];
    
    echo json_encode($result, JSON_PRETTY_PRINT);
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'error' => 'Database connection failed',
        'message' => $e->getMessage()
    ], JSON_PRETTY_PRINT);
}
