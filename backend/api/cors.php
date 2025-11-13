<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// List of allowed origins
$allowedOrigins = [
    'http://localhost:5173',  // Your frontend URL
    'http://127.0.0.1:5173',  // Also allow IP address
    'http://localhost:8000',  // For local API testing
    'http://127.0.0.1:8000',  // For local API testing
    'https://kodicode.pro',   // Production frontend (Netlify custom domain)
    'https://www.kodicode.pro'// Optional www
];

// Get the origin of the request
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

// Check if the origin is in the allowed list
if (in_array($origin, $allowedOrigins)) {
    // Ensure only ONE ACAO header is present
    if (function_exists('header_remove')) {
        @header_remove('Access-Control-Allow-Origin');
    }
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Max-Age: 3600');  // Cache for 1 hour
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
    
    // Set allowed credentials
    header('Access-Control-Allow-Credentials: true');
    
    // End the request
    http_response_code(200);
    exit(0);
}

// Set common headers for all responses
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Auth-Token, Accept, Origin');
header('Access-Control-Allow-Credentials: true');
header('Vary: Origin');

// For debugging CORS issues
if (isset($_SERVER['HTTP_ORIGIN'])) {
    error_log("CORS: Allowed request from origin: " . $_SERVER['HTTP_ORIGIN']);
} else {
    error_log("CORS: No Origin header present");
}
?>
