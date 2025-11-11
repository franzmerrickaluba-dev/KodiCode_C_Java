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
  $userId = (int)($user->id ?? ($user->data->id ?? ($user->user->id ?? 0)));
  if ($userId <= 0) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }

  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  if (json_last_error() !== JSON_ERROR_NONE || !is_array($data)) { $data = $_POST; }
  $assignmentId = isset($data['assignmentId']) ? (int)$data['assignmentId'] : 0;
  $content = trim((string)($data['content'] ?? ''));
  if ($assignmentId <= 0 || $content === '') {
    http_response_code(400);
    echo json_encode(['status'=>'error','message'=>'Missing required fields']);
    exit;
  }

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

  $stmt = $db->prepare('INSERT INTO assignment_comments (assignment_id, user_id, content) VALUES (:aid, :uid, :c)');
  $stmt->execute([':aid'=>$assignmentId, ':uid'=>$userId, ':c'=>$content]);

  http_response_code(201);
  echo json_encode(['status'=>'success','message'=>'Comment posted','data'=>[ 'id' => (int)$db->lastInsertId() ]]);
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'Server error','error'=>$e->getMessage()]);
}
