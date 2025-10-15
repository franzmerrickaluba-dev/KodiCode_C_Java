<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

try {
  if (!isAuthenticated()) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }

  $announcementId = isset($_GET['announcementId']) ? (int)$_GET['announcementId'] : 0;
  if ($announcementId <= 0) { http_response_code(400); echo json_encode(['status'=>'error','message'=>'announcementId is required']); exit; }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Ensure table exists (idempotent)
  $db->exec("CREATE TABLE IF NOT EXISTS announcement_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    announcement_id INT NOT NULL,
    user_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (announcement_id),
    INDEX (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

  $sql = "SELECT ac.id, ac.content, ac.created_at as createdAt,
                 u.id as userId, u.email, u.first_name as firstName, u.last_name as lastName
          FROM announcement_comments ac
          JOIN users u ON u.id = ac.user_id
          WHERE ac.announcement_id = :aid
          ORDER BY ac.created_at ASC";
  $st = $db->prepare($sql);
  $st->execute([':aid'=>$announcementId]);
  $rows = $st->fetchAll(PDO::FETCH_ASSOC);

  echo json_encode(['status'=>'success','data'=>$rows]);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'Server error']);
}
