import test from "node:test";
import assert from "node:assert/strict";
import {
  indexAt,
  sampleAt,
  locationAt,
  buildBattery,
  batteryAt,
  stateAt,
  clock,
  fieldAt,
} from "../public/assets/replay-core.mjs";

test("lookup never reads a future sample, and stale readings disappear", () => {
  const rows = [
    { t: 1, speed: 0, brake: null },
    { t: 2, speed: 90, brake: false },
  ];
  assert.equal(indexAt(rows, 0), -1);
  assert.equal(sampleAt(rows, 0), null);
  assert.equal(sampleAt(rows, 1).speed, 0);
  assert.equal(sampleAt(rows, 1).brake, null);
  assert.equal(sampleAt(rows, 2).brake, false);
  assert.equal(sampleAt(rows, 4), null);
});
test("position interpolates nearby readings but never bridges a long dropout", () => {
  const rows = [
    { t: 0, x: 0, y: 0 },
    { t: 1, x: 10, y: 20 },
    { t: 5, x: 30, y: 40 },
  ];
  assert.deepEqual(locationAt(rows, 0.5), { x: 5, y: 10, interpolated: true });
  assert.equal(locationAt(rows, 3), null);
  assert.equal(locationAt(rows, -1), null);
});
test("battery charges, deploys and gives identical results after backward seeking", () => {
  const rows = [
    { t: 0, brake: true, throttle: 0, speed: 150 },
    { t: 1, brake: false, throttle: 100, speed: 150 },
    { t: 2, brake: null, throttle: null, speed: 50 },
  ];
  const values = buildBattery(rows);
  assert.ok(Math.abs(values[1] - 66.4) < 1e-9);
  assert.ok(Math.abs(values[2] - 63.6) < 1e-9);
  assert.ok(
    values[1] - values[2] > values[1] - values[0],
    "Deployment drops faster than recovery",
  );
  assert.equal(batteryAt(rows, values, 0.5).mode, "CHARGING");
  const before = batteryAt(rows, values, 1.3);
  batteryAt(rows, values, 2.2);
  batteryAt(rows, values, 0.2);
  assert.deepEqual(batteryAt(rows, values, 1.3), before);
  assert.equal(batteryAt(rows, values, 2.2).mode, "HOLD");
});
test("battery freezes across feed gaps, keeps a reserve and does not charge at standstill", () => {
  const gap = [
    { t: 0, brake: true },
    { t: 10, brake: false, throttle: 100, speed: 120 },
  ];
  assert.deepEqual(buildBattery(gap), [65, 65]);
  assert.equal(batteryAt(gap, [65, 65], 5).value, 65);
  const rows = Array.from({ length: 200 }, (_, t) => ({
    t,
    brake: true,
    speed: 150,
  }));
  assert.equal(buildBattery(rows).at(-1), 100);
  const deploy = Array.from({ length: 200 }, (_, t) => ({
    t,
    brake: false,
    throttle: 100,
    speed: 120,
  }));
  const values = buildBattery(deploy);
  assert.equal(values.at(-1), 15);
  assert.equal(batteryAt(deploy, values, 199).mode, "RESERVE");
  const stationary = Array.from({ length: 20 }, (_, t) => ({
    t,
    brake: true,
    speed: 0,
  }));
  assert.equal(buildBattery(stationary).at(-1), 65);
});
test("compound switches at pit exit and position uses events instead of future lap-end results", () => {
  const data = {
    race: { grid_position: 2 },
    laps: [
      { lap_number: 1, start_s: 0, end_s: 10, tyre_age: 1 },
      { lap_number: 2, start_s: 10, end_s: 20, tyre_age: 4 },
    ],
    stints: [
      { stint_number: 1, first_lap: 1, last_lap: 1, compound: "SOFT" },
      { stint_number: 2, first_lap: 2, last_lap: 2, compound: "MEDIUM" },
    ],
    pits: [{ entry_s: 9, exit_s: 12, switch_s: 12, next_stint_number: 2 }],
    positions: [{ t: 5, position: 3 }],
    sectors: [],
    telemetry: [],
    locations: [],
  };
  assert.equal(stateAt(data, 1).position, 2);
  assert.equal(stateAt(data, 6).position, 3);
  assert.equal(stateAt(data, 11).stint.compound, "SOFT");
  assert.equal(stateAt(data, 11).ageLap.lap_number, 1);
  assert.ok(stateAt(data, 11).pit);
  assert.equal(stateAt(data, 12).stint.compound, "MEDIUM");
  assert.equal(stateAt(data, 12).pit, null);
});
test("clock rounds milliseconds with a carry and distinguishes missing from zero", () => {
  assert.equal(clock(59.9999, true), "1:00.000");
  assert.equal(clock(null, true), "—");
  assert.equal(clock(0, true), "0:00.000");
});
test("field positions follow recorded events, retain duplicate ranks and reveal results only at replay end", () => {
  const field = {
    drivers: [
      {
        number: 44,
        events: [
          { t: -1, position: 2 },
          { t: 5, position: 1 },
        ],
        result: { position: 2, dnf: false },
      },
      {
        number: 3,
        events: [
          { t: -1, position: 1 },
          { t: 6, position: 2 },
        ],
        result: { position: 1, dnf: true },
      },
      {
        number: 4,
        events: [{ t: 20, position: 3 }],
        result: { position: 3, dnf: false },
      },
    ],
  };
  assert.equal(fieldAt(field, 0, 100)[0].number, 3);
  assert.equal(
    fieldAt(field, 0, 100).find((d) => d.number === 4).position,
    null,
  );
  assert.ok(
    fieldAt(field, 5, 100)
      .filter((d) => d.position === 1)
      .every((d) => d.conflict),
  );
  assert.equal(fieldAt(field, 6, 100)[0].number, 44);
  assert.equal(fieldAt(field, 99, 100).find((d) => d.number === 3).status, "");
  assert.equal(fieldAt(field, 100, 100)[0].number, 3);
  assert.equal(fieldAt(field, 100, 100)[0].status, "DNF");
});
