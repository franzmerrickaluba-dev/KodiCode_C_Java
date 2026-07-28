<?php
require_once __DIR__ . '/../../cors.php';
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight early
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

// Robust auth: parse bearer, validate, normalize payload
$token = getBearerToken();
if (!$token) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

$decoded = validateJWT($token);
if (!$decoded) {
    http_response_code(401);
    echo json_encode(['message' => 'Invalid token']);
    exit();
}

$payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
$roleRaw = $payload['role'] ?? ($payload['user_role'] ?? ($payload['type'] ?? ''));
$role = strtolower(trim((string)$roleRaw));
if (!in_array($role, ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

 $raw = file_get_contents("php://input");
 $data = json_decode($raw);

 // Normalize classIds: support either single classId or an array of classIds
 $classIds = [];
 if (isset($data->classIds) && is_array($data->classIds)) {
     foreach ($data->classIds as $cid) {
         $cid = (int)$cid;
         if ($cid > 0) {
             $classIds[] = $cid;
         }
     }
 }

 if (empty($classIds) && isset($data->classIds) && $data->classIds instanceof stdClass) {
     foreach ((array)$data->classIds as $cid) {
         $cid = (int)$cid;
         if ($cid > 0) {
             $classIds[] = $cid;
         }
     }
 }

 if (empty($classIds) && isset($data->classId)) {
     $singleId = (int)$data->classId;
     if ($singleId > 0) {
         $classIds[] = $singleId;
     }
 }

 // Only require at least one classId and non-empty content
 if (
     empty($classIds) ||
     !isset($data->content) || trim($data->content) === ""
 ) {
     http_response_code(400);
     echo json_encode([
         'message' => 'Missing required fields',
         'received' => $data,
         'raw' => $raw
     ]);
     exit();
 }

// Use default title if not provided
$title = isset($data->title) && trim($data->title) !== "" ? $data->title : "Announcement";

$database = new Database();
$db = $database->getConnection();

try {
    $query = "INSERT INTO announcements (class_id, title, content, created_at) VALUES (?, ?, ?, NOW())";
    $stmt = $db->prepare($query);

    $created = 0;
    $db->beginTransaction();
    foreach ($classIds as $cid) {
        $stmt->execute([$cid, $title, $data->content]);
        $created++;
    }
    $db->commit();

    http_response_code(201);
    echo json_encode([
        'message' => 'Announcement created',
        'count' => $created,
        'classIds' => $classIds,
    ]);
} catch(PDOException $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    http_response_code(500);
    echo json_encode(['message' => 'Error creating announcement: ' . $e->getMessage()]);
}
?>