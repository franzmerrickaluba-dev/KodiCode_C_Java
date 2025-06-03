<?php
require_once 'vendor/autoload.php';
use \Firebase\JWT\JWT;

$key = "your-secret-key"; // Change this to a secure secret key
$issued_at = time();
$expiration_time = $issued_at + (60 * 60); // Token valid for 1 hour

function generateJWT($data) {
    global $key, $issued_at, $expiration_time;
    
    $token = array(
        "iat" => $issued_at,
        "exp" => $expiration_time,
        "data" => $data
    );
    
    return JWT::encode($token, $key, 'HS256');
}

function validateJWT($token) {
    global $key;
    
    try {
        $decoded = JWT::decode($token, $key, array('HS256'));
        return $decoded->data;
    } catch(Exception $e) {
        return false;
    }
}

function getBearerToken() {
    $headers = getallheaders();
    if (isset($headers['Authorization'])) {
        if (preg_match('/Bearer\s(\S+)/', $headers['Authorization'], $matches)) {
            return $matches[1];
        }
    }
    return null;
}

function isAuthenticated() {
    $token = getBearerToken();
    if ($token) {
        $decoded = validateJWT($token);
        return $decoded !== false;
    }
    return false;
}

function getCurrentUser() {
    $token = getBearerToken();
    if ($token) {
        return validateJWT($token);
    }
    return null;
}
?> 