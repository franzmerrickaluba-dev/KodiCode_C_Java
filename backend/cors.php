<?php
// Prefer explicit env origin, else reflect the request Origin for simplicity
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$envOrigin = getenv('CORS_ORIGIN') ?: '';

if ($envOrigin) {
    header("Access-Control-Allow-Origin: {$envOrigin}");
} elseif ($origin) {
    header("Access-Control-Allow-Origin: {$origin}");
}

header('Access-Control-Allow-Credentials: true');
header('Access-Control-Max-Age: 86400');
header('Vary: Origin');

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
