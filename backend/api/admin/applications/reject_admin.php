<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../config/jwt.php';

function error_json($code, $msg) { http_response_code($code); echo json_encode(['status'=>'error','message'=>$msg]); exit; }

try {
  // Auth: admin only
  $headers = function_exists('getallheaders') ? getallheaders() : [];
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $role = strtolower($decoded->role ?? ($decoded->data->role ?? ($decoded->user->role ?? '')));
  if ($role !== 'admin') error_json(403, 'Forbidden');

  $input = json_decode(file_get_contents('php://input'), true) ?: [];
  $userId = (int)($input['user_id'] ?? ($_GET['user_id'] ?? 0));
  if ($userId <= 0) error_json(400, 'Missing user_id');

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Ensure admin_applications table exists
  $db->exec("CREATE TABLE IF NOT EXISTS admin_applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    reason TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
    INDEX (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

  // Mark admin application rejected (do not delete user)
  $db->prepare("INSERT INTO admin_applications (user_id, status) VALUES (:id, 'rejected')
                ON DUPLICATE KEY UPDATE status='rejected'")
     ->execute([':id' => $userId]);

  echo json_encode(['status'=>'success','message'=>'Admin application rejected.']);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
