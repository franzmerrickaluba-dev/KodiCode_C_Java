<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

try {
  if (!isAuthenticated()) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }
  $user = getCurrentUser();

  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  if (!$data) { $data = $_POST; }

  $announcementId = isset($data['announcementId']) ? (int)$data['announcementId'] : 0;
  $content = trim($data['content'] ?? '');
  if ($announcementId <= 0 || $content === '') { http_response_code(400); echo json_encode(['status'=>'error','message'=>'announcementId and content are required']); exit; }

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

  $ins = $db->prepare("INSERT INTO announcement_comments (announcement_id, user_id, content) VALUES (:aid, :uid, :content)");
  $ins->execute([':aid'=>$announcementId, ':uid'=>$user->id, ':content'=>$content]);

  echo json_encode(['status'=>'success','message'=>'Comment posted']);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'Server error']);
}
