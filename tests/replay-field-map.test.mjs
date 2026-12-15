import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  buildFieldCar,
  fieldCarAt,
  pitAt,
  neutralisationContext,
  neutralisationIntervals,
  retiredAt,
  retirementFrom,
  layoutDriverLabels,
} from "../public/assets/replay-field-map.mjs";
import {
  buildRaceControl,
  raceControlAt,
} from "../public/assets/replay-race-control.mjs";
import { mapPositionAt } from "../public/assets/replay-map.mjs";
import { fieldAt } from "../public/assets/replay-core.mjs";
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const manifest = read("../data/field-map-11731.json"),
  field = read("../data/field-11731.json"),
  control = read("../data/race-control-11731.json");
const reference = read("./fixtures/sepang-map.json").reference;
const history = buildRaceControl(control.events);
test("all 21 additional location snapshots match the session, clock, hashes and strictly increasing recorded timestamps", () => {
  assert.equal(manifest.drivers.length, 22);
  let count = 0;
  for (const meta of manifest.drivers.filter((d) => d.number !== 44)) {
    const buffer = readFileSync(
      new URL(`../data/locations-11731/${meta.number}.json`, import.meta.url),
    );
    const snapshot = JSON.parse(buffer);
    assert.equal(
      createHash("sha256").update(buffer).digest("hex"),
      meta.sha256,
    );
    assert.equal(snapshot.session_key, manifest.session_key);
    assert.equal(snapshot.replay_start_utc, manifest.replay_start_utc);
    assert.equal(snapshot.driver_number, meta.number);
    assert.equal(snapshot.samples.length, meta.rows);
    assert.ok(snapshot.source_rows >= snapshot.samples.length);
    assert.ok(
      snapshot.samples.every(
        (s, i) =>
          s.length === 3 &&
          s.every(Number.isFinite) &&
          (!i || s[0] > snapshot.samples[i - 1][0]),
      ),
    );
    count += snapshot.samples.length;
  }
  assert.equal(count, 150129);
});
test("other cars move independently, can stop without invented retirement times, and seeking is deterministic", () => {
  const metadata = manifest.drivers.find((d) => d.number === 63),
    snapshot = read("../data/locations-11731/63.json");
  const before = JSON.stringify(snapshot),
    car = buildFieldCar(snapshot, metadata, reference);
  const a = fieldCarAt(car, 200),
    b = fieldCarAt(car, 205);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 10);
  assert.deepEqual(fieldCarAt(car, 200), a);
  assert.equal(fieldCarAt(car, -10), null);
  assert.equal(fieldCarAt(car, 5900).stopped, true);
  assert.equal(JSON.stringify(snapshot), before);
});
test("Hamilton safety-car gains coincide with Norris/Leclerc and Piastri pit cycles; recorded order remains intact", () => {
  const at = 1288.9;
  assert.equal(raceControlAt(history, at).kind, "sc");
  assert.ok(pitAt(manifest, 1, at));
  assert.ok(pitAt(manifest, 16, at));
  assert.equal(
    fieldAt(field, 1282.9, 6440.147).find((d) => d.number === 44).position,
    17,
  );
  assert.equal(
    fieldAt(field, at, 6440.147).find((d) => d.number === 44).position,
    15,
  );
  assert.match(
    neutralisationContext(
      raceControlAt(history, at),
      manifest,
      control.events,
      at,
    ),
    /pit cycles/,
  );
  assert.ok(pitAt(manifest, 81, 5179.9));
  assert.equal(
    fieldAt(field, 5179.9, 6440.147).find((d) => d.number === 44).position,
    5,
  );
});
test("unlapping appears only after its instruction, restart context remains distinct, and SC/VSC bands close correctly", () => {
  assert.doesNotMatch(
    neutralisationContext(
      raceControlAt(history, 5400),
      manifest,
      control.events,
      5400,
    ),
    /authorised unlapping/,
  );
  assert.match(
    neutralisationContext(
      raceControlAt(history, 5440),
      manifest,
      control.events,
      5440,
    ),
    /55, 5, 11/,
  );
  assert.match(
    neutralisationContext(
      raceControlAt(history, 5980),
      manifest,
      control.events,
      5980,
    ),
    /control line/,
  );
  assert.equal(
    neutralisationContext(
      raceControlAt(history, 6040),
      manifest,
      control.events,
      6040,
    ),
    null,
  );
  assert.deepEqual(neutralisationIntervals(history, 6440.147), [
    { kind: "sc", start: 1155.886, end: 1635.886 },
    { kind: "vsc", start: 4800.886, end: 5125.886 },
    { kind: "sc", start: 5125.886, end: 6019.886 },
  ]);
});

test("all 71 additional pit visits meet the shared route without a visible jump", () => {
  let joins = 0;
  for (const metadata of manifest.drivers.filter((d) => d.number !== 44)) {
    const snapshot = read(`../data/locations-11731/${metadata.number}.json`);
    const car = buildFieldCar(snapshot, metadata, reference);
    for (const window of car.model.windows)
      for (const t of [window.start, window.end]) {
        const a = mapPositionAt(car.model, t - 0.001),
          b = mapPositionAt(car.model, t + 0.001);
        if (a && b)
          assert.ok(
            Math.hypot(a.x - b.x, a.y - b.y) < 55,
            `Continuous join for driver ${metadata.number}`,
          );
        joins++;
      }
  }
  assert.equal(joins, 142);
});

test("confirmed DNF cars disappear at a labelled estimate, and rewind restores them without mistaking grid waits", () => {
  for (const [number, expected] of [
    [77, 1144.023],
    [23, 4801.786],
    [63, 5761.147],
  ]) {
    const metadata = {
      ...manifest.drivers.find((d) => d.number === number),
      result: field.drivers.find((d) => d.number === number).result,
      race_end_s: 6440.147,
    };
    const snapshot = read(`../data/locations-11731/${number}.json`),
      car = buildFieldCar(snapshot, metadata, reference);
    assert.ok(Math.abs(car.retirement.display_from_s - expected) < 1e-6);
    assert.equal(
      car.retirement.quality,
      "estimated_from_terminal_stationary_trace",
    );
    assert.equal(retiredAt(car, expected - 0.1), false);
    assert.equal(retiredAt(car, expected + 0.1), true);
    assert.equal(fieldCarAt(car, expected + 0.1), null);
    assert.ok(fieldCarAt(car, 350), "A temporary early stop is not retirement");
    assert.equal(retiredAt(car, 350), false);
    assert.equal(retirementFrom(snapshot, { dnf: false }, 6440.147), null);
    assert.equal(
      retirementFrom(snapshot, { dnf: true }, 10000),
      null,
      "A truncated feed is not confirmation of a terminal stop",
    );
  }
});
test("packed driver labels stay inside the canvas without overlapping or moving any dot", () => {
  const dots = field.drivers.map((d, i) => ({
    ...d,
    x: 240 + i * 0.7,
    y: 170,
  }));
  const before = JSON.stringify(dots),
    labels = layoutDriverLabels(dots, 520, 300);
  assert.equal(labels.length, 22);
  assert.equal(labels[0].number, 44);
  for (const a of labels) {
    assert.ok(a.x >= 0 && a.y >= 43 && a.x + a.w <= 520 && a.y + a.h <= 300);
    for (const b of labels)
      if (a.number !== b.number)
        assert.ok(
          a.x + a.w <= b.x ||
            b.x + b.w <= a.x ||
            a.y + a.h <= b.y ||
            b.y + b.h <= a.y,
          "Labels do not cover one another",
        );
  }
  assert.equal(JSON.stringify(dots), before);
});
