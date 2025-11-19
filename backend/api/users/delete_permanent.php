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
  // Auth (admin only)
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

  $stmt = $db->prepare('DELETE FROM users WHERE id = :id');
  $stmt->bindValue(':id', $id, PDO::PARAM_INT);
  $stmt->execute();

  echo json_encode(['status' => 'success', 'message' => 'User permanently deleted']);
} catch (Throwable $e) {
  error_json(500, 'Server error: ' . $e->getMessage());
}
