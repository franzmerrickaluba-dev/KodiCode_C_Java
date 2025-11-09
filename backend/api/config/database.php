<?php
// Prevent PHP from outputting HTML errors
ini_set('display_errors', 0);
error_reporting(E_ALL);

class Database {
    // private $host = "localhost";
    // private $db_name = "kodi_code";
    // private $username = "root";
    // private $password = "";
    private $host;
    private $db_name;
    private $username;
    private $password;
    private $port;
    public $conn;

    public function getConnection() {
        $this->conn = null;

        try {
            // Read env vars (Railway: MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, MYSQLDATABASE)
            $this->host = getenv('MYSQLHOST') ?: getenv('DB_HOST') ?: 'localhost';
            $this->port = getenv('MYSQLPORT') ?: getenv('DB_PORT') ?: '3306';
            $this->db_name = getenv('MYSQLDATABASE') ?: getenv('DB_NAME') ?: 'kodi_code';
            $this->username = getenv('MYSQLUSER') ?: getenv('DB_USER') ?: 'root';
            $this->password = getenv('MYSQLPASSWORD') ?: getenv('DB_PASS') ?: '';

            $dsn = "mysql:host={$this->host};port={$this->port};dbname={$this->db_name};charset=utf8mb4";
            $this->conn = new PDO($dsn, $this->username, $this->password);
            $this->conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            return $this->conn;
        } catch(PDOException $e) {
            // Return JSON error instead of HTML
            header('Content-Type: application/json');
            http_response_code(500);
            echo json_encode(['message' => 'Database connection failed: ' . $e->getMessage()]);
            exit();
        }
    }
}
?> 