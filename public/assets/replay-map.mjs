import { GAP_LIMIT, indexAt, locationAt, clamp } from "./replay-core.mjs";

/** Closest point on a polyline, including points between feed samples. */
export function nearestOnPath(point, path, withDistance = false) {
  if (!path.length) return null;
  let best = { x: path[0].x, y: path[0].y };
  let bestDistance2 = (point.x - best.x) ** 2 + (point.y - best.y) ** 2;
  let along = 0,
    bestAlong = 0;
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
      if (withDistance) bestAlong = along + f * Math.sqrt(length2);
    }
    if (withDistance) along += Math.sqrt(length2);
  }
  return {
    ...best,
    distance: Math.sqrt(bestDistance2),
    ...(withDistance ? { along: bestAlong } : {}),
  };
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

function trackDistances(track) {
  const distances = [0];
  for (let i = 1; i < track.length; i++)
    distances.push(
      distances.at(-1) +
        Math.hypot(track[i].x - track[i - 1].x, track[i].y - track[i - 1].y),
    );
  return distances;
}
function pointOnTrack(track, distances, value, closed = true) {
  const total = distances.at(-1);
  if (!total) return { ...track[0] };
  const d = closed ? ((value % total) + total) % total : clamp(value, 0, total);
  let i = 1;
  while (i < distances.length - 1 && distances[i] < d) i++;
  const f = (d - distances[i - 1]) / (distances[i] - distances[i - 1] || 1);
  return {
    x: track[i - 1].x + (track[i].x - track[i - 1].x) * f,
    y: track[i - 1].y + (track[i].y - track[i - 1].y) * f,
  };
}

// Monotone cubic interpolation of lane distance reduces sample-to-sample speed
// changes without overshooting corners or moving backwards through pit-lane jitter.
export function routeProgressAt(points, t) {
  const i = Math.max(0, indexAt(points, t)),
    a = points[i],
    b = points[i + 1];
  if (!b || b.t - a.t > GAP_LIMIT) return a.along;
  const dt = b.t - a.t,
    d = (b.along - a.along) / dt;
  if (d <= 0) return a.along;
  const previous = points[i - 1],
    next = points[i + 2];
  const left =
    previous && a.t - previous.t <= GAP_LIMIT
      ? (a.along - previous.along) / (a.t - previous.t)
      : d;
  const right =
    next && next.t - b.t <= GAP_LIMIT
      ? (next.along - b.along) / (next.t - b.t)
      : d;
  const tangent = (v) => (v > 0 ? Math.min(3 * d, (2 * d * v) / (d + v)) : 0);
  const m0 = tangent(left),
    m1 = tangent(right),
    u = clamp((t - a.t) / dt, 0, 1),
    u2 = u * u,
    u3 = u2 * u;
  return clamp(
    (2 * u3 - 3 * u2 + 1) * a.along +
      (u3 - 2 * u2 + u) * dt * m0 +
      (-2 * u3 + 3 * u2) * b.along +
      (u3 - u2) * dt * m1,
    a.along,
    b.along,
  );
}

