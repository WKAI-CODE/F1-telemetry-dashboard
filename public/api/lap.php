<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    respond(405, ['error' => 'Use GET to read a lap.']);
}

$input = $_GET['lap'] ?? '31';
$lap = is_string($input) ? filter_var($input, FILTER_VALIDATE_INT, [
    'options' => ['min_range' => 1, 'max_range' => 55],
]) : false;
if ($lap === false) respond(400, ['error' => 'Choose a whole-number lap from 1 to 55.']);

require_once dirname(__DIR__, 2) . '/src/database.php';
require_once dirname(__DIR__, 2) . '/src/lap-data.php';

try {
    $data = fetchLap(openDatabase(), $lap);
    if ($data === null) respond(404, ['error' => 'That lap is not in the imported dataset.']);
    respond(200, $data);
} catch (Throwable $error) {
    // Keep credentials and exception traces out of the browser response and logs.
    error_log('Lap API failed: ' . get_class($error) . ' [' . $error->getCode() . ']');
    respond(500, ['error' => 'Could not load the lap. Check the database import, connection settings and the password entered when starting PHP.']);
}
