<?php
// File: api/admin/apply.php

header('Content-Type: application/json');

// Include CORS first so preflight is handled
require_once __DIR__ . '/../cors.php';

// Include your JWT validator and DB connection (per project structure)
require_once __DIR__ . '/../config/jwt.php';
require_once __DIR__ . '/../config/database.php';

try {
  // Validate auth using JWT helper (decoded token object)
  $token = getBearerToken();
  if (!$token) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Authorization header missing']);
    exit;
  }

  $decoded = validateJWT($token);
  if ($decoded === false) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Invalid or expired token']);
    exit;
  }

  // Normalize payload (token may store fields directly or under data)
  $payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;

  // Extract user id using common keys and nested structures
  $userId = null;
  foreach (['id', 'user_id', 'userId', 'uid', 'sub'] as $k) {
    if (isset($payload[$k]) && $payload[$k] !== '') { $userId = (int)$payload[$k]; break; }
  }
  // Try nested user object if still not found
  if (!$userId && isset($payload['user'])) {
    $user = is_object($payload['user']) ? (array)$payload['user'] : (array)$payload['user'];
    foreach (['id', 'user_id', 'userId', 'uid'] as $k) {
      if (isset($user[$k]) && $user[$k] !== '') { $userId = (int)$user[$k]; break; }
    }
  }
  if (!$userId) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Token payload missing required user id']);
    exit;
  }

  // Optionally restrict who can apply (e.g., only teachers)
  $role = $payload['role'] ?? null;
  if ($role && strtolower($role) !== 'teacher') {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Only teachers can apply for admin']);
    exit;
  }

  // DB connection
  $db = new Database();
  $pdo = $db->getConnection();

  // Detect support for application workflow
  $colExists = function($name) use ($pdo) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME=:n";
    $st = $pdo->prepare($sql); $st->execute([':n'=>$name]);
    return ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  };
  $tblExists = function($name) use ($pdo) {
    $sql = "SELECT COUNT(*) c FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME=:n";
    $st = $pdo->prepare($sql); $st->execute([':n'=>$name]);
    return ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  };

  $hasPendingCol = $colExists('admin_pending');
  $hasAppTable  = $tblExists('admin_applications');

  $userId = (int)$userId;

  if ($hasPendingCol) {
    $st = $pdo->prepare("UPDATE users SET admin_pending = 1 WHERE id = :id");
    $st->execute([':id'=>$userId]);
    echo json_encode(['status'=>'success','message'=>'Application submitted for approval']);
    exit;
  } elseif ($hasAppTable) {
    // ensure single pending row
    $pdo->prepare("INSERT INTO admin_applications (user_id, status, created_at) VALUES (:id, 'pending', NOW())" .
                 " ON DUPLICATE KEY UPDATE status='pending'")->execute([':id'=>$userId]);
    echo json_encode(['status'=>'success','message'=>'Application submitted for approval']);
    exit;
  }

  // No infra: auto-create admin_applications table and submit application
  $pdo->exec("CREATE TABLE IF NOT EXISTS admin_applications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

  $stmt = $pdo->prepare("INSERT INTO admin_applications (user_id, status) VALUES (:id, 'pending')
                         ON DUPLICATE KEY UPDATE status='pending'");
  $stmt->execute([':id' => $userId]);
  echo json_encode(['status' => 'success', 'message' => 'Application submitted for approval']);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['status' => 'error', 'message' => 'Server error', 'error' => $e->getMessage()]);
}