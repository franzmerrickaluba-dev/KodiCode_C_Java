<?php
require_once __DIR__ . '/../../cors.php';
header('Content-Type: application/json');

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

function error_json($code, $msg) { http_response_code($code); echo json_encode(['status'=>'error','message'=>$msg]); exit; }

try {
  // Auth (robust bearer parsing)
  $token = getBearerToken();
  if (!$token) error_json(401, 'No token provided');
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

  // Validate mime with fallbacks
  $mime = null;
  if (class_exists('finfo')) {
    $f = new finfo(FILEINFO_MIME_TYPE);
    $mime = $f->file($file['tmp_name']);
  }
  if (!$mime && function_exists('mime_content_type')) {
    $mime = @mime_content_type($file['tmp_name']);
  }
  if (!$mime) {
    // last resort: infer from extension
    $extGuess = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $map = ['jpg'=>'image/jpeg', 'jpeg'=>'image/jpeg', 'png'=>'image/png', 'gif'=>'image/gif', 'webp'=>'image/webp'];
    $mime = $map[$extGuess] ?? '';
  }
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
    @mkdir($uploadDir, 0777, true);
  }
  $canWriteFs = is_dir($uploadDir) && is_writable($uploadDir);

  $avatarUrl = null;
  if ($canWriteFs) {
    // Write to filesystem for public serving
    $ext = $allowed[$mime];
    $base = 'u'.$userId.'_'.bin2hex(random_bytes(6));
    $fname = $base . '.' . $ext;
    $target = rtrim($uploadDir, '/\\') . DIRECTORY_SEPARATOR . $fname;

    if (!move_uploaded_file($file['tmp_name'], $target)) {
      $lastErr = error_get_last();
      error_json(500, 'Failed to save file: ' . ($lastErr['message'] ?? 'unknown error'));
    }

    // Public URL: derive from current request host/scheme
    $publicPath = '/uploads/avatars/' . $fname;
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $base = $scheme . '://' . $host;
    $avatarUrl = $base . $publicPath;
  } else {
    // Fallback: embed as data URI in DB (works on read-only FS like Railway)
    $bin = @file_get_contents($file['tmp_name']);
    if ($bin === false) {
      error_json(500, 'Failed to read uploaded file');
    }
    $avatarUrl = 'data:' . $mime . ';base64,' . base64_encode($bin);
  }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Ensure users.avatar_url exists and is large enough to store data URIs
  $st = $db->prepare("SELECT DATA_TYPE, CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='avatar_url'");
  $st->execute();
  $col = $st->fetch(PDO::FETCH_ASSOC);
  if (!$col) {
    $db->exec("ALTER TABLE users ADD COLUMN avatar_url LONGTEXT NULL");
  } else {
    $dataType = strtolower((string)($col['DATA_TYPE'] ?? ''));
    $charLen = (int)($col['CHARACTER_MAXIMUM_LENGTH'] ?? 0);
    if ($dataType === 'varchar' && $charLen < 5000) {
      // Upgrade to LONGTEXT to hold base64 images
      $db->exec("ALTER TABLE users MODIFY avatar_url LONGTEXT NULL");
    }
  }

  // Update user row
  $up = $db->prepare('UPDATE users SET avatar_url = :u WHERE id = :id');
  $up->execute([':u' => $avatarUrl, ':id' => $userId]);

  echo json_encode(['status' => 'success', 'avatarUrl' => $avatarUrl]);
} catch (Throwable $e) {
  error_json(500, 'Server error: '.$e->getMessage());
}
