import { cooldownOptions } from "./replay-experience.mjs";
import { buildMapModel, mapPositionAt, buildCooldown, cooldownAt, applyOpeningMotion, buildSynchronizedOpening, openingPositionAt } from "./replay-map.mjs";
import { indexAt, MAP_GAP_LIMIT as GAP_LIMIT } from "./replay-core.mjs";
import { parkingFraction, pitBoxFor, pitParkingFraction } from "./replay-context.mjs";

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
      pits: metadata.pits.map(pit => ({ ...pit, exit_queue_fraction: metadata.queue_windows?.find(q => q.entry_s === pit.entry_s)?.fraction })),
      race: { circuit_name: "Sepang International Circuit" },
      map_grid_position: metadata.grid_position,
      map_moving_at: moving?.t ?? 0,
      map_pit_fraction: pitBoxFor(metadata.pit_order, snapshot.driver_number)?.fraction,
    },
    reference,
  );
  if (metadata.opening_motion?.driver_number === snapshot.driver_number) applyOpeningMotion(model, metadata.opening_motion);
  model.synchronizedOpening = buildSynchronizedOpening(model, metadata.synchronized_opening);
  const finish = metadata.finish_s ?? metadata.race_end_s;
  return {
    number: snapshot.driver_number,
    finish_s: finish,
    model,
    pits: metadata.pits,
    retirement: model.locations.at(-1)?.unavailable
      ? null
      : retirementFrom(snapshot, metadata.result, metadata.race_end_s, metadata.neutralisation),
    cooldown:
      metadata.result &&
      !metadata.result.dnf &&
      !metadata.result.dns &&
      !metadata.result.dsq &&
      mapPositionAt(model, finish)
        ? buildCooldown(model, finish, {
            parkFraction: pitParkingFraction(metadata.pit_order, snapshot.driver_number, metadata.result.position),
            ...cooldownOptions(snapshot.driver_number),
          })
        : null,
  };
}

export function fieldCarAt(car, t) {
  if (!car || retiredAt(car, t)) return null;
  const returning = car.cooldown && cooldownAt(car.model, car.cooldown, t);
  if (returning) return { ...returning, number: car.number };
  const point = car.retirement && t >= car.retirement.stationary_from_s
    ? mapPositionAt(car.model, car.retirement.stationary_from_s)
    : openingPositionAt(car.model, t);
  if (!point) return null;
  return {
    ...point,
    number: car.number,
    inPit: car.pits.some((p) => t >= p.entry_s && t < p.exit_s),
    ...retirementAppearance(car, t),
    stopped:
      car.retirement && t >= car.retirement.stationary_from_s || t > 60 &&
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
export function retirementFrom(snapshot, result, raceEnd, neutralisation = []) {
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
  const caution = neutralisation?.find(period => period.end > display && ['sc', 'vsc'].includes(period.kind));
  const fadeStart = caution ? Math.max(display, caution.start) : Infinity;
  return {
    stationary_from_s: start,
    confirmed_from_s: display,
    fade_from_s: fadeStart,
    display_from_s: fadeStart + 6,
    fade_duration_s: 6,
    quality: "estimated_from_terminal_stationary_trace",
    confirmed_final_dnf: true,
  };
}
export function retiredAt(car, t) {
  return Boolean(car?.retirement && t >= car.retirement.display_from_s);
}

export function retirementAppearance(car, t) {
  const start = car?.retirement?.fade_from_s ?? Infinity;
  const u = Math.max(0, Math.min(1, (t - start) / 6));
  const eased = u * u * (3 - 2 * u);
  return { retirementScale: 1 - 0.65 * eased, retirementOpacity: 1 - eased };
}
