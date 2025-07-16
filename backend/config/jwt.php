<?php
require_once __DIR__ . '/../vendor/autoload.php';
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
        error_log("JWT Validation Error: " . $e->getMessage());
        return false;
    }
}

function getBearerToken() {
    $headers = getallheaders();
    error_log("Headers in getBearerToken: " . print_r($headers, true));
    
    if (isset($headers['Authorization'])) {
        if (preg_match('/Bearer\s(\S+)/', $headers['Authorization'], $matches)) {
            return $matches[1];
        }
    }
    error_log("No Bearer token found in headers");
    return null;
}

function isAuthenticated() {
    $token = getBearerToken();
    if ($token) {
        $decoded = validateJWT($token);
        if ($decoded === false) {
            error_log("Token validation failed");
        }
        return $decoded !== false;
    }
    error_log("No token found");
    return false;
}

function getCurrentUser() {
    $token = getBearerToken();
    if ($token) {
        $user = validateJWT($token);
        if ($user === false) {
            error_log("Failed to get current user from token");
        }
        return $user;
    }
    error_log("No token found for getCurrentUser");
    return null;
}
?> 