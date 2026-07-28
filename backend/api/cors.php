<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// IMPORTANT: Access-Control-Allow-Origin and Allow-Credentials are set by Apache (.htaccess)
// to avoid duplicate header values. Do not set them here.
header('Access-Control-Max-Age: 3600');  // Cache for 1 hour

// Local dev / non-Apache environments: emit ACAO dynamically
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$envAllowed = getenv('CORS_ORIGIN') ?: '';
$allowedFromEnv = array_filter(array_map('trim', explode(',', $envAllowed)));
$isLocalhostOrigin = ($origin && preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#i', $origin));
$isNetlifyOrigin = false;
if ($origin) {
    $host = (string) parse_url($origin, PHP_URL_HOST);
    if ($host && preg_match('/\.netlify\.app$/i', $host)) {
        $isNetlifyOrigin = true;
    }
}

if ($origin) {
    if ($isLocalhostOrigin || $isNetlifyOrigin || in_array($origin, $allowedFromEnv, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
    } elseif ($envAllowed === '*') {
        header('Access-Control-Allow-Origin: *');
    }
}

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Set allowed methods
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    
    // Set allowed headers
    $requestHeaders = $_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS'] ?? '';
    if ($requestHeaders) {
        header("Access-Control-Allow-Headers: $requestHeaders");
    }
    
    // End the request
    http_response_code(200);
    exit(0);
}

// Set common headers for all responses
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Auth-Token, Accept, Origin');
header('Vary: Origin');

// For debugging CORS issues
if (isset($_SERVER['HTTP_ORIGIN'])) {
    error_log("CORS: Allowed request from origin: " . $_SERVER['HTTP_ORIGIN']);
} else {
    error_log("CORS: No Origin header present");
}
?>
