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

  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  if (!is_array($data)) error_json(400, 'Invalid JSON');

  $name = trim($data['name'] ?? '');
  $email = trim($data['email'] ?? '');
  $newRole = isset($data['role']) ? trim($data['role']) : '';
  if ($name === '' && $email === '' && $newRole === '') error_json(400, 'No fields to update');

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Determine columns
  $colExists = function($name) use ($db) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=:n";
    $st = $db->prepare($sql);
    $st->execute([':n'=>$name]);
    return ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  };
  $hasFirst = $colExists('first_name');
  $hasLast = $colExists('last_name');
  $hasName = $colExists('name');

  // Build update
  $sets = [];
  if ($email !== '') $sets[] = 'email = :email';
  if ($newRole !== '') $sets[] = 'role = :role';
  if ($hasName) {
    if ($name !== '') $sets[] = 'name = :name';
  } elseif ($hasFirst || $hasLast) {
    if ($name !== '') {
      // naive split
      $parts = preg_split('/\s+/', $name, 2);
      $first = $parts[0] ?? '';
      $last = $parts[1] ?? '';
      if ($hasFirst) $sets[] = 'first_name = :first_name';
      if ($hasLast) $sets[] = 'last_name = :last_name';
    }
  }

  $sql = 'UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = :id';
  $st = $db->prepare($sql);
  if ($email !== '') $st->bindValue(':email', $email);
  if ($newRole !== '') $st->bindValue(':role', $newRole);
  $st->bindValue(':id', $id, PDO::PARAM_INT);
  if ($hasName && $name !== '') $st->bindValue(':name', $name);
  if ((!$hasName) && ($hasFirst || $hasLast) && $name !== '') {
    $parts = preg_split('/\s+/', $name, 2);
    $first = $parts[0] ?? '';
    $last = $parts[1] ?? '';
    if ($hasFirst) $st->bindValue(':first_name', $first);
    if ($hasLast) $st->bindValue(':last_name', $last);
  }
  $st->execute();

  echo json_encode(['status' => 'success', 'message' => 'User updated']);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
