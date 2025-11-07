<?php
header('Access-Control-Allow-Origin: http://localhost:5173');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

function error_json($code, $msg) { http_response_code($code); echo json_encode(['status'=>'error','message'=>$msg]); exit; }

try {
  // Auth
  $headers = function_exists('getallheaders') ? getallheaders() : [];
  if (!isset($headers['Authorization'])) error_json(401, 'No token provided');
  $token = preg_replace('/^Bearer\s+/i', '', $headers['Authorization']);
  $decoded = validateJWT($token);
  if (!$decoded) error_json(401, 'Invalid or expired token');
  $userId = (int)($decoded->id ?? $decoded->data->id ?? $decoded->user->id ?? 0);
  if ($userId <= 0) error_json(401, 'Invalid token payload');

  // Support delete action via JSON body
  $raw = file_get_contents('php://input');
  $ctype = $_SERVER['CONTENT_TYPE'] ?? '';
  if (stripos($ctype, 'application/json') !== false && $raw) {
    $body = json_decode($raw, true);
    if (isset($body['action']) && strtolower($body['action']) === 'delete') {
      $db = (new Database())->getConnection();
      $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

      // Get current avatar URL
      $sel = $db->prepare('SELECT avatar_url FROM users WHERE id = :id');
      $sel->execute([':id' => $userId]);
      $row = $sel->fetch(PDO::FETCH_ASSOC);
      if ($row && !empty($row['avatar_url'])) {
        $url = $row['avatar_url'];
        $path = parse_url($url, PHP_URL_PATH);
        $fs = __DIR__ . '/../../' . ltrim($path, '/');
        if (is_file($fs)) { @unlink($fs); }
      }

      // Clear DB field
      $up = $db->prepare('UPDATE users SET avatar_url = NULL WHERE id = :id');
      $up->execute([':id' => $userId]);

      echo json_encode(['status' => 'success']);
      exit;
    }
  }

  if (!isset($_FILES['avatar']) || !is_uploaded_file($_FILES['avatar']['tmp_name'])) {
    error_json(400, 'No avatar file uploaded');
  }

  $file = $_FILES['avatar'];
  if ($file['error'] !== UPLOAD_ERR_OK) error_json(400, 'Upload error code '.$file['error']);

  // Validate mime
  $finfo = new finfo(FILEINFO_MIME_TYPE);
  $mime = $finfo->file($file['tmp_name']);
  $allowed = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/gif' => 'gif',
    'image/webp' => 'webp'
  ];
  if (!isset($allowed[$mime])) error_json(400, 'Unsupported image type');

  // Ensure target directory
  $uploadDir = __DIR__ . '/../../uploads/avatars';
  if (!is_dir($uploadDir)) {
    if (!mkdir($uploadDir, 0777, true) && !is_dir($uploadDir)) {
      error_json(500, 'Failed to create upload directory');
    }
  }

  // Unique name
  $ext = $allowed[$mime];
  $base = 'u'.$userId.'_'.bin2hex(random_bytes(6));
  $fname = $base . '.' . $ext;
  $target = rtrim($uploadDir, '/\\') . DIRECTORY_SEPARATOR . $fname;

  if (!move_uploaded_file($file['tmp_name'], $target)) {
    error_json(500, 'Failed to save file');
  }

  // Public URL: assuming backend served from http://localhost:8000
  $publicPath = '/uploads/avatars/' . $fname;
  $avatarUrl = 'http://localhost:8000' . $publicPath;

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Ensure users.avatar_url exists
  $st = $db->prepare("SELECT COUNT(*) c FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='avatar_url'");
  $st->execute();
  $hasCol = ((int)$st->fetch(PDO::FETCH_ASSOC)['c']) > 0;
  if (!$hasCol) {
    $db->exec("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(255) NULL");
  }

  // Update user row
  $up = $db->prepare('UPDATE users SET avatar_url = :u WHERE id = :id');
  $up->execute([':u' => $avatarUrl, ':id' => $userId]);

  echo json_encode(['status' => 'success', 'avatarUrl' => $avatarUrl]);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
