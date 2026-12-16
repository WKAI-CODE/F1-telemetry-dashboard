<?php
declare(strict_types=1);

require_once __DIR__ . '/lap-data.php';

/** One read-only snapshot. Every elapsed value uses the imported shared UTC origin. */
function fetchReplay(PDO $db): ?array
{
    $db->beginTransaction();
    try {
        $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        $db->exec("SET LOCAL TIME ZONE 'UTC'");
        $race = $db->query(<<<'SQL'
SELECT r.event_name, r.circuit_name, r.event_date, r.total_laps, r.openf1_session_key AS session_key,
       extract(epoch FROM r.replay_end_utc-r.replay_start_utc)::float8 AS duration_s,
       to_char(r.replay_start_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS start_utc,
       d.full_name AS driver, d.abbreviation, e.car_number, e.team_name, e.grid_position, e.finish_position
FROM f1.races r JOIN f1.race_entries e USING(race_id)
JOIN f1.drivers d USING(driver_id)
WHERE r.race_id=1 AND e.driver_id=1
SQL)->fetch();
        if ($race === false) { $db->commit(); return null; }
        foreach (['total_laps','car_number','grid_position','finish_position','session_key'] as $key) $race[$key] = (int) $race[$key];
        $race['duration_s'] = (float) $race['duration_s'];

        // Fixed identifiers are the single reviewed race/driver supported by version one.
        $laps = $db->query(<<<'SQL'
SELECT l.lap_number, l.stint_number,
       extract(epoch FROM l.replay_start_utc-r.replay_start_utc)::float8 AS start_s,
       extract(epoch FROM l.replay_end_utc-r.replay_start_utc)::float8 AS end_s,
       l.reported_lap_time_s::float8 AS lap_time_s, l.position_at_end,
       l.reported_tyre_age_lap_end AS tyre_age,
       l.sector1_recorded_s::float8 AS s1, l.sector2_recorded_s::float8 AS s2,
       l.sector3_recorded_s::float8 AS s3,
       l.sector3_calculated_s::float8 AS s3_calculated, l.sector1_quality, l.sector3_quality
FROM f1.laps l JOIN f1.races r USING(race_id)
WHERE l.race_id=1 AND l.driver_id=1 ORDER BY l.lap_number
SQL)->fetchAll();
        $stints = $db->query("SELECT stint_number, first_lap, last_lap, compound, is_new FROM f1.tyre_stints WHERE race_id=1 AND driver_id=1 ORDER BY stint_number")->fetchAll();
        foreach ($stints as &$stint) $stint['is_new'] = nullableBoolean($stint['is_new']);
        unset($stint);
        $pits = $db->query(<<<'SQL'
SELECT p.stop_number, p.lap_number, p.next_stint_number,
       extract(epoch FROM p.entry_utc-r.replay_start_utc)::float8 AS entry_s,
       extract(epoch FROM p.exit_utc-r.replay_start_utc)::float8 AS exit_s,
       extract(epoch FROM p.proposed_tyre_switch_utc-r.replay_start_utc)::float8 AS switch_s,
       p.reported_lane_time_s::float8 AS lane_s,
       p.reported_stationary_time_s::float8 AS stationary_s
FROM f1.pit_stops p JOIN f1.races r USING(race_id)
WHERE p.race_id=1 AND p.driver_id=1 ORDER BY p.entry_utc
SQL)->fetchAll();
        $positions = $db->query(<<<'SQL'
SELECT extract(epoch FROM p.recorded_at-r.replay_start_utc)::float8 AS t, p.position
FROM f1.position_events p JOIN f1.races r USING(race_id)
WHERE p.race_id=1 AND p.driver_id=1 ORDER BY p.recorded_at
SQL)->fetchAll();
        $sectors = $db->query("SELECT lap_number, sector_number, elapsed_s::float8 AS t, quality FROM f1.sector_events WHERE race_id=1 AND driver_id=1 ORDER BY lap_number,sector_number")->fetchAll();
        $telemetry = $db->query("SELECT elapsed_s::float8 AS t, speed_kmh AS speed, rpm, gear, throttle_percent AS throttle, brake_on AS brake FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1 ORDER BY recorded_at")->fetchAll();
        foreach ($telemetry as &$sample) {
            foreach (['speed','rpm','gear','throttle'] as $key) $sample[$key] = nullableInteger($sample[$key]);
            $sample['brake'] = nullableBoolean($sample['brake']);
        }
        unset($sample);
        $locations = $db->query("SELECT elapsed_s::float8 AS t, x, y, approximate_lap_number AS lap FROM f1.location_samples WHERE race_id=1 AND driver_id=1 ORDER BY recorded_at")->fetchAll();
        if (count($laps) !== $race['total_laps'] || !$telemetry || !$locations || !$stints) {
            throw new RuntimeException('Replay import incomplete.');
        }
        // Packaged position-only snapshot: no extra database import or live API call.
        // Do not mix a different event or clock origin into the replay.
        $field = null;
        $fieldPath = dirname(__DIR__) . '/data/field-11731.json';
        if (is_file($fieldPath)) {
            $snapshot = json_decode(file_get_contents($fieldPath), true, 512, JSON_THROW_ON_ERROR);
            if (($snapshot['session_key'] ?? null) === $race['session_key']
                && ($snapshot['replay_start_utc'] ?? null) === $race['start_utc']) {
                $field = $snapshot;
            }
        }
        $race_control = null;
        $controlPath = dirname(__DIR__) . '/data/race-control-11731.json';
        if (is_file($controlPath)) {
            $snapshot = json_decode(file_get_contents($controlPath), true, 512, JSON_THROW_ON_ERROR);
            if (($snapshot['session_key'] ?? null) === $race['session_key']
                && ($snapshot['replay_start_utc'] ?? null) === $race['start_utc']) {
                $race_control = $snapshot;
            }
        }
        $field_map = null;
        $mapPath = dirname(__DIR__) . '/data/field-map-11731.json';
        if (is_file($mapPath)) {
            $snapshot = json_decode(file_get_contents($mapPath), true, 512, JSON_THROW_ON_ERROR);
            if (($snapshot['session_key'] ?? null) === $race['session_key']
                && ($snapshot['replay_start_utc'] ?? null) === $race['start_utc']) $field_map = $snapshot;
        }
        $weather = null;
        $weatherPath = dirname(__DIR__) . '/data/weather-11731.json';
        if (is_file($weatherPath)) {
            $snapshot = json_decode(file_get_contents($weatherPath), true, 512, JSON_THROW_ON_ERROR);
            if (($snapshot['session_key'] ?? null) === $race['session_key']
                && ($snapshot['replay_start_utc'] ?? null) === $race['start_utc']) $weather = $snapshot;
        }
        $timing = null;
        $opening_motion = null;
        $pit_order = null;
        foreach (['timing' => 'timing-11731.json', 'opening_motion' => 'opening-motion-30.json', 'pit_order' => 'pit-order-11731.json'] as $name => $file) {
            $path = dirname(__DIR__) . '/data/' . $file;
            if (!is_file($path)) continue;
            $snapshot = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
            if (($snapshot['session_key'] ?? null) === $race['session_key']
                && ($snapshot['replay_start_utc'] ?? null) === $race['start_utc']) $$name = $snapshot;
        }
        $db->commit();
        return compact('race','laps','stints','pits','positions','sectors','telemetry','locations','field','race_control','field_map','weather','timing','opening_motion','pit_order');
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        throw $error;
    }
}
