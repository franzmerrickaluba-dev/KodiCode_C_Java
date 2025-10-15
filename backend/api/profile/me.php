<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

function error_json($code, $msg) { http_response_code($code); echo json_encode(['status'=>'error','message'=>$msg]); exit; }

try {
  // Auth
  $headers = function_exists('getallheaders') ? getallheaders() : [];
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $userId = (int)($decoded->id ?? $decoded->data->id ?? $decoded->user->id ?? 0);
  if ($userId <= 0) error_json(401, 'Invalid token payload');

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Ensure avatar_url column exists (idempotent)
  $st = $db->prepare("SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='avatar_url'");
  $st->execute();
  $hasCol = ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  if (!$hasCol) {
    $db->exec("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(255) NULL");
  }

  $q = $db->prepare("SELECT id, email, first_name AS firstName, last_name AS lastName, role, avatar_url AS avatarUrl FROM users WHERE id = :id LIMIT 1");
  $q->execute([':id' => $userId]);
  $row = $q->fetch(PDO::FETCH_ASSOC);
  if (!$row) error_json(404, 'User not found');

  echo json_encode(['status'=>'success', 'data'=>$row]);
} catch (Throwable $e) {
  error_json(500, 'Server error');
}
