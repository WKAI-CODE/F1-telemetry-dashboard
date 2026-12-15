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
  return { number: snapshot.driver_number, model, pits: metadata.pits };
}

export function fieldCarAt(car, t) {
  if (!car) return null;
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