/** Display geometry only; recorded coordinates and telemetry are never changed. */
export function buildMapModel(data, reference) {
  const track = reference.map((p) => ({ x: p.x, y: p.y }));
  if (track.length > 1) track.push({ ...track[0] });
  const distances = trackDistances(track);
  const xs = track.map((p) => p.x),
    ys = track.map((p) => p.y);
  const extent = Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
  const movingAt =
    data.telemetry?.find((s) => s.speed !== null && s.speed >= 5)?.t ?? 0;
  const joinTime = Math.max(
    movingAt + 1,
    Math.min(movingAt + 25, (data.laps?.[0]?.end_s ?? Infinity) - 1),
  );
  const firstAlong = nearestOnPath(data.locations[0], track, true).along;
  const backOffset = extent * 0.035;
  const opening = {
    movingAt,
    joinTime,
    backOffset,
    startPoint: pointOnTrack(track, distances, -backOffset),
  };
  // The lane starts before the speed-limit timing line, at the final-corner approach.
  const windows = data.pits.map((p) => ({
    ...p,
    start: Math.max(0, p.entry_s - 12),
    end: p.exit_s + 10,
  }));
  let normal = { x: 0, y: 1 },
    extraOffset = 0,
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
    const dx = deltas.reduce((v, p) => v + p.x, 0),
      dy = deltas.reduce((v, p) => v + p.y, 0),
      magnitude = Math.hypot(dx, dy);
    if (magnitude > 0) normal = { x: dx / magnitude, y: dy / magnitude };
    const sourceOffset = deltas.length ? magnitude / deltas.length : 0;
    // Preserve the recorded entry bend. Only the small lane separation is schematic.
    extraOffset = Math.max(0, extent * 0.02 - sourceOffset);
    const lane = data.locations.filter(
      (p) => p.t >= first.start && p.t <= first.end,
    );
    const firstIndex = Math.max(0, indexAt(data.locations, first.start));
    const lastIndex = Math.min(
      data.locations.length - 1,
      indexAt(data.locations, first.end) + 1,
    );
    if (lane.length) {
      const start = nearestOnPath(data.locations[firstIndex], track),
        end = nearestOnPath(data.locations[lastIndex], track);
      pitRoute = smoothLane([
        start,
        ...lane.map((p) => {
          const blend = blendAt(first, p.t);
          return {
            x: p.x + normal.x * extraOffset * blend,
            y: p.y + normal.y * extraOffset * blend,
          };
        }),
        end,
      ]);
    }
  }
  const locations = data.locations.map((p) => {
    const window = windows.find((w) => p.t >= w.start && p.t <= w.end);
    if (window && pitRoute.length) {
      const blend = blendAt(window, p.t);
      const q = nearestOnPath(
        {
          x: p.x + normal.x * extraOffset * blend,
          y: p.y + normal.y * extraOffset * blend,
        },
        pitRoute,
        true,
      );
      return { ...p, x: q.x, y: q.y, pitAlong: q.along };
    }
    const openingActive = p.t < joinTime;
    const q = nearestOnPath(p, track, openingActive);
    if (openingActive) {
      const blend = ease((p.t - movingAt) / (joinTime - movingAt));
      const adjusted = pointOnTrack(
        track,
        distances,
        q.along + (-backOffset - firstAlong) * (1 - blend),
      );
      return { ...p, x: adjusted.x, y: adjusted.y };
    }
    return { ...p, x: q.x, y: q.y };
  });
  const pitDistances = trackDistances(pitRoute);
  const pitProgress = windows.map((window) => {
    const boundaryProgress = (t) => {
      const raw =
        locationAt(data.locations, t) ??
        data.locations[Math.max(0, indexAt(data.locations, t))];
      const onTrack = nearestOnPath(raw, track);
      return nearestOnPath(onTrack, pitRoute, true)?.along ?? 0;
    };
    const startAlong = boundaryProgress(window.start),
      endAlong = boundaryProgress(window.end);
    let maximum = startAlong;
    const points = [{ t: window.start, along: startAlong }];
    for (const p of locations)
      if (
        p.t > window.start &&
        p.t < window.end &&
        Number.isFinite(p.pitAlong)
      ) {
        maximum = Math.min(endAlong, Math.max(maximum, p.pitAlong));
        points.push({ t: p.t, along: maximum });
      }
    points.push({ t: window.end, along: endAlong });
    return { ...window, points };
  });
  return {
    pitDistances,
    pitProgress,
    track,
    pitRoute,
    locations,
    windows,
    opening,
    bounds: [...track, ...pitRoute],
  };
}

export function mapPositionAt(model, t) {
  let point = locationAt(model.locations, t);
  const first = model.locations[0];
  if (!point && first && t >= 0 && t < first.t && first.t <= GAP_LIMIT)
    point = { ...model.opening.startPoint, interpolated: false };
  if (!point) return null;
  const window =
    model.pitRoute.length &&
    model.pitProgress.find((w) => t >= w.start && t <= w.end);
  const q = window
    ? pointOnTrack(
        model.pitRoute,
        model.pitDistances,
        routeProgressAt(window.points, t),
        false,
      )
    : nearestOnPath(point, model.track);
  return { ...point, x: q.x, y: q.y };
}
