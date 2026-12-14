import test from "node:test";
import assert from "node:assert/strict";
import {
  nearestOnPath,
  buildMapModel,
  mapPositionAt,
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
