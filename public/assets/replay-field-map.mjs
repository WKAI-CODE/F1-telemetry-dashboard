import { buildMapModel, mapPositionAt } from "./replay-map.mjs";
import { indexAt, GAP_LIMIT } from "./replay-core.mjs";

/** All drivers share the same track and UTC origin; only their own points move them. */
export function buildFieldCar(snapshot, metadata, reference) {
  const locations = snapshot.samples
    .filter((p) => p[0] >= 0)
    .map(([ms, x, y]) => ({ t: ms / 1000, x, y }));
  if (!locations.length) return null;
  let anchor = locations[0],
    since = anchor.t;
  for (let i = 0; i < locations.length; i++) {
    const point = locations[i];
    if (
      Math.hypot(point.x - anchor.x, point.y - anchor.y) > 10 ||
      (i && point.t - locations[i - 1].t > GAP_LIMIT)
    ) {
      anchor = point;
      since = point.t;
    }
    point.stationary_since = since;
  }
  const first = locations[0];
  const moving = locations.find(
    (p) => p.t >= 0 && Math.hypot(p.x - first.x, p.y - first.y) > 20,
  );
  const model = buildMapModel(
    {
      locations,
      pits: metadata.pits,
      race: { circuit_name: "Sepang International Circuit" },
      map_grid_position: metadata.grid_position,
      map_moving_at: moving?.t ?? 0,
    },
    reference,
  );
  return {
    number: snapshot.driver_number,
    model,
    pits: metadata.pits,
    retirement: retirementFrom(snapshot, metadata.result, metadata.race_end_s),
  };
}

export function fieldCarAt(car, t) {
  if (!car || retiredAt(car, t)) return null;
  const point = mapPositionAt(car.model, t);
  if (!point) return null;
  return {
    ...point,
    number: car.number,
    inPit: car.pits.some((p) => t >= p.entry_s && t < p.exit_s),
    stopped:
      t > 60 &&
      t -
        (car.model.locations[Math.max(0, indexAt(car.model.locations, t))]
          ?.stationary_since ?? t) >=
        8,
  };
}

export function pitAt(manifest, number, t) {
  return (
    manifest?.drivers
      ?.find((d) => d.number === number)
      ?.pits.find((p) => t >= p.entry_s && t < p.exit_s) ?? null
  );
}

// A timing-rank change is not proof of an on-track overtake. Show its context.
export function neutralisationContext(control, manifest, events, t) {
  if (!["sc", "vsc"].includes(control.kind)) return null;
  if (control.label === "SC IN THIS LAP")
    return "SC returning · pass control line after SC enters pits";
  const pits = (manifest?.drivers ?? []).filter((d) =>
    pitAt(manifest, d.number, t),
  );
  const lastUnlap = events
    .filter((e) => e.t <= t && /LAPPED CARS MAY NOW OVERTAKE/i.test(e.message))
    .at(-1);
  const deployed = events
    .filter((e) => e.t <= t && /^(SAFETY CAR|VSC) DEPLOYED$/.test(e.message))
    .at(-1);
  if (lastUnlap && lastUnlap.t >= (deployed?.t ?? 0))
    return `SC · authorised unlapping: ${lastUnlap.message.split(":").slice(1).join(":").trim() || "per race control"}`;
  if (pits.length)
    return `${control.kind.toUpperCase()} · ${pits.length} in pit lane · pit cycles can change race order`;
  return `${control.kind.toUpperCase()} · on-track passing restricted; timing ranks may still update`;
}

export function neutralisationIntervals(history, end) {
  const intervals = [];
  let current = null;
  for (const row of history) {
    const kind = ["sc", "vsc"].includes(row.kind) ? row.kind : null;
    if (current && kind !== current.kind) {
      intervals.push({ ...current, end: row.t });
      current = null;
    }
    if (kind && !current && row.t >= 0) current = { kind, start: row.t };
  }
  if (current) intervals.push({ ...current, end });
  return intervals;
}

/** Retrospective display estimate, gated by a confirmed final DNF result. */
export function retirementFrom(snapshot, result, raceEnd) {
  if (!result?.dnf || !Number.isFinite(raceEnd)) return null;
  const rows = snapshot.samples,
    last = rows.at(-1);
  if (!last || last[0] / 1000 < raceEnd - GAP_LIMIT) return null;
  let i = rows.length - 1;
  while (
    i > 0 &&
    Math.hypot(rows[i - 1][1] - last[1], rows[i - 1][2] - last[2]) <= 10
  )
    i--;
  const start = rows[i][0] / 1000;
  if (last[0] / 1000 - start < 30) return null;
  let runStart = start,
    display = null;
  for (let j = i + 1; j < rows.length; j++) {
    if ((rows[j][0] - rows[j - 1][0]) / 1000 > GAP_LIMIT)
      runStart = rows[j][0] / 1000;
    if (rows[j][0] / 1000 - runStart >= 8) {
      display = runStart + 8;
      break;
    }
  }
  if (display === null) return null;
  return {
    stationary_from_s: start,
    display_from_s: display,
    quality: "estimated_from_terminal_stationary_trace",
    confirmed_final_dnf: true,
  };
}
export function retiredAt(car, t) {
  return Boolean(car?.retirement && t >= car.retirement.display_from_s);
}

/** Screen-space callouts; never move the recorded dot to make a label fit. */
export function layoutDriverLabels(dots, width, height, focus = 44) {
  const boxes = [],
    ordered = [...dots].sort(
      (a, b) =>
        Number(b.number === focus) - Number(a.number === focus) ||
        Number(b.number === 44) - Number(a.number === 44) ||
        a.number - b.number,
    );
  const overlap = (a, b) =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  for (const dot of ordered) {
    let best = null;
    for (const radius of [10, 20, 32, 46, 62, 82, 106, 136])
      for (const [dx, dy] of [
        [1, -1],
        [1, 1],
        [-1, -1],
        [-1, 1],
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
      ]) {
        const w = 28,
          h = 12;
        const x = Math.max(
          4,
          Math.min(
            width - w - 4,
            dot.x + dx * radius - (dx < 0 ? w : dx === 0 ? w / 2 : 0),
          ),
        );
        const y = Math.max(
          43,
          Math.min(height - h - 22, dot.y + dy * radius - (dy < 0 ? h : 0)),
        );
        const box = { x, y, w, h },
          cost =
            boxes.reduce((sum, b) => sum + overlap(box, b) * 100, 0) +
            dots.reduce(
              (sum, p) =>
                sum +
                (p.x > x - 3 &&
                p.x < x + w + 3 &&
                p.y > y - 3 &&
                p.y < y + h + 3
                  ? 500
                  : 0),
              0,
            ) +
            Math.hypot(x + w / 2 - dot.x, y + h / 2 - dot.y);
        if (!best || cost < best.cost) best = { ...box, cost };
      }
    boxes.push({
      ...best,
      number: dot.number,
      acronym: dot.acronym,
      colour: dot.colour,
      dotX: dot.x,
      dotY: dot.y,
    });
  }
  return boxes;
}
