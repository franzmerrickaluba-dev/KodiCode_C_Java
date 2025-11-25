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
  if ($role !== 'teacher' && $role !== 'admin') { http_response_code(403); echo json_encode(['status'=>'error','message'=>'Forbidden']); exit; }
  $teacherId = (int)($user->id ?? ($user->data->id ?? ($user->user->id ?? 0)));
  if ($teacherId <= 0 && $role !== 'admin') { http_response_code(401); echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit; }

  $raw = file_get_contents('php://input');
  $data = json_decode($raw, true);
  if (!is_array($data)) { $data = $_POST; }
  $assignmentId = isset($data['assignmentId']) ? (int)$data['assignmentId'] : 0;
  $targetIds = $data['targetClassIds'] ?? ($data['classIds'] ?? null);
  if (!is_array($targetIds)) { $targetIds = []; }
  $targetIds = array_values(array_unique(array_map('intval', $targetIds)));
  $targetIds = array_filter($targetIds, function($v){ return $v > 0; });

  if ($assignmentId <= 0 || empty($targetIds)) {
    http_response_code(400);
    echo json_encode(['status'=>'error','message'=>'Missing assignmentId or targetClassIds']);
    exit;
  }

  $db = (new Database())->getConnection();
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

  // Load source assignment with its class and subject/class name
  $srcStmt = $db->prepare("SELECT a.*, c.teacher_id, COALESCE(c.subject, c.class_name) AS subj, c.class_name, c.id AS class_id FROM assignments a JOIN classes c ON a.class_id = c.id WHERE a.id = :aid");
  $srcStmt->execute([':aid' => $assignmentId]);
  $src = $srcStmt->fetch(PDO::FETCH_ASSOC);
  if (!$src) { http_response_code(404); echo json_encode(['status'=>'error','message'=>'Source assignment not found']); exit; }
  if ($role !== 'admin' && (int)$src['teacher_id'] !== $teacherId) {
    http_response_code(403);
    echo json_encode(['status'=>'error','message'=>'Forbidden: not owner of source assignment']);
    exit;
  }
  $sourceSubject = trim((string)$src['subj']);

  // Validate target classes: must belong to same teacher (unless admin) and same subject
  if (!empty($targetIds)) {
    $in = implode(',', array_fill(0, count($targetIds), '?'));
    $q = "SELECT id, teacher_id, COALESCE(subject, class_name) AS subj FROM classes WHERE id IN ($in)";
    $st = $db->prepare($q);
    $st->execute($targetIds);
    $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    $validTargets = [];
    foreach ($rows as $r) {
      if ($role !== 'admin' && (int)$r['teacher_id'] !== $teacherId) { continue; }
      $tSubj = trim((string)($r['subj'] ?? ''));
      if ($tSubj === $sourceSubject) { $validTargets[] = (int)$r['id']; }
    }
    $targetIds = $validTargets;
  }

  if (empty($targetIds)) {
    http_response_code(400);
    echo json_encode(['status'=>'error','message'=>'No valid target sections (must be same subject and owned by teacher)']);
    exit;
  }

  // Load attachments to copy
  $attStmt = $db->prepare('SELECT file_path, original_filename, file_blob, mime_type, file_size FROM assignment_attachments WHERE assignment_id = :aid ORDER BY id ASC');
  $attStmt->execute([':aid' => $assignmentId]);
  $atts = $attStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

  $db->beginTransaction();

  // Build insert for assignments with optional columns
  $cols = ['class_id','title','description','due_date','attachment_path','solution_language','solution_code','rubric_json','curve_bands_json','max_points','created_at'];
  $place = ['?','?','?','?','?','?','?','?','?','?','NOW()'];
  $stmt = $db->prepare('INSERT INTO assignments ('.implode(',', $cols).') VALUES ('.implode(',', $place).')');

  $newIds = [];
  foreach ($targetIds as $cid) {
    $vals = [
      $cid,
      $src['title'],
      $src['description'],
      $src['due_date'],
      $src['attachment_path'] ?? null,
      $src['solution_language'] ?? null,
      $src['solution_code'] ?? null,
      $src['rubric_json'] ?? null,
      $src['curve_bands_json'] ?? null,
      isset($src['max_points']) ? $src['max_points'] : null,
    ];
    $stmt->execute($vals);
    $newId = (int)$db->lastInsertId();
    $newIds[] = $newId;

    if (!empty($atts)) {
      $insA = $db->prepare('INSERT INTO assignment_attachments (assignment_id, file_path, original_filename, file_blob, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?)');
      foreach ($atts as $a) {
        $fp = $a['file_path'] ?? null;
        $orig = $a['original_filename'] ?? ($fp ? basename($fp) : null);
        $blob = $a['file_blob'] ?? null;
        $mime = $a['mime_type'] ?? null;
        $size = isset($a['file_size']) ? (int)$a['file_size'] : null;
        $insA->bindParam(1, $newId, PDO::PARAM_INT);
        $insA->bindParam(2, $fp, PDO::PARAM_STR | PDO::PARAM_NULL);
        $insA->bindParam(3, $orig, PDO::PARAM_STR | PDO::PARAM_NULL);
        $insA->bindParam(4, $blob, PDO::PARAM_LOB);
        $insA->bindParam(5, $mime, PDO::PARAM_STR | PDO::PARAM_NULL);
        $insA->bindParam(6, $size, PDO::PARAM_INT | PDO::PARAM_NULL);
        $insA->execute();
      }
    }
  }

  $db->commit();

  echo json_encode(['status'=>'success','message'=>'Assignment copied','data'=>['createdIds'=>$newIds]]);
} catch (Throwable $e) {
  if (isset($db) && $db instanceof PDO && $db->inTransaction()) { $db->rollBack(); }
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'Server error','error'=>$e->getMessage()]);
}
