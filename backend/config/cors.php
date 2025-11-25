<?php
// Centralized CORS headers (except Access-Control-Allow-Origin which is set by Apache via .htaccess)
// This avoids duplicate ACAO values when running behind Apache on Railway.

// Fallback: if Apache didn't set Access-Control-Allow-Origin, echo the request Origin
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedPattern = '/^https?:\/\/(.+\.)?(localhost|127\.0\.0\.1|kodicode\.pro|railway\.app|netlify\.app|vercel\.app)(:[0-9]+)?$/i';
if (!headers_sent()) {
    $existingHeaders = headers_list();
    $hasACAO = false;
    foreach ($existingHeaders as $h) {
        if (stripos($h, 'Access-Control-Allow-Origin:') === 0) { $hasACAO = true; break; }
    }
    if (!$hasACAO && $origin && preg_match($allowedPattern, $origin)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
    }
}

header('Access-Control-Allow-Credentials: true');
header('Access-Control-Max-Age: 86400');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit();
}
?>