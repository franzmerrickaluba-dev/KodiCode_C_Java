<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: DELETE, OPTIONS');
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
  // Auth (admin only)
  $headers = getallheaders();
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $role = strtolower($decoded->role ?? ($decoded->data->role ?? ($decoded->user->role ?? '')));
  if ($role !== 'admin') error_json(403, 'Forbidden');

  $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
  if ($id <= 0) error_json(400, 'Missing id');

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Detect soft delete columns
  $colExists = function($name) use ($db) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=:n";
    $st = $db->prepare($sql);
    $st->execute([':n'=>$name]);
    return ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  };
  $hasIsDeleted = $colExists('is_deleted');
  $hasDeletedAt = $colExists('deleted_at');

  if ($hasIsDeleted) {
    $st = $db->prepare('UPDATE users SET is_deleted = 1 WHERE id = :id');
    $st->bindValue(':id', $id, PDO::PARAM_INT);
    $st->execute();
    echo json_encode(['status' => 'success', 'message' => 'User moved to deleted']);
  } elseif ($hasDeletedAt) {
    $st = $db->prepare('UPDATE users SET deleted_at = NOW() WHERE id = :id');
    $st->bindValue(':id', $id, PDO::PARAM_INT);
    $st->execute();
    echo json_encode(['status' => 'success', 'message' => 'User moved to deleted']);
  } else {
    // No soft-delete columns: add deleted_at and soft delete
    try {
      $db->exec("ALTER TABLE users ADD COLUMN deleted_at DATETIME NULL DEFAULT NULL");
    } catch (Throwable $e) {
      // ignore if already added by race
    }
    $st = $db->prepare('UPDATE users SET deleted_at = NOW() WHERE id = :id');
    $st->bindValue(':id', $id, PDO::PARAM_INT);
    $st->execute();
    echo json_encode(['status' => 'success', 'message' => 'User moved to deleted']);
  }
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
