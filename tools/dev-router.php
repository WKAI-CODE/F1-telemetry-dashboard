<?php
declare(strict_types=1);

// Give unknown URLs a real 404 instead of the development server's index fallback.
$publicRoot = realpath(dirname(__DIR__) . '/public');
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = is_string($requestPath) ? rawurldecode($requestPath) : '';
if ($path === '/') return false;
$file = ($publicRoot !== false && !str_contains($path, "\0"))
    ? realpath($publicRoot . $path) : false;
if ($file !== false && is_file($file)
    && str_starts_with($file, $publicRoot . DIRECTORY_SEPARATOR)) {
    return false; // Let PHP serve the existing public file normally.
}

http_response_code(404);
header('X-Content-Type-Options: nosniff');
if (str_starts_with($path, '/api/')) {
    header('Content-Type: application/json; charset=utf-8');
    echo '{"error":"Endpoint not found."}';
} else {
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not found.';
}
