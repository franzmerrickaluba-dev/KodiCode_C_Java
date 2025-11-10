<?php
 // Centralized CORS (ACAO handled by Apache via .htaccess)
 require_once __DIR__ . '/../../cors.php';

include_once '../../config/database.php';
include_once '../../config/jwt.php';

$database = new Database();
$db = $database->getConnection();

$jwt = getCurrentUser();
// Normalize decoded JWT to an associative array of user data
$userData = null;
if ($jwt) {
    if (is_object($jwt) && isset($jwt->data)) {
        $userData = (array) $jwt->data;
    } elseif (is_array($jwt)) {
        $userData = $jwt;
    } else {
        $userData = (array) $jwt;
    }
}
if (!$userData) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

if (!isset($userData['role']) || !in_array($userData['role'], ['teacher','admin'])) {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

// Determine the current user's numeric ID used in the DB
$currentUserId = null;
if (isset($userData['id'])) { $currentUserId = (int)$userData['id']; }
if ($currentUserId === null && isset($userData['userId'])) { $currentUserId = (int)$userData['userId']; }
if ($currentUserId === null && isset($userData['teacher_id'])) { $currentUserId = (int)$userData['teacher_id']; }
if (($currentUserId === null || $currentUserId === 0) && isset($userData['email'])) {
    try {
        $look = $db->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
        $look->bindParam(':email', $userData['email']);
        $look->execute();
        $row = $look->fetch(PDO::FETCH_ASSOC);
        if ($row && isset($row['id'])) { $currentUserId = (int)$row['id']; }
    } catch (Exception $e) {}
}
if ($currentUserId === null || $currentUserId === 0) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized (no user id)']);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $query = 'SELECT id, first_name AS firstName, last_name AS lastName, email FROM users WHERE id = :id';
    $stmt = $db->prepare($query);
    $stmt->bindParam(':id', $currentUserId);
    $stmt->execute();
    $profile = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($profile) {
        echo json_encode($profile);
    } else {
        http_response_code(404);
        echo json_encode(['message' => 'Profile not found']);
    }
} elseif ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    if (!is_array($data)) { $data = []; }

    // Accept both camelCase and snake_case
    $firstName = isset($data['firstName']) ? trim($data['firstName']) : (isset($data['first_name']) ? trim($data['first_name']) : '');
    $lastName  = isset($data['lastName'])  ? trim($data['lastName'])  : (isset($data['last_name'])  ? trim($data['last_name'])  : '');
    $email     = isset($data['email'])     ? trim($data['email'])     : '';

    if ($firstName === '' || $lastName === '' || $email === '') {
        http_response_code(400);
        echo json_encode(['message' => 'Missing required fields']);
        exit();
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['message' => 'Invalid email format']);
        exit();
    }

    try {
        $query = 'UPDATE users SET first_name = :firstName, last_name = :lastName, email = :email WHERE id = :id';
        $stmt = $db->prepare($query);
        $stmt->bindParam(':firstName', $firstName);
        $stmt->bindParam(':lastName', $lastName);
        $stmt->bindParam(':email', $email);
        $stmt->bindParam(':id', $currentUserId);
        $stmt->execute();
        $affected = $stmt->rowCount();

        // Read back the updated record
        $q2 = 'SELECT id, first_name AS firstName, last_name AS lastName, email FROM users WHERE id = :id';
        $s2 = $db->prepare($q2);
        $s2->bindParam(':id', $currentUserId);
        $s2->execute();
        $updated = $s2->fetch(PDO::FETCH_ASSOC) ?: [];

        http_response_code(200);
        echo json_encode([
            'message' => $affected > 0 ? 'Profile updated successfully' : 'No changes',
            'affected' => $affected,
            'profile' => $updated
        ]);
    } catch (PDOException $e) {
        if ($e->getCode() == '23000') { // constraint violation
            http_response_code(409);
            echo json_encode(['message' => 'Email already in use']);
        } else {
            http_response_code(500);
            echo json_encode(['message' => 'Failed to update profile', 'error' => $e->getMessage()]);
        }
    }
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Method not allowed']);
}
