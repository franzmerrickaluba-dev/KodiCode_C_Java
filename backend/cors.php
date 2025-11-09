<?php
// Allowed origins
$allowed_origins = [
    'http://localhost:3000',  // React development server
    'http://127.0.0.1:3000',
    'http://localhost:8000',  // PHP server
    'http://127.0.0.1:8000',
    'http://localhost:5173',  // Vite dev server
    'http://127.0.0.1:5173',
];

// Include production origin from environment if provided
$envOrigin = getenv('CORS_ORIGIN');
if ($envOrigin && !in_array($envOrigin, $allowed_origins)) {
    $allowed_origins[] = $envOrigin;
}

// Set CORS headers if origin is allowed
if (isset($_SERVER['HTTP_ORIGIN']) && in_array($_SERVER['HTTP_ORIGIN'], $allowed_origins)) {
    header("Access-Control-Allow-Origin: {$_SERVER['HTTP_ORIGIN']}");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Max-Age: 86400');  // Cache preflight for 24 hours
    header('Vary: Origin');
}

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Allowed methods
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS');
    
    // Always allow these headers in preflight (avoid case-sensitivity problems)
    $allowed_headers = 'Content-Type, Authorization, X-Requested-With, Accept, Origin, X-CSRF-TOKEN';
    header('Access-Control-Allow-Headers: ' . $allowed_headers);
    
    // End preflight with 204 No Content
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
