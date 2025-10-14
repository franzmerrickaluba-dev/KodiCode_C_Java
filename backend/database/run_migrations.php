<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Include database configuration
require_once __DIR__ . '/../config/database.php';

// Get all migration files
$migrationsDir = __DIR__ . '/migrations';
$migrationFiles = glob("$migrationsDir/*.sql");
sort($migrationFiles);

// First, try to connect to the database
$database = new Database();
$db = null;

try {
    // Try to connect to the specific database
    $db = $database->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->query('SELECT 1');
    
} catch (PDOException $e) {
    // If database doesn't exist, try to create it
    if (str_contains($e->getMessage(), "Unknown database")) {
        try {
            // Connect without database name to create it
            $dsn = "mysql:host=localhost;port=3306;charset=utf8mb4";
            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ];
            $db = new PDO($dsn, 'root', '', $options);
            
            // Create the database
            $db->exec("CREATE DATABASE IF NOT EXISTS kodi_code CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            echo "Created database 'kodi_code'\n";
            
            // Reconnect to the new database
            $db = null;
            $db = $database->getConnection();
            
        } catch (PDOException $e) {
            die("Failed to create database: " . $e->getMessage() . "\n");
        }
    } else {
        die("Database connection failed: " . $e->getMessage() . "\n");
    }
}

// Create a migrations table if it doesn't exist

$createMigrationsTable = "
    CREATE TABLE IF NOT EXISTS migrations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        migration VARCHAR(255) NOT NULL,
        batch INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )";

$db->exec($createMigrationsTable);

// Get already run migrations
$stmt = $db->query("SELECT migration FROM migrations ORDER BY batch DESC, migration DESC");
$completedMigrations = $stmt->fetchAll(PDO::FETCH_COLUMN);

// Find and run new migrations
$batch = 1;
$migrationsRun = 0;

foreach ($migrationFiles as $migrationFile) {
    $migrationName = basename($migrationFile);
    
    // Skip if already migrated
    if (in_array($migrationName, $completedMigrations)) {
        echo "Skipping already applied migration: $migrationName\n";
        continue;
    }
    
    echo "Running migration: $migrationName\n";
    
    // Read and execute the migration
    $sql = file_get_contents($migrationFile);
    
    try {
        $db->beginTransaction();
        
        // Split the SQL file into individual queries
        $queries = array_filter(
            array_map('trim', 
                explode(';', $sql)
            ),
            function($query) {
                return !empty($query);
            }
        );
        
        foreach ($queries as $query) {
            $db->exec($query);
        }
        
        // Record the migration
        $stmt = $db->prepare("INSERT INTO migrations (migration, batch) VALUES (?, ?)");
        $stmt->execute([$migrationName, $batch]);
        
        $db->commit();
        echo "Successfully applied migration: $migrationName\n";
        $migrationsRun++;
        
    } catch (Exception $e) {
        $db->rollBack();
        echo "Error running migration $migrationName: " . $e->getMessage() . "\n";
        exit(1);
    }
    
    $batch++;
}

if ($migrationsRun === 0) {
    echo "No new migrations to run.\n";
} else {
    echo "Successfully ran $migrationsRun migration(s).\n";
}

echo "Database migration completed.\n";
