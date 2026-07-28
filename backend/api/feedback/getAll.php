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
  // Auth (admin preferred; allow teacher for now) using robust header parsing
  $token = getBearerToken();
  if (!$token) error_json(401, 'No token provided');
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
  $role = strtolower($payload['role'] ?? '');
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
