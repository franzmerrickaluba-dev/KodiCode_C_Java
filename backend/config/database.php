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
            // 1) DATABASE_URL (e.g., mysql://user:pass@host:port/dbname)
            $databaseUrl = getenv('DATABASE_URL') ?: getenv('MYSQL_URL');
            if ($databaseUrl) {
                $parts = parse_url($databaseUrl);
                if ($parts && isset($parts['scheme']) && stripos($parts['scheme'], 'mysql') === 0) {
                    $this->host = $parts['host'] ?? null;
                    $this->port = $parts['port'] ?? '3306';
                    $this->db_name = ltrim($parts['path'] ?? '', '/');
                    $this->username = $parts['user'] ?? null;
                    $this->password = $parts['pass'] ?? '';
                }
            }

            // 2) Specific envs (Railway MySQL addon)
            if (!$this->host) { $this->host = getenv('MYSQLHOST') ?: getenv('DB_HOST') ?: 'localhost'; }
            if (!$this->port) { $this->port = getenv('MYSQLPORT') ?: getenv('DB_PORT') ?: '3306'; }
            if (!$this->db_name) { $this->db_name = getenv('MYSQLDATABASE') ?: getenv('DB_NAME') ?: 'kodi_code'; }
            if (!$this->username) { $this->username = getenv('MYSQLUSER') ?: getenv('DB_USER') ?: 'root'; }
            if (!$this->password && getenv('MYSQLPASSWORD') !== false) { $this->password = getenv('MYSQLPASSWORD'); }
            if ($this->password === null) { $this->password = getenv('DB_PASS') ?: ''; }

            // Force TCP to avoid unix socket resolution on some hosts
            if ($this->host === 'localhost') { $this->host = '127.0.0.1'; }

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