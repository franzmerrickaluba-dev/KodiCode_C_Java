<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Remove any existing CORS headers to prevent duplicates
if (!headers_sent()) {
    header_remove('Access-Control-Allow-Origin');
    header_remove('Access-Control-Allow-Credentials');
    header_remove('Access-Control-Allow-Methods');
    header_remove('Access-Control-Allow-Headers');
    header_remove('Access-Control-Max-Age');
}

// Set default content type if not already set
if (!headers_sent() && !array_key_exists('Content-Type', headers_list())) {
    header('Content-Type: application/json; charset=UTF-8');
}

// Exit early for OPTIONS requests - let .htaccess handle CORS
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit(0);
}
?>