import test from "node:test";
import { locationAt as locationAtForTest } from "../public/assets/replay-core.mjs";
import assert from "node:assert/strict";
import {
  nearestOnPath,
  buildMapModel,
  mapPositionAt,
  routeProgressAt,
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
    mapPositionAt(model, 2.5),
    null,
    "Long feed gaps stay unavailable",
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
