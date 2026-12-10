<?php
declare(strict_types=1);

/** Connect using local environment settings; never put a password in this file. */
function openDatabase(): PDO
{
    if (!extension_loaded('pdo_pgsql')) {
        throw new RuntimeException('The PostgreSQL PDO driver is not enabled.');
    }
    $password = getenv('F1_DB_PASSWORD');
    if ($password === false) {
        throw new RuntimeException('Start the server with the password-prompt script.');
    }
    $host = getenv('F1_DB_HOST') ?: 'localhost';
    $port = getenv('F1_DB_PORT') ?: '5432';
    $name = getenv('F1_DB_NAME') ?: 'f1_telemetry';
    $user = getenv('F1_DB_USER') ?: 'postgres';
    // Connection settings are local configuration, not query-string input.
    $dsn = "pgsql:host=$host;port=$port;dbname=$name;connect_timeout=5";
    return new PDO($dsn, $user, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
}
