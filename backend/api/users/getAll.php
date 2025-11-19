<?php
require_once __DIR__ . '/../../cors.php';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

function error_json($code, $msg) {
  http_response_code($code);
  echo json_encode(['status' => 'error', 'message' => $msg]);
  exit;
}

try {
  // Auth (robust header parsing)
  $token = getBearerToken();
  if (!$token) error_json(401, 'No token provided');
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  // normalize payload
  $payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
  $role = strtolower($payload['role'] ?? '');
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

  // Build WHERE clause for deletion filter (no approval logic; email activation controls login)
  $status = strtolower($_GET['status'] ?? 'active'); // active|deleted|all
  $where = [];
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
         " FROM users u $whereSql ORDER BY u.id DESC";
  $st = $db->query($sql);
  $rows = $st->fetchAll(PDO::FETCH_ASSOC);

  echo json_encode(['status'=>'success','users'=>$rows]);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
