<?php
require_once __DIR__ . '/../../cors.php';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

header('Content-Type: application/json');

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

function error_json($code, $msg) {
  http_response_code($code);
  echo json_encode(['status' => 'error', 'message' => $msg]);
  exit;
}

try {
  // Auth (admin only) with robust header parsing
  $token = getBearerToken();
  if (!$token) error_json(401, 'No token provided');
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
  $role = strtolower($payload['role'] ?? '');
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
