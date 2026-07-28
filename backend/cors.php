<?php
// Access-Control-Allow-Origin and Allow-Credentials are handled by Apache via .htaccess to avoid duplicates.

header('Access-Control-Max-Age: 86400');
header('Vary: Origin');

// Emit ACAO dynamically when not behind Apache (e.g., PHP built-in server)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$envAllowed = getenv('CORS_ORIGIN') ?: '';
$allowedFromEnv = array_filter(array_map('trim', explode(',', $envAllowed)));
$localhostDefaults = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
];
$allowedOrigins = array_values(array_unique(array_merge($localhostDefaults, $allowedFromEnv)));

// Common hosted frontend origins (Netlify preview/production)
$isNetlifyOrigin = false;
if ($origin) {
    $host = (string) parse_url($origin, PHP_URL_HOST);
    if ($host && preg_match('/\.netlify\.app$/i', $host)) {
        $isNetlifyOrigin = true;
    }
}

// Local dev: allow any localhost/127.0.0.1 port (Vite may pick 5173/5174/etc.)
$isLocalhostOrigin = false;
if ($origin && preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#i', $origin)) {
    $isLocalhostOrigin = true;
}

if ($origin) {
    if (in_array($origin, $allowedOrigins, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
    } elseif ($isLocalhostOrigin) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
    } elseif ($isNetlifyOrigin) {
        // Allow Netlify deployments by default to avoid CORS blocking during demos.
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
    } elseif ($envAllowed === '*') {
        header('Access-Control-Allow-Origin: *');
    }
}

// Handle preflight OPTIONS request
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS');
    $allowed_headers = 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-CSRF-TOKEN';
    header('Access-Control-Allow-Headers: ' . $allowed_headers);
    http_response_code(204);
    exit(0);
}

// Allow these headers to be sent in the request
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
// Allow these methods
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
// Set content type to JSON by default
header('Content-Type: application/json');
?>
