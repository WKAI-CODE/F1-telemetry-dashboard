import test from "node:test";
import { readFileSync } from "node:fs";
import { locationAt as locationAtForTest } from "../public/assets/replay-core.mjs";
import assert from "node:assert/strict";
import {
  nearestOnPath,
  buildMapModel,
  mapPositionAt,
  routeProgressAt,
  buildCooldown,
  cooldownAt,
} from "../public/assets/replay-map.mjs";

const track = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];
test("projection uses continuous track segments rather than snapping to sample points", () => {
  assert.deepEqual(
    nearestOnPath({ x: 25, y: 8 }, [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]),
    { x: 25, y: 0, distance: 8 },
  );
  assert.equal(nearestOnPath({ x: 1, y: 2 }, []), null);
});
test("pit distance interpolation is monotone, holds stops and does not interpolate long gaps", () => {
  const points = [
    { t: 0, along: 0 },
    { t: 1, along: 10 },
    { t: 2, along: 10 },
    { t: 3, along: 40 },
    { t: 8, along: 60 },
  ];
  let previous = 0;
  for (let t = 0; t <= 3; t += 0.02) {
    const s = routeProgressAt(points, t);
    assert.ok(s >= previous - 1e-9);
    previous = s;
  }
  assert.equal(routeProgressAt(points, 1.5), 10);
  assert.equal(routeProgressAt(points, 5), 40);
});
test("the opening map anchor is on the circuit and raw coordinates are unchanged", () => {
  const data = {
    pits: [],
    locations: [
      { t: 0.1, x: 20, y: 6 },
      { t: 0.4, x: 30, y: 7 },
      { t: 4, x: 40, y: 8 },
    ],
  };
  const before = JSON.stringify(data);
  const model = buildMapModel(data, track);
  assert.equal(nearestOnPath(mapPositionAt(model, 0), model.track).distance, 0);
  assert.equal(
    nearestOnPath(mapPositionAt(model, 0.2), model.track).distance,
    0,
  );
  assert.equal(
    mapPositionAt(model, 3.5).feedHeld,
    true,
    "Longer map gaps hold a clearly marked last position briefly",
  );
  assert.equal(JSON.stringify(data), before);
});
test("the grid anchor is behind the start marker, holds while stopped and rejoins the feed", () => {
  const reference = [
    { x: 50, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
    { x: 0, y: 0 },
  ];
  const locations = Array.from({ length: 145 }, (_, i) => ({
    t: 0.1 + i * 0.2,
    x: 60 + Math.max(0, Math.min(10, (0.1 + i * 0.2 - 1) * 0.4)),
    y: 5,
  }));
  const data = {
    pits: [],
    locations,
    telemetry: [
      { t: 0, speed: 0 },
      { t: 1, speed: 5 },
    ],
    laps: [{ end_s: 100 }],
  };
  const before = JSON.stringify(data),
    model = buildMapModel(data, reference);
  const start = mapPositionAt(model, 0),
    waiting = mapPositionAt(model, 0.5);
  assert.ok(
    start.x < reference[0].x,
    "Behind the line in the forward +X direction",
  );
  assert.ok(
    Math.hypot(start.x - waiting.x, start.y - waiting.y) < 1e-8,
    "No movement while the opening feed is stationary",
  );
  const time = 27,
    raw = locationAtForTest(locations, time),
    expected = nearestOnPath(raw, model.track),
    actual = mapPositionAt(model, time);
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y) < 1e-6,
    "Initial correction is gone after the opening blend",
  );
  assert.equal(JSON.stringify(data), before);
});
test("the pit route has track joins and the display dot follows its visible line", () => {
  const locations = Array.from({ length: 100 }, (_, i) => ({
    t: i * 0.2,
    x: 10 + i * 0.7,
    y: 5,
  }));
  const data = { pits: [{ entry_s: 5, exit_s: 10 }], locations };
  const model = buildMapModel(data, track);
  assert.ok(model.pitRoute.length > 2);
  assert.ok(nearestOnPath(model.pitRoute[0], model.track).distance < 1e-8);
  assert.ok(nearestOnPath(model.pitRoute.at(-1), model.track).distance < 1e-8);
  for (const t of [5, 7.23, 10, 15])
    assert.ok(
      nearestOnPath(mapPositionAt(model, t), model.pitRoute).distance < 1e-8,
    );
  assert.ok(
    nearestOnPath(mapPositionAt(model, 7), model.track).distance > 0,
    "The pit lane is distinct from the racing line",
  );
});
test("each pit visit keeps its own entry/exit progress instead of jumping to shared route endpoints", () => {
  const locations = Array.from({ length: 301 }, (_, i) => {
    const t = i * 0.2;
    return {
      t,
      x:
        t <= 20
          ? 5 + 4 * t
          : t < 28
            ? 85 - (55 * (t - 20)) / 8
            : 30 + (55 * (t - 28)) / 27,
      y: 5,
    };
  });
  const data = {
    locations,
    pits: [
      { entry_s: 5, exit_s: 10 },
      { entry_s: 40, exit_s: 45 },
    ],
  };
  const model = buildMapModel(data, track);
  for (const t of [28, 55]) {
    const a = mapPositionAt(model, t - 0.001),
      b = mapPositionAt(model, t + 0.001);
    assert.ok(
      Math.hypot(a.x - b.x, a.y - b.y) < 8,
      "Second visit must meet its current track position",
    );
  }
});

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/sepang-map.json", import.meta.url)),
);
test("Sepang pit lane wraps outside T15 on the paddock side and joins smoothly on both visits", () => {
  const before = JSON.stringify(fixture),
    model = buildMapModel(fixture, fixture.reference);
  assert.equal(model.calibratedPit, true);
  const origin = model.track[0],
    next = model.track[1];
  const len = Math.hypot(next.x - origin.x, next.y - origin.y),
    normal = { x: -(next.y - origin.y) / len, y: (next.x - origin.x) / len };
  for (const p of model.pitRoute.slice(41, 80)) {
    const inward = (p.x - origin.x) * normal.x + (p.y - origin.y) * normal.y;
    assert.ok(
      inward < -350 && inward > -550,
      "Lane runs on the paddock side, outside the main straight",
    );
    assert.ok(
      nearestOnPath(p, model.track).distance > 350,
      "Visible separation from both racing straights",
    );
  }
  const cross = (a, b, c) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 1; i < model.pitRoute.length; i++)
    for (let j = 1; j < model.track.length; j++) {
      const a = model.pitRoute[i - 1],
        b = model.pitRoute[i],
        c = model.track[j - 1],
        d = model.track[j];
      assert.ok(
        !(
          cross(a, b, c) * cross(a, b, d) < -1e-6 &&
          cross(c, d, a) * cross(c, d, b) < -1e-6
        ),
        "Pit route never cuts across a racing segment",
      );
    }
  for (const w of model.windows) {
    for (const t of [w.start, w.end]) {
      const a = mapPositionAt(model, t - 0.001),
        b = mapPositionAt(model, t + 0.001);
      assert.ok(
        Math.hypot(a.x - b.x, a.y - b.y) < 10,
        "No jump at a route join",
      );
    }
    assert.ok(w.start < w.entry_s && w.end > w.exit_s);
  }
  assert.equal(JSON.stringify(fixture), before);
});
test("post-race animation follows a cooldown lap, eases into the pit lane and stays parked", () => {
  const model = buildMapModel(fixture, fixture.reference),
    c = buildCooldown(model, fixture.race.duration_s);
  assert.equal(
    cooldownAt(model, c, c.raceEnd),
    null,
    "Recorded race owns its final instant",
  );
  assert.ok(
    c.roadDistance > model.distances.at(-1) * 0.8,
    "A full circuit return, not a shortcut to the garage",
  );
  const last = mapPositionAt(model, c.raceEnd),
    first = cooldownAt(model, c, c.raceEnd + 0.001);
  assert.ok(Math.hypot(first.x - last.x, first.y - last.y) < 1);
  const entry = c.raceEnd + c.roadSeconds;
  const a = cooldownAt(model, c, entry - 0.001),
    b = cooldownAt(model, c, entry + 0.001);
  assert.ok(
    Math.hypot(a.x - b.x, a.y - b.y) < 1,
    "Track and pit motion meet without teleporting",
  );
  assert.equal(a.inPit, false);
  assert.equal(b.inPit, true);
  for (const t of [entry + 10, c.end - 1])
    assert.ok(
      nearestOnPath(cooldownAt(model, c, t), model.pitRoute).distance < 1e-6,
    );
  const parked = cooldownAt(model, c, c.end);
  assert.equal(parked.phase, "PARKED");
  assert.deepEqual(cooldownAt(model, c, c.end + 100), parked);
  const almost = cooldownAt(model, c, c.end - 0.1);
  assert.ok(
    Math.hypot(almost.x - parked.x, almost.y - parked.y) < 1,
    "The return decelerates to a stop",
  );
  assert.equal(fixture.pits.length, 2, "Cooldown is not a third recorded stop");
});

test("on-track interpolation follows a corner and wraps the start line without cutting chords", () => {
  const model = {
    track: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
      { x: 0, y: 0 },
    ],
    distances: [0, 100, 200, 300, 400],
    pitRoute: [],
    pitProgress: [],
    opening: { startPoint: { x: 0, y: 0 } },
    locations: [
      { t: 1, x: 100, y: 80, trackAlong: 180 },
      { t: 2, x: 80, y: 100, trackAlong: 220 },
    ],
  };
  const corner = mapPositionAt(model, 1.5);
  assert.equal(corner.x, 100);
  assert.equal(corner.y, 100);
  model.locations = [
    { t: 1, x: 0, y: 5, trackAlong: 395 },
    { t: 2, x: 5, y: 0, trackAlong: 5 },
  ];
  const crossing = mapPositionAt(model, 1.5);
  assert.equal(crossing.x, 0);
  assert.equal(crossing.y, 0);
});
