-- Add stricter quality guards to existing imports. No recorded rows are changed.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $control_quality$
BEGIN
    IF current_database() <> 'f1_telemetry' THEN
        RAISE EXCEPTION 'Choose the f1_telemetry project database before applying this migration.';
    END IF;
    IF to_regclass('f1.telemetry_samples') IS NULL THEN
        RAISE EXCEPTION 'Import the project database before applying this migration.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='f1.telemetry_samples'::regclass AND conname='telemetry_throttle_quality_v2') THEN
        ALTER TABLE f1.telemetry_samples ADD CONSTRAINT telemetry_throttle_quality_v2
        CHECK ((throttle_quality='recorded' AND throttle_percent IS NOT NULL AND throttle_raw IS NOT NULL AND throttle_raw=throttle_percent)
            OR (throttle_quality='unavailable_invalid' AND throttle_percent IS NULL)) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='f1.telemetry_samples'::regclass AND conname='telemetry_brake_quality_v2') THEN
        ALTER TABLE f1.telemetry_samples ADD CONSTRAINT telemetry_brake_quality_v2
        CHECK ((brake_quality='recorded' AND brake_on IS NOT NULL AND brake_raw IS NOT NULL AND brake_raw IN (0,100) AND brake_on=(brake_raw=100))
            OR (brake_quality='unavailable_invalid' AND brake_on IS NULL)) NOT VALID;
    END IF;
END;
$control_quality$;
ALTER TABLE f1.telemetry_samples VALIDATE CONSTRAINT telemetry_throttle_quality_v2;
ALTER TABLE f1.telemetry_samples VALIDATE CONSTRAINT telemetry_brake_quality_v2;
COMMIT;
