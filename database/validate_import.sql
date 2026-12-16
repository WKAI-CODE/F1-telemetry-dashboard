-- Read-only checks on the reviewed Hamilton dataset (race_id=1, driver_id=1).
DO $validation$
BEGIN
    IF (SELECT count(*) FROM f1.races WHERE race_id=1 AND openf1_meeting_key=1308 AND openf1_session_key=11731) <> 1
       OR (SELECT count(*) FROM f1.drivers WHERE driver_id=1 AND abbreviation='HAM') <> 1 THEN
        RAISE EXCEPTION 'Race/driver identifiers conflict with this import';
    END IF;
    IF (SELECT count(*) FROM f1.laps WHERE race_id=1 AND driver_id=1) <> 55
       OR (SELECT sum(reported_lap_time_s) FROM f1.laps WHERE race_id=1 AND driver_id=1) IS DISTINCT FROM 6439.727::numeric THEN
        RAISE EXCEPTION 'Expected 55 laps with total reported duration 6439.727 seconds';
    END IF;
    IF (SELECT count(*) FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1) <> 24017
       OR (SELECT count(*) FROM f1.location_samples WHERE race_id=1 AND driver_id=1) <> 24404 THEN
        RAISE EXCEPTION 'Sample counts do not match the reviewed source';
    END IF;
    IF (SELECT count(*) FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1 AND throttle_percent IS NULL) <> 43
       OR (SELECT count(*) FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1 AND brake_on IS NULL) <> 70
       OR (SELECT count(*) FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1 AND (throttle_percent IS NULL OR brake_on IS NULL)) <> 70 THEN
        RAISE EXCEPTION 'Invalid controls have not been preserved correctly';
    END IF;
    IF EXISTS (SELECT 1 FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1
        AND ((throttle_quality='recorded' AND throttle_raw IS NULL)
          OR (brake_quality='recorded' AND brake_raw IS NULL))) THEN
        RAISE EXCEPTION 'Recorded control readings must retain non-NULL raw values';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM f1.laps WHERE race_id=1 AND driver_id=1 AND lap_number=2
        AND sector3_recorded_s IS NULL AND sector3_calculated_s=145.264)
       OR NOT EXISTS (SELECT 1 FROM f1.laps WHERE race_id=1 AND driver_id=1 AND lap_number=1 AND sector1_quality='provider_only') THEN
        RAISE EXCEPTION 'Missing/calculated/provider-only sector labels are incorrect';
    END IF;
    IF (SELECT count(*) FROM f1.tyre_stints WHERE race_id=1 AND driver_id=1) <> 3
       OR NOT EXISTS (SELECT 1 FROM f1.tyre_stints WHERE race_id=1 AND driver_id=1 AND stint_number=1 AND first_lap=1 AND last_lap=31 AND compound='SOFT' AND is_new)
       OR NOT EXISTS (SELECT 1 FROM f1.tyre_stints WHERE race_id=1 AND driver_id=1 AND stint_number=2 AND first_lap=32 AND last_lap=43 AND compound='MEDIUM' AND NOT is_new AND prior_age_calculated_laps=3)
       OR NOT EXISTS (SELECT 1 FROM f1.tyre_stints WHERE race_id=1 AND driver_id=1 AND stint_number=3 AND first_lap=44 AND last_lap=55 AND compound='SOFT' AND NOT is_new AND prior_age_calculated_laps=3) THEN
        RAISE EXCEPTION 'Reviewed tyre stint boundaries do not match';
    END IF;
    IF (SELECT array_agg(lap_number ORDER BY stop_number) FROM f1.pit_stops WHERE race_id=1 AND driver_id=1) IS DISTINCT FROM ARRAY[31,43]::smallint[]
       OR EXISTS (SELECT 1 FROM f1.pit_stops WHERE race_id=1 AND driver_id=1 AND exact_fitting_time_known) THEN
        RAISE EXCEPTION 'Pit-stop records do not match the reviewed treatment';
    END IF;
    IF (SELECT count(*) FROM f1.sector_events WHERE race_id=1 AND driver_id=1) <> 165
       OR (SELECT count(*) FROM f1.position_events WHERE race_id=1 AND driver_id=1) <> 47
       OR NOT EXISTS (SELECT 1 FROM f1.position_events WHERE race_id=1 AND driver_id=1 AND before_replay_start AND position=2) THEN
        RAISE EXCEPTION 'Sector or position events are incomplete';
    END IF;
    IF EXISTS (
        SELECT 1 FROM f1.laps l JOIN f1.tyre_stints t USING (race_id,driver_id,stint_number)
        WHERE l.race_id=1 AND l.driver_id=1
          AND (l.lap_number NOT BETWEEN t.first_lap AND t.last_lap
               OR l.reported_tyre_age_lap_end <> t.reported_age_first_lap_end + l.lap_number - t.first_lap)
    ) THEN RAISE EXCEPTION 'Lap tyre age or stint assignment is inconsistent'; END IF;
    IF EXISTS (
        SELECT 1 FROM f1.telemetry_samples t JOIN f1.laps l
        ON (t.race_id,t.driver_id,t.approximate_lap_number)=(l.race_id,l.driver_id,l.lap_number)
        WHERE t.race_id=1 AND t.driver_id=1 AND (t.recorded_at<l.replay_start_utc OR t.recorded_at>=l.replay_end_utc)
    ) OR EXISTS (
        SELECT 1 FROM f1.location_samples t JOIN f1.laps l
        ON (t.race_id,t.driver_id,t.approximate_lap_number)=(l.race_id,l.driver_id,l.lap_number)
        WHERE t.race_id=1 AND t.driver_id=1 AND (t.recorded_at<l.replay_start_utc OR t.recorded_at>=l.replay_end_utc)
    ) THEN RAISE EXCEPTION 'A sample falls outside its approximate UTC lap window'; END IF;
    IF (SELECT count(DISTINCT approximate_lap_number) FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1) <> 55
       OR (SELECT count(DISTINCT approximate_lap_number) FROM f1.location_samples WHERE race_id=1 AND driver_id=1) <> 55 THEN
        RAISE EXCEPTION 'Samples do not cover every lap';
    END IF;
    IF EXISTS (
       SELECT 1 FROM (SELECT replay_start_utc,lag(replay_end_utc) OVER (ORDER BY lap_number) AS previous_end
                      FROM f1.laps WHERE race_id=1 AND driver_id=1) q
       WHERE previous_end IS NOT NULL AND previous_end<>replay_start_utc
    ) THEN RAISE EXCEPTION 'UTC lap windows are not continuous'; END IF;
END;
$validation$;

SELECT 'laps' AS table_name, count(*) AS actual_rows, 55 AS expected_rows FROM f1.laps WHERE race_id=1 AND driver_id=1
UNION ALL SELECT 'telemetry_samples',count(*),24017 FROM f1.telemetry_samples WHERE race_id=1 AND driver_id=1
UNION ALL SELECT 'location_samples',count(*),24404 FROM f1.location_samples WHERE race_id=1 AND driver_id=1
UNION ALL SELECT 'tyre_stints',count(*),3 FROM f1.tyre_stints WHERE race_id=1 AND driver_id=1
UNION ALL SELECT 'pit_stops',count(*),2 FROM f1.pit_stops WHERE race_id=1 AND driver_id=1
UNION ALL SELECT 'sector_events',count(*),165 FROM f1.sector_events WHERE race_id=1 AND driver_id=1
UNION ALL SELECT 'position_events',count(*),47 FROM f1.position_events WHERE race_id=1 AND driver_id=1;
