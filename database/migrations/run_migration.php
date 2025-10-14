<?php
// Load DB config (correct path from migrations/ to backend/config)
require_once __DIR__ . '/../../backend/config/database.php';

// Database connection
$database = new Database();
$db = $database->getConnection();
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// Helper: split SQL file into individual statements (simple, good for our migrations)
function splitSqlStatements(string $sql): array {
    // Remove BOM
    $sql = preg_replace('/^\xEF\xBB\xBF/', '', $sql);
    // Normalize line endings
    $sql = str_replace(["\r\n", "\r"], "\n", $sql);
    // Remove comments starting with -- and # (line comments)
    $lines = array_filter(array_map(function($line) {
        $trim = trim($line);
        if ($trim === '' || str_starts_with($trim, '--') || str_starts_with($trim, '#')) {
            return '';
        }
        return $line;
    }, explode("\n", $sql)));
    $sql = implode("\n", $lines);

    // Split on semicolons not inside quotes (basic parser)
    $statements = [];
    $buffer = '';
    $inSingle = false; $inDouble = false;
    $len = strlen($sql);
    for ($i = 0; $i < $len; $i++) {
        $ch = $sql[$i];
        $buffer .= $ch;
        if ($ch === "'" && !$inDouble) {
            // handle escaped quotes
            $inSingle = !$inSingle;
        } elseif ($ch === '"' && !$inSingle) {
            $inDouble = !$inDouble;
        } elseif ($ch === ';' && !$inSingle && !$inDouble) {
            $statements[] = trim($buffer);
            $buffer = '';
        }
    }
    if (trim($buffer) !== '') {
        $statements[] = trim($buffer);
    }
    // Filter empties
    return array_values(array_filter(array_map('trim', $statements)));
}

// Determine which migrations to run:
// - CLI: php run_migration.php add_plagiarism_columns.sql
// - Web: run_migration.php?file=add_plagiarism_columns.sql
// - None provided: run all .sql files in this directory (alphabetical)
$migrationArg = null;
if (php_sapi_name() === 'cli') {
    global $argv;
    $migrationArg = $argv[1] ?? null;
} else {
    $migrationArg = $_GET['file'] ?? null;
}

$migrationsDir = __DIR__;

// Build list of files to run
$filesToRun = [];
if ($migrationArg) {
    $candidate = realpath($migrationsDir . DIRECTORY_SEPARATOR . $migrationArg);
    if (!$candidate || !is_file($candidate)) {
        die("Error: Migration file not found: {$migrationArg}\n");
    }
    $filesToRun[] = $candidate;
} else {
    $all = glob($migrationsDir . DIRECTORY_SEPARATOR . '*.sql');
    sort($all, SORT_NATURAL | SORT_FLAG_CASE);
    $filesToRun = $all;
}

if (empty($filesToRun)) {
    die("No migration .sql files found in: {$migrationsDir}\n");
}

try {
    foreach ($filesToRun as $migrationFile) {
        $basename = basename($migrationFile);
        echo "\n=== Running migration: {$basename} ===\n";
        $sql = file_get_contents($migrationFile);
        if ($sql === false) {
            throw new Exception("Failed to read migration file: {$basename}");
        }
        $statements = splitSqlStatements($sql);
        foreach ($statements as $stmt) {
            if ($stmt === '' || $stmt === ';') continue;
            echo "Executing: " . substr(str_replace(["\n", "\t"], ' ', $stmt), 0, 120) . "...\n";
            $db->exec($stmt);
        }
        echo "Completed: {$basename}\n";
    }
    echo "\nAll migrations completed successfully!\n";
} catch (PDOException $e) {
    die("Database Error: " . $e->getMessage() . "\n");
} catch (Exception $e) {
    die("Error: " . $e->getMessage() . "\n");
}
?>
