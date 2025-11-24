<?php
ini_set('display_errors', 0);
require_once __DIR__ . '/../../config/cors.php';
header('Content-Type: application/json; charset=UTF-8');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

try {
  $token = getBearerToken();
  if (!$token) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }
  $user = validateJWT($token);
  if (!$user) { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Invalid token']); exit; }

  $role = strtolower($user->role ?? ($user->data->role ?? ($user->user->role ?? '')));
  if ($role !== 'teacher' && $role !== 'admin') {
    http_response_code(403);
    echo json_encode(['status'=>'error','message'=>'Forbidden - not a teacher or admin']);
    exit;
  }

  $teacherId = (int)($user->id ?? ($user->data->id ?? ($user->user->id ?? 0)));
  if ($teacherId <= 0) {
    http_response_code(401);
    echo json_encode(['status'=>'error','message'=>'Unauthorized']);
    exit;
  }

  $assignmentId = isset($_GET['id']) ? (int)$_GET['id'] : (isset($_GET['assignmentId']) ? (int)$_GET['assignmentId'] : 0);
  if ($assignmentId <= 0) {
    http_response_code(400);
    echo json_encode(['status'=>'error','message'=>'Missing assignment id']);
    exit;
  }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  $check = $db->prepare("SELECT a.id FROM assignments a JOIN classes c ON a.class_id = c.id WHERE a.id = :aid AND c.teacher_id = :tid");
  $check->execute([':aid' => $assignmentId, ':tid' => $teacherId]);
  $row = $check->fetch(PDO::FETCH_ASSOC);
  if (!$row && $role !== 'admin') {
    http_response_code(404);
    echo json_encode(['status'=>'error','message'=>'Assignment not found']);
    exit;
  }

  $db->beginTransaction();

  $attStmt = $db->prepare('SELECT file_path FROM assignment_attachments WHERE assignment_id = :aid');
  $attStmt->execute([':aid' => $assignmentId]);
  $attachments = $attStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

  $baseDir = realpath(__DIR__ . '/../../');
  if ($baseDir === false) { $baseDir = dirname(__DIR__, 2); }

  foreach ($attachments as $att) {
    $path = $att['file_path'] ?? '';
    if ($path) {
      $full = rtrim($baseDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . ltrim($path, '/\\');
      if (is_file($full) && is_writable($full)) {
        @unlink($full);
      }
    }
  }

  $db->prepare('DELETE FROM assignment_attachments WHERE assignment_id = :aid')->execute([':aid' => $assignmentId]);
  $db->prepare('DELETE FROM assignment_comments WHERE assignment_id = :aid')->execute([':aid' => $assignmentId]);
  $db->prepare('DELETE FROM submissions WHERE assignment_id = :aid')->execute([':aid' => $assignmentId]);
  $db->prepare('DELETE FROM assignments WHERE id = :aid')->execute([':aid' => $assignmentId]);

  $db->commit();

  echo json_encode(['status'=>'success','message'=>'Assignment deleted']);
} catch (Throwable $e) {
  if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
    $db->rollBack();
  }
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'Server error','error'=>$e->getMessage()]);
}
