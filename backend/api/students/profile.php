<?php
// CORS headers (reflect Origin and allow credentials). When Origin is missing, default to dev origin.
$requestOrigin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : null;
$allowedOrigin = $requestOrigin ?: 'http://localhost:5173';
header("Access-Control-Allow-Origin: $allowedOrigin");
header('Vary: Origin');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET, PUT, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Max-Age: 86400');

// Respond to preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit();
}

include_once '../../config/database.php';
include_once '../../config/jwt.php';

$database = new Database();
$db = $database->getConnection();

$user = getCurrentUser();
// Normalize decoded JWT to an associative array of user data
$userData = null;
if ($user) {
    if (is_object($user) && isset($user->data)) {
        $userData = (array) $user->data;
    } elseif (is_array($user)) {
        // Some implementations may already return the data array
        $userData = $user;
    } else {
        // Fallback: cast whatever we got
        $userData = (array) $user;
    }
}
if (!$userData) {
    http_response_code(401);
    echo json_encode(['message' => 'Unauthorized']);
    exit();
}

if (!isset($userData['role']) || $userData['role'] !== 'student') {
    http_response_code(403);
    echo json_encode(['message' => 'Forbidden']);
    exit();
}

// Determine the current user's numeric ID used in the DB
$currentUserId = null;
if (isset($userData['id'])) {
    $currentUserId = (int)$userData['id'];
}
// Some tokens may use userId or student_id keys
if ($currentUserId === null && isset($userData['userId'])) {
    $currentUserId = (int)$userData['userId'];
}
if ($currentUserId === null && isset($userData['student_id'])) {
    $currentUserId = (int)$userData['student_id'];
}
// Fallback: resolve by email if available
if (($currentUserId === null || $currentUserId === 0) && isset($userData['email'])) {
    try {
        $look = $db->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
        $look->bindParam(':email', $userData['email']);
        $look->execute();
        $row = $look->fetch(PDO::FETCH_ASSOC);
        if ($row && isset($row['id'])) {
            $currentUserId = (int)$row['id'];
        }
    } catch (Exception $e) {
        // ignore and handle below
    }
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
    $firstName = isset($data["firstName"]) ? trim($data["firstName"]) : '';
    $lastName  = isset($data["lastName"]) ? trim($data["lastName"]) : '';
    $email     = isset($data["email"]) ? trim($data["email"]) : '';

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
        // Handle duplicate email or other DB errors
        if ($e->getCode() == '23000') { // constraint violation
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