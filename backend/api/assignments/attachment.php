<?php
ini_set('display_errors', 0);
require_once __DIR__ . '/../../config/cors.php';
// We serve a file; do not set JSON content-type here.
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';

$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
$filename = isset($_GET['filename']) ? $_GET['filename'] : '';
if ($id <= 0) {
  http_response_code(400);
  header('Content-Type: application/json');
  echo json_encode(['status' => 'error', 'message' => 'Missing id']);
  exit;
}

try {
  $db = (new Database())->getConnection();
  $stmt = $db->prepare('SELECT file_path, original_filename, file_blob, mime_type, file_size FROM assignment_attachments WHERE id = :id');
  $stmt->execute([':id' => $id]);
  $row = $stmt->fetch(PDO::FETCH_ASSOC);
  if (!$row) {
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['status' => 'error', 'message' => 'Attachment not found']);
    exit;
  }

  $origName = $filename ?: ($row['original_filename'] ?: 'attachment');
  $mime = $row['mime_type'] ?: 'application/octet-stream';

  // If file_path exists on disk, stream it
  $fp = $row['file_path'] ?? '';
  if (!empty($fp)) {
    $baseDir = realpath(__DIR__ . '/../../');
    if ($baseDir === false) { $baseDir = dirname(__DIR__, 2); }
    $full = rtrim($baseDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . ltrim($fp, '/\\');
    if (is_file($full) && is_readable($full)) {
      header('Content-Type: ' . $mime);
      header('Content-Disposition: inline; filename="' . rawurlencode($origName) . '"');
      header('Content-Length: ' . filesize($full));
      readfile($full);
      exit;
    }
    // Fall through to blob if path not readable
  }

  // Stream from blob if available
  $blob = $row['file_blob'];
  if ($blob !== null) {
    header('Content-Type: ' . $mime);
    header('Content-Disposition: inline; filename="' . rawurlencode($origName) . '"');
    if (!empty($row['file_size'])) { header('Content-Length: ' . (int)$row['file_size']); }
    echo $blob;
    exit;
  }

  http_response_code(404);
  header('Content-Type: application/json');
  echo json_encode(['status' => 'error', 'message' => 'File not available']);
} catch (Throwable $e) {
  http_response_code(500);
  header('Content-Type: application/json');
  echo json_encode(['status' => 'error', 'message' => 'Server error', 'error' => $e->getMessage()]);
}
