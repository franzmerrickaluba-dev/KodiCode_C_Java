<?php
// Centralized CORS configuration - DO NOT MODIFY

// Only process CORS if this is a CORS request
if (isset($_SERVER['HTTP_ORIGIN'])) {
    // Allow from any origin
    $origin = $_SERVER['HTTP_ORIGIN'];
    
    // Remove any existing CORS headers to prevent duplicates
    if (function_exists('header_remove')) {
        header_remove('Access-Control-Allow-Origin');
        header_remove('Access-Control-Allow-Methods');
        header_remove('Access-Control-Allow-Headers');
        header_remove('Access-Control-Allow-Credentials');
    }
    
    // Set CORS headers
    header("Access-Control-Allow-Origin: $origin", true);
    header('Access-Control-Allow-Credentials: true', true);
    header('Access-Control-Max-Age: 86400', true);
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS', true);
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin', true);
    header('Vary: Origin', true);

    // Handle preflight requests
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        header('HTTP/1.1 204 No Content');
        exit(0);
    }
}
?>