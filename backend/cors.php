<?php
// Central CORS handler for all API endpoints on Railway/Apache

// Allowed origins (prod + local dev)
$allowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
    'https://kodicode.pro',
    'https://www.kodicode.pro',
];

// Determine request origin with fallbacks
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (!$origin && !empty($_SERVER['HTTP_REFERER'])) {
    // Infer origin from Referer if Origin missing
    $parts = parse_url($_SERVER['HTTP_REFERER']);
    if (!empty($parts['scheme']) && !empty($parts['host'])) {
        $origin = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
    }
}
// As a last resort, default to production frontend
if (!$origin) {
    $origin = 'https://kodicode.pro';
}

if (in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
}

header('Access-Control-Max-Age: 86400');
header('Vary: Origin');

// Preflight
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS');
    $allowed_headers = 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-CSRF-TOKEN';
    header('Access-Control-Allow-Headers: ' . $allowed_headers);
    // Return 200 instead of 204 to avoid certain proxy issues with empty bodies
    http_response_code(200);
    // Explicitly send empty body
    header('Content-Length: 0');
    echo '';
    exit(0);
}

// Common headers
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Content-Type: application/json');
?>
