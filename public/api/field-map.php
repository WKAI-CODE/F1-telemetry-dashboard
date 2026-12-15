<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET'); http_response_code(405); echo '{"error":"Use GET."}'; exit;
}
$driver = filter_input(INPUT_GET, 'driver', FILTER_VALIDATE_INT);
try {
    $root = dirname(__DIR__, 2) . '/data';
    if (!is_file($root . '/field-map-11731.json')) throw new RuntimeException('Missing manifest');
    $manifest = json_decode(file_get_contents($root . '/field-map-11731.json'), true, 512, JSON_THROW_ON_ERROR);
    $allowed = array_column($manifest['drivers'], 'number');
    if (!$driver || !in_array($driver, $allowed, true) || $driver === 44) {
        http_response_code(404); echo '{"error":"Map snapshot not found."}'; exit;
    }
    // Driver number is validated against a fixed manifest; paths are never user supplied.
    $path = $root . '/locations-11731/' . $driver . '.json';
    if (!is_file($path)) throw new RuntimeException('Missing map snapshot');
    readfile($path);
} catch (Throwable $error) {
    http_response_code(500); echo '{"error":"Could not load the field map. Pull the complete project update and retry."}';
}
