<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

function error_json($code, $msg) { http_response_code($code); echo json_encode(['status'=>'error','message'=>$msg]); exit; }

try {
  // Auth required
  $headers = function_exists('getallheaders') ? getallheaders() : [];
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $userId = (int)($decoded->id ?? $decoded->data->id ?? $decoded->user->id ?? 0);
  if ($userId <= 0) error_json(401, 'Invalid token payload');

  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  if (!is_array($data)) error_json(400, 'Invalid JSON');
  $old = trim($data['old_password'] ?? '');
  $new = trim($data['new_password'] ?? '');
  $confirm = trim($data['confirm_password'] ?? '');
  if ($old === '' || $new === '' || $confirm === '') error_json(400, 'All fields are required');
  if ($new !== $confirm) error_json(400, 'Passwords do not match');
  if (strlen($new) < 6) error_json(400, 'New password must be at least 6 characters');

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Fetch current password hash
  $st = $db->prepare('SELECT password FROM users WHERE id = :id');
  $st->execute([':id' => $userId]);
  $row = $st->fetch(PDO::FETCH_ASSOC);
  if (!$row) error_json(404, 'User not found');

  if (!password_verify($old, $row['password'])) error_json(400, 'Old password is incorrect');

  $hash = password_hash($new, PASSWORD_DEFAULT);
  $up = $db->prepare('UPDATE users SET password = :pwd WHERE id = :id');
  $up->execute([':pwd' => $hash, ':id' => $userId]);

  echo json_encode(['status' => 'success', 'message' => 'Password updated successfully']);
} catch (Throwable $e) {
  error_json(500, 'Server error: ' . $e->getMessage());
}
