<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET'); http_response_code(405);
    echo '{"error":"Use GET to read the replay."}'; exit;
}
require_once dirname(__DIR__, 2) . '/src/database.php';
require_once dirname(__DIR__, 2) . '/src/replay-data.php';
try {
    $data = fetchReplay(openDatabase());
    if ($data === null) {
        http_response_code(404); echo '{"error":"Race data has not been imported."}'; exit;
    }
    echo json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
} catch (Throwable $error) {
    error_log('Replay API failed: ' . get_class($error) . ' [' . $error->getCode() . ']');
    http_response_code(500);
    echo '{"error":"Could not load the replay. Check the database import and restart the PHP server with your database password."}';
}
