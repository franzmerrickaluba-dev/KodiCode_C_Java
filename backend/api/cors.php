<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// IMPORTANT: Access-Control-Allow-Origin and Allow-Credentials are set by Apache (.htaccess)
// to avoid duplicate header values. Do not set them here.
header('Access-Control-Max-Age: 3600');  // Cache for 1 hour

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
