<?php
// Dynamic CORS: return a single allowed origin matching the request, and support credentials.
// IMPORTANT: Never send multiple origins in a single Access-Control-Allow-Origin header.

// Remove any CORS headers set earlier (by server or other includes) to avoid duplicates
if (function_exists('header_remove')) {
    @header_remove('Access-Control-Allow-Origin');
    @header_remove('Access-Control-Allow-Credentials');
    @header_remove('Access-Control-Allow-Methods');
    @header_remove('Access-Control-Allow-Headers');
}

$origin = isset($_SERVER['HTTP_ORIGIN']) ? trim($_SERVER['HTTP_ORIGIN']) : '';

// Allowlist of frontends that can call the API
$allowed_origins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:3000',
    'https://regal-kashata-76fed4.netlify.app',
];

if ($origin && in_array($origin, $allowed_origins, true)) {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Vary: Origin');
    // If frontend sends credentials (cookies/Authorization), this must be true and origin cannot be '*'
    header('Access-Control-Allow-Credentials: true');
}

header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With, Accept, Origin');

// Handle preflight OPTIONS request early
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}
?>