<?php
class Database {
    // Use environment variables (Railway compatible). Fallbacks are the previous local defaults.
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
            // Resolve credentials from env (Railway: MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, MYSQLDATABASE)
            $this->host = getenv('MYSQLHOST') ?: getenv('DB_HOST') ?: 'localhost';
            $this->port = getenv('MYSQLPORT') ?: getenv('DB_PORT') ?: '3306';
            $this->db_name = getenv('MYSQLDATABASE') ?: getenv('DB_NAME') ?: 'kodi_code';
            $this->username = getenv('MYSQLUSER') ?: getenv('DB_USER') ?: 'root';
            $this->password = getenv('MYSQLPASSWORD') ?: getenv('DB_PASS') ?: '';

            $dsn = "mysql:host={$this->host};port={$this->port};dbname={$this->db_name};charset=utf8mb4";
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