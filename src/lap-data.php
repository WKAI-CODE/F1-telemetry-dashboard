<?php
declare(strict_types=1);

function nullableNumber(mixed $value): ?float
{
    return $value === null ? null : (float) $value;
}

function nullableInteger(mixed $value): ?int
{
    return $value === null ? null : (int) $value;
}

function nullableBoolean(mixed $value): ?bool
{
    if ($value === null) return null;
    if (in_array($value, [true, 1, '1', 't', 'true'], true)) return true;
    if (in_array($value, [false, 0, '0', 'f', 'false'], true)) return false;
    throw new UnexpectedValueException('Unexpected database boolean.');
}

/** Fixed first-version race/driver IDs; one shared UTC clock, no interpolation. */
function fetchLap(PDO $db, int $lapNumber): ?array
{
    $db->beginTransaction();
    try {
        $db->exec('SET TRANSACTION READ ONLY');
        $db->exec("SET LOCAL TIME ZONE 'UTC'");
        $query = $db->prepare(<<<'SQL'
SELECT l.*, t.compound, t.is_new,
       r.event_name, r.circuit_name, r.total_laps, r.display_timezone,
       d.full_name, e.car_number, e.team_name,
       to_char(r.replay_start_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS race_start_utc,
       to_char(l.replay_start_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS start_utc,
       to_char(l.replay_end_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS end_utc,
       extract(epoch FROM l.replay_start_utc-r.replay_start_utc) AS start_elapsed_s,
       extract(epoch FROM l.replay_end_utc-r.replay_start_utc) AS end_elapsed_s
FROM f1.laps l
JOIN f1.races r USING (race_id)
JOIN f1.drivers d USING (driver_id)
JOIN f1.race_entries e USING (race_id,driver_id)
JOIN f1.tyre_stints t USING (race_id,driver_id,stint_number)
WHERE l.race_id=1 AND l.driver_id=1 AND l.lap_number=:lap
SQL);
        $query->execute(['lap' => $lapNumber]);
        $row = $query->fetch();
        if ($row === false) {
            $db->commit();
            return null;
        }

        $query = $db->prepare(<<<'SQL'
SELECT to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS date_utc,
       elapsed_s, speed_kmh, rpm, gear, throttle_percent, brake_on,
       throttle_raw, brake_raw, throttle_quality, brake_quality
FROM f1.telemetry_samples
WHERE race_id=1 AND driver_id=1 AND approximate_lap_number=:lap
ORDER BY recorded_at
SQL);
        $query->execute(['lap' => $lapNumber]);
        $telemetry = [];
        foreach ($query->fetchAll() as $sample) {
            $sample['elapsed_s'] = (float) $sample['elapsed_s'];
            foreach (['speed_kmh','rpm','gear','throttle_percent','throttle_raw','brake_raw'] as $field) {
                $sample[$field] = nullableInteger($sample[$field]);
            }
            $sample['brake_on'] = nullableBoolean($sample['brake_on']);
            $telemetry[] = $sample;
        }

        $query = $db->prepare(<<<'SQL'
SELECT to_char(recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS date_utc,
       elapsed_s, x, y, z
FROM f1.location_samples
WHERE race_id=1 AND driver_id=1 AND approximate_lap_number=:lap
ORDER BY recorded_at
SQL);
        $query->execute(['lap' => $lapNumber]);
        $locations = [];
        foreach ($query->fetchAll() as $sample) {
            $sample['elapsed_s'] = (float) $sample['elapsed_s'];
            foreach (['x','y','z'] as $field) $sample[$field] = nullableInteger($sample[$field]);
            $locations[] = $sample;
        }
        $db->commit();

        return [
            'race' => [
                'race_id' => 1, 'event_name' => $row['event_name'],
                'circuit_name' => $row['circuit_name'], 'total_laps' => (int) $row['total_laps'],
                'display_timezone' => $row['display_timezone'], 'start_utc' => $row['race_start_utc'],
            ],
            'driver' => [
                'driver_id' => 1, 'name' => $row['full_name'],
                'car_number' => (int) $row['car_number'], 'team' => $row['team_name'],
            ],
            'lap' => [
                'lap_number' => (int) $row['lap_number'],
                'reported_lap_time_s' => (float) $row['reported_lap_time_s'],
                'position_at_end' => (int) $row['position_at_end'],
                'start_utc' => $row['start_utc'], 'end_utc' => $row['end_utc'],
                'start_elapsed_s' => (float) $row['start_elapsed_s'],
                'end_elapsed_s' => (float) $row['end_elapsed_s'],
                'sector1_recorded_s' => nullableNumber($row['sector1_recorded_s']),
                'sector2_recorded_s' => nullableNumber($row['sector2_recorded_s']),
                'sector3_recorded_s' => nullableNumber($row['sector3_recorded_s']),
                'sector3_calculated_s' => nullableNumber($row['sector3_calculated_s']),
            ],
            'tyres' => [
                'compound' => $row['compound'], 'stint_number' => (int) $row['stint_number'],
                'is_new' => nullableBoolean($row['is_new']),
                'reported_age_lap_end' => (int) $row['reported_tyre_age_lap_end'],
                'state_scope' => 'Reported lap record; live changes will use pit-exit events',
            ],
            'quality' => [
                'boundary' => $row['boundary_quality'], 'sector1' => $row['sector1_quality'],
                'sector3' => $row['sector3_quality'], 'note' => $row['quality_note'],
                'invalid_throttle_samples' => count(array_filter($telemetry, fn($s) => $s['throttle_percent'] === null)),
                'invalid_brake_samples' => count(array_filter($telemetry, fn($s) => $s['brake_on'] === null)),
            ],
            'sample_counts' => ['telemetry' => count($telemetry), 'locations' => count($locations)],
            'telemetry' => $telemetry, 'locations' => $locations,
        ];
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        throw $error;
    }
}
