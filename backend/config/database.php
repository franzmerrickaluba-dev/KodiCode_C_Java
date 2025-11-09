<?php
class Database {
    private $host = null;
    private $port = null;
    private $db_name = null;
    private $username = null;
    private $password = null;
    public $conn;

    public function getConnection() {
        $this->conn = null;
        try {
            // Resolve configuration from environment with sane defaults for local dev
            $this->host = getenv('MYSQLHOST') ?: 'localhost';
            $this->port = getenv('MYSQLPORT') ?: '3306';
            $this->db_name = getenv('MYSQLDATABASE') ?: 'kodi_code';
            $this->username = getenv('MYSQLUSER') ?: 'root';
            $this->password = getenv('MYSQLPASSWORD') ?: '';

            $dsn = "mysql:host=" . $this->host . ";port=" . $this->port . ";dbname=" . $this->db_name . ";charset=utf8mb4";
            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ];
            $this->conn = new PDO($dsn, $this->username, $this->password, $options);
        } catch(PDOException $exception) {
            error_log("Connection error: " . $exception->getMessage());
            throw $exception; // Re-throw to allow better error handling
        }
        return $this->conn;
    }
}
?>