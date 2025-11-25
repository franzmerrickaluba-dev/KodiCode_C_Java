<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Don't set CORS headers if they're already set by .htaccess
if (!headers_sent() && !array_key_exists('Access-Control-Allow-Origin', headers_list())) {
    $allowedOrigins = [
        'https://kodicode.pro',
        'https://www.kodicode.pro',
        'https://kodicodjava-production-5d85.up.railway.app',
        'http://localhost:3000',
        'http://localhost:5173' // For Vite dev server
    ];

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (in_array($origin, $allowedOrigins)) {
        header("Access-Control-Allow-Origin: $origin");
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
    }

    // Handle preflight requests
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With, Accept, Origin');
        header('Access-Control-Max-Age: 86400');
        header('Content-Length: 0');
        http_response_code(204);
        exit(0);
    }
}

// Set default content type if not already set
if (!headers_sent() && !array_key_exists('Content-Type', headers_list())) {
    header('Content-Type: application/json; charset=UTF-8');
}
?>