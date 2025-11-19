<?php
require_once __DIR__ . '/../../cors.php';
header('Content-Type: application/json; charset=UTF-8');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
  http_response_code(204);
  exit;
}

require_once __DIR__ . '/../../config/database.php';

function error_json($code, $msg) {
  http_response_code($code);
  echo json_encode(['status' => 'error', 'message' => $msg]);
  exit;
}

try {
  $token = $_GET['token'] ?? '';
  if (!$token) {
    $raw = file_get_contents('php://input');
    $data = $raw ? json_decode($raw, true) : [];
    $token = $data['token'] ?? '';
  }

  if (!$token) {
    error_json(400, 'Missing activation token');
  }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Ensure columns exist
  $ensureCol = function(string $name, string $ddl) use ($db) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=:n";
    $st = $db->prepare($sql);
    $st->execute([':n' => $name]);
    $exists = (int)$st->fetch(PDO::FETCH_ASSOC)['c'] > 0;
    if (!$exists) {
      try { $db->exec($ddl); } catch (Throwable $e) { /* ignore */ }
    }
  };

  $ensureCol('is_email_verified', "ALTER TABLE users ADD COLUMN is_email_verified TINYINT(1) NOT NULL DEFAULT 0");
  $ensureCol('activation_token', "ALTER TABLE users ADD COLUMN activation_token VARCHAR(255) NULL");
  $ensureCol('activation_expires', "ALTER TABLE users ADD COLUMN activation_expires DATETIME NULL");

  $st = $db->prepare('SELECT id, activation_expires, is_email_verified FROM users WHERE activation_token = :t LIMIT 1');
  $st->execute([':t' => $token]);
  $user = $st->fetch(PDO::FETCH_ASSOC);

  if (!$user) {
    error_json(400, 'Invalid or already used activation token');
  }

  if (!empty($user['activation_expires']) && strtotime($user['activation_expires']) < time()) {
    error_json(400, 'Activation link has expired. Please register again.');
  }

  if ((int)$user['is_email_verified'] === 1) {
    echo json_encode(['status' => 'success', 'message' => 'Account already activated. You can now log in.']);
    exit;
  }

  $upd = $db->prepare('UPDATE users SET is_email_verified = 1, activation_token = NULL, activation_expires = NULL WHERE id = :id');
  $upd->execute([':id' => (int)$user['id']]);

  echo json_encode(['status' => 'success', 'message' => 'Account activated. You can now log in.']);
} catch (Throwable $e) {
  error_json(500, 'Server error: ' . $e->getMessage());
}
