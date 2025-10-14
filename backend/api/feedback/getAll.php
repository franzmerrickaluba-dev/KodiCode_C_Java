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
  // Auth (admin preferred; allow teacher for now)
  $headers = getallheaders();
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $role = strtolower($decoded->role ?? ($decoded->data->role ?? ($decoded->user->role ?? '')));
  if (!in_array($role, ['admin','teacher'])) {
    error_json(403, 'Forbidden');
  }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // If table doesn't exist, return empty list gracefully
  $tableCheck = $db->query("SELECT COUNT(*) c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'feedback'");
  $hasTable = ((int)$tableCheck->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  $rows = [];
  if ($hasTable) {
    $st = $db->query("SELECT id, message, user_name as user, created_at as date FROM feedback ORDER BY created_at DESC");
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
  }

  echo json_encode(['status' => 'success', 'feedbacks' => $rows]);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
