<?php
// Robust vendor autoload resolution for Railway/Apache
$autoloadCandidates = [
    __DIR__ . '/../../vendor/autoload.php',   // expected: backend/vendor/autoload.php
    __DIR__ . '/../vendor/autoload.php',     // fallback
    __DIR__ . '/../../../vendor/autoload.php',// fallback from nested
    '/var/www/html/vendor/autoload.php',      // absolute path in container
];
$autoloadLoaded = false;
foreach ($autoloadCandidates as $p) {
    if (file_exists($p)) { require_once $p; $autoloadLoaded = true; break; }
}
if (!$autoloadLoaded) {
    error_log('JWT bootstrap: vendor/autoload.php not found. Tried: ' . implode(', ', $autoloadCandidates));
}
use \Firebase\JWT\JWT;

$key = getenv('JWT_SECRET') ?: "mySuperSecretKey2025!@#"; // Prefer env var in prod, fallback for local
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
    error_log("validateJWT called with token length: " . strlen($token));
    error_log("validateJWT using key: " . $key);
    
    try {
        $decoded = JWT::decode($token, new \Firebase\JWT\Key($key, 'HS256'));
        error_log("JWT decode successful: " . json_encode($decoded));
        return $decoded; // Return the decoded token directly, not $decoded->data
    } catch(Exception $e) {
        error_log("JWT Validation Error: " . $e->getMessage());
        error_log("JWT Validation Error Class: " . get_class($e));
        return false;
    }
}

function getBearerToken() {
    // Try common server vars first
    $candidates = [];
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $candidates[] = $_SERVER['HTTP_AUTHORIZATION'];
    }
    if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $candidates[] = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    }

    // Fallback to apache_request_headers if available
    if (function_exists('apache_request_headers')) {
        $requestHeaders = apache_request_headers();
        if ($requestHeaders && is_array($requestHeaders)) {
            foreach ($requestHeaders as $k => $v) {
                if (strtolower($k) === 'authorization') {
                    $candidates[] = $v;
                }
            }
        }
    }

    // Fallback to getallheaders
    if (function_exists('getallheaders')) {
        $headers = getallheaders();
        error_log("Headers in getBearerToken: " . print_r($headers, true));
        if ($headers && is_array($headers)) {
            // Normalize keys to lowercase to avoid case-sensitivity issues
            $lower = [];
            foreach ($headers as $k => $v) { $lower[strtolower($k)] = $v; }
            if (isset($lower['authorization'])) {
                $candidates[] = $lower['authorization'];
            }
        }
    }

    // Parse first valid Bearer token
    foreach ($candidates as $headerVal) {
        if (preg_match('/Bearer\s(\S+)/i', $headerVal, $matches)) {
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