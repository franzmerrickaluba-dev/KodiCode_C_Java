<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../config/jwt.php';

function error_json($code, $msg) { http_response_code($code); echo json_encode(['status'=>'error','message'=>$msg]); exit; }

try {
  // Auth: admin only
  $headers = function_exists('getallheaders') ? getallheaders() : [];
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $role = strtolower($decoded->role ?? ($decoded->data->role ?? ($decoded->user->role ?? '')));
  if ($role !== 'admin') error_json(403, 'Forbidden');

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Column/table detection
  $colExists = function($name) use ($db) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=:n";
    $st = $db->prepare($sql); $st->execute([':n'=>$name]);
    return ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  };
  $tblExists = function($name) use ($db) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME=:n";
    $st = $db->prepare($sql); $st->execute([':n'=>$name]);
    return ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  };

  // Ensure unified user_approvals table exists
  if (!$tblExists('user_approvals')) {
    $db->exec("CREATE TABLE IF NOT EXISTS user_approvals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
      INDEX (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  }

  // Determine available name columns to avoid SQL errors
  $hasFirst = $colExists('first_name');
  $hasLast  = $colExists('last_name');
  $hasName  = $colExists('name');
  $nameExpr = $hasName
    ? 'u.name'
    : ($hasFirst && $hasLast
        ? "CONCAT(IFNULL(u.first_name,''),' ',IFNULL(u.last_name,''))"
        : ($hasFirst
            ? 'u.first_name'
            : ($hasLast ? 'u.last_name' : "u.email")));

  // Ensure admin_applications exists
  if (!$tblExists('admin_applications')) {
    $db->exec("CREATE TABLE IF NOT EXISTS admin_applications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      reason TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
      INDEX (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  }

  // Combine pending registration approvals and admin upgrade requests
  $sql = "
    SELECT u.id, u.email, $nameExpr AS name, u.role, a.created_at AS created_at, 'registration' AS request_type
    FROM user_approvals a
    JOIN users u ON u.id = a.user_id
    WHERE a.status = 'pending'
    UNION ALL
    SELECT u.id, u.email, $nameExpr AS name, u.role, aa.created_at AS created_at, 'admin' AS request_type
    FROM admin_applications aa
    JOIN users u ON u.id = aa.user_id
    WHERE aa.status = 'pending'
    ORDER BY created_at DESC";
  $rows = $db->query($sql)->fetchAll(PDO::FETCH_ASSOC);
  echo json_encode(['status'=>'success','applications'=>$rows]);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
