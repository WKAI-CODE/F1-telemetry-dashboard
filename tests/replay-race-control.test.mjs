import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRaceControl,
  raceControlAt,
} from "../public/assets/replay-race-control.mjs";
const event = (t, message, flag = null, scope = null, sector = null) => ({
  t,
  message,
  flag,
  scope,
  sector,
  date_utc: "test",
});

test("unknown data stays unknown; pit-exit and driver flags do not imply track clear", () => {
  assert.equal(raceControlAt([], 0).kind, "unknown");
  const h = buildRaceControl([
    event(0, "GREEN LIGHT - PIT EXIT OPEN", "GREEN", "Track"),
    event(1, "BLUE FLAG FOR CAR 44", "BLUE", "Driver"),
  ]);
  assert.equal(raceControlAt(h, 5).kind, "unknown");
});
test("local cautions remain active until the matching marshal sector clears", () => {
  const h = buildRaceControl([
    event(0, "SESSION STARTED"),
    event(1, "DOUBLE YELLOW IN TRACK SECTOR 7", "DOUBLE YELLOW", "Sector", 7),
    event(2, "CLEAR IN TRACK SECTOR 8", "CLEAR", "Sector", 8),
    event(3, "CLEAR IN TRACK SECTOR 7", "CLEAR", "Sector", 7),
  ]);
  assert.equal(raceControlAt(h, 0.5).kind, "clear");
  assert.equal(raceControlAt(h, 2.5).label, "LOCAL YELLOW");
  assert.match(raceControlAt(h, 2.5).detail, /7/);
  assert.equal(raceControlAt(h, 3).kind, "clear");
});
test("safety car and return announcements survive local clears until a recorded release", () => {
  const h = buildRaceControl([
    event(0, "SESSION STARTED"),
    event(10, "SAFETY CAR DEPLOYED"),
    event(11, "CLEAR IN TRACK SECTOR 3", "CLEAR", "Sector", 3),
    event(12, "SAFETY CAR IN THIS LAP"),
    event(13, "SAFETY CAR LIGHTS OFF"),
    event(15, "TRACK CLEAR", "CLEAR", "Track"),
  ]);
  assert.equal(raceControlAt(h, 11.5).label, "SAFETY CAR");
  assert.equal(raceControlAt(h, 14).label, "SC IN THIS LAP");
  assert.equal(raceControlAt(h, 15).kind, "clear");
  assert.equal(
    raceControlAt(h, 11.5).label,
    "SAFETY CAR",
    "Backward seeking restores the same state",
  );
});
test("VSC can transition to SC; red flags and chequered flags take priority", () => {
  const h = buildRaceControl([
    event(0, "SESSION STARTED"),
    event(1, "VSC DEPLOYED"),
    event(2, "VSC ENDING"),
    event(3, "SAFETY CAR DEPLOYED"),
    event(4, "RED FLAG", "RED", "Track"),
    event(5, "TRACK CLEAR", "CLEAR", "Track"),
    event(6, "CHEQUERED FLAG", "CHEQUERED", "Track"),
  ]);
  assert.equal(raceControlAt(h, 1).kind, "vsc");
  assert.equal(raceControlAt(h, 2).label, "VSC ENDING");
  assert.equal(raceControlAt(h, 3).kind, "sc");
  assert.equal(raceControlAt(h, 4).kind, "red");
  assert.equal(raceControlAt(h, 5).kind, "clear");
  assert.equal(raceControlAt(h, 6).kind, "chequered");
});
