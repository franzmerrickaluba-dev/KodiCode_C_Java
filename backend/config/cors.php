<?php
// Dynamic CORS: return a single allowed origin matching the request, and support credentials.
// IMPORTANT: Never send multiple origins in a single Access-Control-Allow-Origin header.

$sapi = php_sapi_name();
if ($sapi !== 'cli' && $sapi !== 'phpdbg') {
    // Remove any headers possibly set upstream (e.g., by Apache .htaccess) to avoid duplicates
    if (function_exists('header_remove')) {
        @header_remove('Access-Control-Allow-Origin');
        @header_remove('Access-Control-Allow-Credentials');
        @header_remove('Access-Control-Allow-Methods');
        @header_remove('Access-Control-Allow-Headers');
        @header_remove('Access-Control-Expose-Headers');
    }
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
    header('Access-Control-Allow-Credentials: true');
} else {
    // Default to production frontend to ensure CORS works when Origin is missing or altered by proxies
    $default = 'https://regal-kashata-76fed4.netlify.app';
    header("Access-Control-Allow-Origin: {$default}");
    header('Vary: Origin');
    header('Access-Control-Allow-Credentials: true');
}

header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With, Accept, Origin');
header('Access-Control-Expose-Headers: Content-Security-Policy, Location');

// Handle preflight OPTIONS request early
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}
?>