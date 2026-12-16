import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  weatherAt,
  pitPhaseAt,
  driverBadge,
} from "../public/assets/replay-context.mjs";
const weather = JSON.parse(
  readFileSync(new URL("../data/weather-11731.json", import.meta.url)),
);
test("weather uses only the latest past sample, keeps units/nulls and becomes unavailable when stale", () => {
  assert.equal(weather.events.length, 254);
  const t = 350,
    s = weatherAt(weather, t);
  assert.ok(s.t <= t);
  assert.ok(s.age_s >= 0 && s.age_s <= 180);
  assert.ok(s.pressure > 900 && s.pressure < 1100);
  assert.equal(weatherAt(weather, -1e9), null);
  assert.equal(weatherAt({ events: [{ t: 0, pressure: null }] }, 200), null);
  assert.equal(
    weatherAt({ events: [{ t: 0, pressure: null }] }, 1).pressure,
    null,
  );
  assert.deepEqual(weatherAt(weather, t), weatherAt(weather, t));
});
test("OUT PIT is a deterministic eight-second exit indication, never a future pit state", () => {
  const pits = [{ entry_s: 10, exit_s: 30 }];
  assert.equal(pitPhaseAt(pits, 9).phase, "ON TRACK");
  assert.equal(pitPhaseAt(pits, 10).phase, "IN PIT");
  assert.equal(pitPhaseAt(pits, 30).phase, "OUT PIT");
  assert.equal(pitPhaseAt(pits, 37.999).phase, "OUT PIT");
  assert.equal(pitPhaseAt(pits, 38).phase, "ON TRACK");
  assert.equal(pitPhaseAt(pits, 15).phase, "IN PIT");
});
test("round driver markers stay centred on source positions and choose readable text", () => {
  for (const [colour, expected] of [
    ["#ffffff", "#10151b"],
    ["#000080", "#ffffff"],
    ["#ffcc00", "#10151b"],
  ]) {
    const dot = { number: 30, acronym: "LAW", colour, x: 200, y: 100 },
      badge = driverBadge(dot, 600, true);
    assert.equal(badge.x, dot.x);
    assert.equal(badge.y, dot.y);
    assert.equal(badge.textColour, expected);
    assert.ok(badge.r >= 7 && badge.r <= 11);
  }
});
