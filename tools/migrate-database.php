<?php
declare(strict_types=1);

// Run by the local launcher before serving public files, never as an HTTP route.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once dirname(__DIR__) . '/src/database.php';
try {
    $db = openDatabase();
    if ($db->query('SELECT current_database()')->fetchColumn() !== 'f1_telemetry') {
        throw new RuntimeException('The project migration is restricted to f1_telemetry.');
    }
    if ($db->query("SELECT to_regclass('f1.telemetry_samples')")->fetchColumn() === null) {
        echo "Project data has not been imported. Database checks will run after import.\n";
        exit(0);
    }
    $ready = (int) $db->query("SELECT count(*) FROM pg_constraint WHERE conrelid='f1.telemetry_samples'::regclass AND conname IN ('telemetry_throttle_quality_v2','telemetry_brake_quality_v2') AND convalidated")->fetchColumn();
    if ($ready === 2) {
        echo "Database quality checks ready.\n";
        exit(0);
    }
    $sql = file_get_contents(dirname(__DIR__) . '/database/migrations/001_control_quality.sql');
    if ($sql === false) throw new RuntimeException('Migration file missing.');
    $db->exec($sql);
    echo "Database quality checks updated. Recorded rows unchanged.\n";
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    fwrite(STDERR, "Database checks could not finish. Verify the local password and project import; see docs/final-bug-fixes.md. No recorded rows were changed.\n");
    error_log('Database check failed: ' . get_class($error) . ' [' . $error->getCode() . ']');
    exit(1);
}
