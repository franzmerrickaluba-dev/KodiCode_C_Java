<?php
require_once __DIR__ . '/../vendor/autoload.php';
use \Firebase\JWT\JWT;
use \Firebase\JWT\Key;

$key = "mySuperSecretKey2025!@#";

define('JWT_SECRET', $key);

function isAuthenticated() {
    global $key;
    $headers = getallheaders();

    if (!isset($headers['Authorization'])) {
        error_log("Missing Authorization header");
        return false;
    }

    if (!preg_match('/Bearer\s(\S+)/', $headers['Authorization'], $matches)) {
        error_log("Invalid Authorization header format");
        return false;
    }

    $jwt = $matches[1];
    try {
        $decoded = JWT::decode($jwt, new Key($key, 'HS256'));
        return true;
    } catch (Exception $e) {
        error_log("JWT decode error: " . $e->getMessage());
        return false;
    }
}

function getCurrentUser() {
    global $key;
    $headers = getallheaders();

    if (!isset($headers['Authorization'])) {
        error_log("Missing Authorization header (getCurrentUser)");
        return null;
    }

    if (!preg_match('/Bearer\s(\S+)/', $headers['Authorization'], $matches)) {
        error_log("Invalid Authorization format (getCurrentUser)");
        return null;
    }

    $jwt = $matches[1];
    try {
        $decoded = JWT::decode($jwt, new Key($key, 'HS256'));
        return $decoded;
    } catch (Exception $e) {
        error_log("JWT decode error (getCurrentUser): " . $e->getMessage());
        return null;
    }
}

function validateJWT($token) {
    global $key;
    try {
        $decoded = JWT::decode($token, new Key($key, 'HS256'));
        return $decoded;
    } catch (Exception $e) {
        error_log("JWT validation error: " . $e->getMessage());
        return null;
    }
}
?>
 