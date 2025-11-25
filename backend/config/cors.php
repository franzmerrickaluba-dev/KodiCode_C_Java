<?php
// Centralized CORS configuration - DO NOT MODIFY

// Only set CORS headers if they haven't been set already
if (!headers_sent()) {
    // Allow from any origin
    $http_origin = $_SERVER['HTTP_ORIGIN'] ?? '*';
    
    // Set CORS headers
    header("Access-Control-Allow-Origin: $http_origin");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Max-Age: 86400');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');
    header('Vary: Origin');

    // Handle preflight requests
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        // Set allowed methods
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        
        // Set allowed headers
        $requestHeaders = $_SERVER['HTTP_ACCESS_CONTROL_REQUEST_HEADERS'] ?? '';
        if ($requestHeaders) {
            header("Access-Control-Allow-Headers: $requestHeaders");
        }
        
        // End the request
        http_response_code(204);
        exit(0);
    }
}
?>