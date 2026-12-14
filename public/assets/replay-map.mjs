import { GAP_LIMIT, indexAt, locationAt, clamp } from "./replay-core.mjs";

/** Closest point on a polyline, including points between feed samples. */
export function nearestOnPath(point, path) {
  if (!path.length) return null;
  let best = { x: path[0].x, y: path[0].y };
  let bestDistance2 = (point.x - best.x) ** 2 + (point.y - best.y) ** 2;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const dx = b.x - a.x,
      dy = b.y - a.y,
      length2 = dx * dx + dy * dy;
    const f = length2
      ? clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / length2, 0, 1)
      : 0;
    const x = a.x + f * dx,
      y = a.y + f * dy;
    const distance2 = (point.x - x) ** 2 + (point.y - y) ** 2;
    if (distance2 < bestDistance2) {
      best = { x, y };
      bestDistance2 = distance2;
    }
  }
  return { ...best, distance: Math.sqrt(bestDistance2) };
}

const ease = (f) => {
  const x = clamp(f, 0, 1);
  return x * x * (3 - 2 * x);
};
function blendAt(window, t) {
  if (t < window.entry_s)
    return ease((t - window.start) / (window.entry_s - window.start));
  if (t > window.exit_s)
    return ease((window.end - t) / (window.end - window.exit_s));
  return 1;
}

// Round the display lane's corners while preserving its exact track joins.
function smoothLane(points) {
  let path = points;
  for (let pass = 0; pass < 2; pass++) {
    const next = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(path.at(-1));
    path = next;
  }
  return path;
}

/**
 * Display geometry only. Raw API locations, sample times and telemetry are not
 * modified. Centreline alignment avoids showing feed offsets as pit starts or
 * off-track excursions. Pit separation is schematic, not a surveyed distance.
 */
export function buildMapModel(data, reference) {
  const track = reference.map((p) => ({ x: p.x, y: p.y }));
  if (track.length > 1) track.push({ ...track[0] });
  const windows = data.pits.map((p) => ({
    ...p,
    start: Math.max(0, p.entry_s - 3),
    end: p.exit_s + 8,
  }));
  let normal = { x: 0, y: 1 },
    offset = 0,
    pitRoute = [];
  const first = windows[0];
  if (first && track.length > 1) {
    const middle = data.locations.filter(
      (p) => p.t >= first.entry_s + 4 && p.t <= first.exit_s - 4,
    );
    const deltas = middle.map((p) => {
      const q = nearestOnPath(p, track);
      return { x: p.x - q.x, y: p.y - q.y };
    });
    const dx = deltas.reduce((s, p) => s + p.x, 0),
      dy = deltas.reduce((s, p) => s + p.y, 0);
    const magnitude = Math.hypot(dx, dy);
    if (magnitude > 0) normal = { x: dx / magnitude, y: dy / magnitude };
    const xs = track.map((p) => p.x),
      ys = track.map((p) => p.y);
    const extent = Math.max(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    );
    const sourceOffset = deltas.length ? magnitude / deltas.length : 0;
    offset = Math.max(sourceOffset, extent * 0.04);
    const lane = data.locations.filter(
      (p) => p.t >= first.start && p.t <= first.end,
    );
    const firstIndex = Math.max(0, indexAt(data.locations, first.start));
    const lastIndex = Math.min(
      data.locations.length - 1,
      indexAt(data.locations, first.end) + 1,
    );
    if (lane.length) {
      const start = nearestOnPath(data.locations[firstIndex], track);
      const end = nearestOnPath(data.locations[lastIndex], track);
      pitRoute = [
        start,
        ...lane.map((p) => {
          const q = nearestOnPath(p, track),
            blend = blendAt(first, p.t);
          return {
            x: q.x + normal.x * offset * blend,
            y: q.y + normal.y * offset * blend,
          };
        }),
        end,
      ];
      pitRoute = smoothLane(pitRoute);
    }
  }
  const locations = data.locations.map((p) => {
    const q = nearestOnPath(p, track);
    const window = windows.find((w) => p.t >= w.start && p.t <= w.end);
    if (!window || !pitRoute.length) return { ...p, x: q.x, y: q.y };
    const blend = blendAt(window, p.t);
    const routePoint = nearestOnPath(
      {
        x: q.x + normal.x * offset * blend,
        y: q.y + normal.y * offset * blend,
      },
      pitRoute,
    );
    return { ...p, x: routePoint.x, y: routePoint.y };
  });
  return {
    track,
    pitRoute,
    locations,
    windows,
    bounds: [...track, ...pitRoute],
  };
}

export function mapPositionAt(model, t) {
  let point = locationAt(model.locations, t);
  // A short opening feed delay must not hide the starting dot. This is an
  // approximate display anchor; no future telemetry value is shown early.
  const first = model.locations[0];
  if (!point && first && t >= 0 && t < first.t && first.t <= GAP_LIMIT)
    point = { ...first, interpolated: false };
  if (!point) return null;
  const inRoute =
    model.pitRoute.length &&
    model.windows.some((w) => t >= w.start && t <= w.end);
  const aligned = nearestOnPath(point, inRoute ? model.pitRoute : model.track);
  return { ...point, x: aligned.x, y: aligned.y };
}
