<?php
ini_set('display_errors', 0);
require_once __DIR__ . '/../../../config/cors.php';
header('Content-Type: application/json; charset=UTF-8');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../config/jwt.php';

try {
  $token = getBearerToken();
  if (!$token) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }
  $user = validateJWT($token);
  if (!$user) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Invalid token']); exit; }

  $assignmentId = isset($_GET['assignmentId']) ? (int)$_GET['assignmentId'] : 0;
  if ($assignmentId <= 0) { http_response_code(400); echo json_encode(['status'=>'error','message'=>'Missing assignmentId']); exit; }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  // Ensure table exists
  $db->exec("CREATE TABLE IF NOT EXISTS assignment_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assignment_id INT NOT NULL,
    user_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX (assignment_id),
    INDEX (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

  // Join users for display name/email if available
  $sql = "SELECT ac.id, ac.content, ac.created_at as createdAt,
                 u.id as userId, u.first_name as firstName, u.last_name as lastName, u.email
          FROM assignment_comments ac
          LEFT JOIN users u ON u.id = ac.user_id
          WHERE ac.assignment_id = :aid
          ORDER BY ac.created_at ASC, ac.id ASC";
  $st = $db->prepare($sql);
  $st->execute([':aid' => $assignmentId]);
  $rows = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];

  http_response_code(200);
  echo json_encode(['status'=>'success','data'=>$rows]);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'Server error','error'=>$e->getMessage()]);
}
