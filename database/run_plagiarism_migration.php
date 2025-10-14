<?php
// Include the database configuration
$databaseConfig = [
    'host' => 'localhost',
    'db_name' => 'kodi_code',
    'username' => 'root',
    'password' => ''
];

class Database {
    private $host;
    private $db_name;
    private $username;
    private $password;
    public $conn;

    public function __construct($config) {
        $this->host = $config['host'];
        $this->db_name = $config['db_name'];
        $this->username = $config['username'];
        $this->password = $config['password'];
    }

    public function getConnection() {
        $this->conn = null;
        try {
            $dsn = "mysql:host=" . $this->host . ";dbname=" . $this->db_name . ";charset=utf8mb4";
            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ];
            $this->conn = new PDO($dsn, $this->username, $this->password, $options);
        } catch(PDOException $exception) {
            error_log("Connection error: " . $exception->getMessage());
            throw $exception;
        }
        return $this->conn;
    }
}

try {
    // Create database connection with configuration
    $database = new Database($databaseConfig);
    $db = $database->getConnection();
    
    // Read and execute the SQL file
    $sql = file_get_contents(__DIR__ . '/migrations/create_plagiarism_checks_table.sql');
    
    // Split the SQL into individual statements
    $queries = explode(';', $sql);
    
    foreach ($queries as $query) {
        $query = trim($query);
        if (!empty($query)) {
            $stmt = $db->prepare($query);
            $stmt->execute();
        }
    }
    
    echo "Migration completed successfully. The 'plagiarism_checks' table has been created.\n";
    
} catch (PDOException $e) {
    die("Error running migration: " . $e->getMessage() . "\n");
}
?>
