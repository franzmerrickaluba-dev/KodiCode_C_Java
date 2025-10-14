<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/jwt.php';

function error_json($code, $msg) {
  http_response_code($code);
  echo json_encode(['status' => 'error', 'message' => $msg]);
  exit;
}

try {
  // Auth
  $headers = getallheaders();
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $role = strtolower($decoded->role ?? ($decoded->data->role ?? ($decoded->user->role ?? '')));
  if ($role && $role !== 'admin') {
    // allow non-admin for now? Strictly enforce admin
    error_json(403, 'Forbidden');
  }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Detect columns
  $colExists = function($name) use ($db) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=:n";
    $st = $db->prepare($sql);
    $st->execute([':n'=>$name]);
    return ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  };
  $hasFirst = $colExists('first_name');
  $hasLast = $colExists('last_name');
  $hasName = $colExists('name');
  $hasIsDeleted = $colExists('is_deleted');
  $hasDeletedAt = $colExists('deleted_at');

  $nameExpr = $hasName ? 'u.name' : ($hasFirst && $hasLast ? "CONCAT(IFNULL(u.first_name,''),' ',IFNULL(u.last_name,''))" : ($hasFirst ? 'u.first_name' : ($hasLast ? 'u.last_name' : "''")));

  // Ensure approvals table exists so filters are consistent
  try {
    $db->exec("CREATE TABLE IF NOT EXISTS user_approvals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
      INDEX (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  } catch (Throwable $e) { /* ignore */ }

  // Build WHERE clause for deletion filter
  $status = strtolower($_GET['status'] ?? 'active'); // active|deleted|all
  $where = [];
  $joinApproval = '';
  $approvalFilter = '';
  // If approvals table exists, exclude pending from ACTIVE list
  $hasApprovalsTbl = false;
  try {
    $check = $db->query("SELECT COUNT(*) c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'user_approvals'");
    $hasApprovalsTbl = ((int)$check->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  } catch (Throwable $e) { $hasApprovalsTbl = false; }
  // One-time bootstrap: if approvals table exists but empty, seed approved rows for all users
  if ($hasApprovalsTbl) {
    try {
      $cnt = $db->query("SELECT COUNT(*) c FROM user_approvals");
      $total = (int)$cnt->fetch(PDO::FETCH_ASSOC)['c'];
      if ($total === 0) {
        $db->exec("INSERT INTO user_approvals (user_id, status)
                   SELECT u.id, 'approved' FROM users u
                   ON DUPLICATE KEY UPDATE status = VALUES(status)");
      }
    } catch (Throwable $e) { /* ignore */ }
  }
  if ($hasApprovalsTbl && $status === 'active') {
    $joinApproval = ' LEFT JOIN user_approvals a ON a.user_id = u.id ';
    // Only approved users are active
    $approvalFilter = "(a.status = 'approved')";
    $where[] = $approvalFilter;
  }
  if ($status !== 'all') {
    if ($hasIsDeleted) {
      $where[] = $status === 'deleted' ? 'u.is_deleted = 1' : 'u.is_deleted = 0';
    } elseif ($hasDeletedAt) {
      $where[] = $status === 'deleted' ? 'u.deleted_at IS NOT NULL' : 'u.deleted_at IS NULL';
    } else {
      // No soft-delete columns exist: treat 'deleted' as empty set, 'active' as all users
      if ($status === 'deleted') {
        echo json_encode(['status'=>'success','users'=>[]]);
        exit;
      }
      // status=active with no columns -> no filter (all users considered active)
    }
  }
  $whereSql = count($where) ? ('WHERE ' . implode(' AND ', $where)) : '';

  $sql = "SELECT u.id, $nameExpr AS name, u.email, u.role" .
         ($hasIsDeleted ? ", u.is_deleted" : "") .
         ($hasDeletedAt ? ", u.deleted_at" : "") .
         " FROM users u" . $joinApproval . " $whereSql ORDER BY u.id DESC";
  $st = $db->query($sql);
  $rows = $st->fetchAll(PDO::FETCH_ASSOC);

  echo json_encode(['status'=>'success','users'=>$rows]);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
