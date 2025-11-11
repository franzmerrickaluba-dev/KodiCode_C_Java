<?php
require_once __DIR__ . '/../../../cors.php';

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../config/jwt.php';

try {
  // Robust auth: extract and validate Bearer token, normalize user id
  $token = getBearerToken();
  if (!$token) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }
  $decoded = validateJWT(trim($token, " \t\r\n\0\x0B\"'"));
  if (!$decoded) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }
  $userId = null;
  $root = (array)$decoded;
  $userId = $root['id'] ?? ($root['userId'] ?? ($root['user_id'] ?? ($root['sub'] ?? null)));
  if ($userId === null && isset($decoded->data)) {
    $d = (array)$decoded->data;
    $userId = $d['id'] ?? ($d['userId'] ?? ($d['user_id'] ?? ($d['sub'] ?? null)));
  }
  if ($userId === null && isset($decoded->user)) {
    $u = (array)$decoded->user;
    $userId = $u['id'] ?? ($u['userId'] ?? ($u['user_id'] ?? ($u['sub'] ?? null)));
  }
  if ($userId === null) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }

  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  if (!$data) { $data = $_POST; }

  $announcementId = isset($data['announcementId']) ? (int)$data['announcementId'] : 0;
  $content = trim($data['content'] ?? '');
  if ($announcementId <= 0 || $content === '') { http_response_code(400); echo json_encode(['status'=>'error','message'=>'announcementId and content are required']); exit; }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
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
  $ins->execute([':aid'=>$announcementId, ':uid'=>$userId, ':content'=>$content]);

  echo json_encode(['status'=>'success','message'=>'Comment posted']);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'Server error','details'=>$e->getMessage()]);
}
