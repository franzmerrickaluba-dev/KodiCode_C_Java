<?php
header('Content-Type: application/json');
http_response_code(200);
echo json_encode([
  'status' => 'ok',
  'time' => gmdate('c'),
  'php' => PHP_VERSION,
]);
