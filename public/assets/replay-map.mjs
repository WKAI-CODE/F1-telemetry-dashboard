import { buildPitTravel, pitTravelAt, buildTravelSegment, travelAt } from './replay-motion.mjs';
import { MAP_GAP_LIMIT as GAP_LIMIT, indexAt, locationAt, clamp } from "./replay-core.mjs";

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
  let low = 1,
    high = distances.length - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (distances[mid] < d) low = mid + 1;
    else high = mid;
  }
  const i = low;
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

// Sepang's pit lane wraps around the OUTSIDE of Turn 15, then runs on
// the paddock side of the main straight. The gap between the racing
// straights is the grandstand area, not the pit lane.
// Use the straight's own coordinate frame so noisy pit samples cannot draw a
// second racing line, cross S1/S3, or send the dot outside the final corner.
function sepangLane(track, extent) {
  const origin = track[0],
    next = track[1];
  const length = Math.hypot(next.x - origin.x, next.y - origin.y);
  const forward = {
    x: (next.x - origin.x) / length,
    y: (next.y - origin.y) / length,
  };
  const inward = { x: -forward.y, y: forward.x };
  const unit = extent / 11551;
  const local = (s, n) => ({
    x: origin.x + unit * (forward.x * s + inward.x * n),
    y: origin.y + unit * (forward.y * s + inward.y * n),
  });
  const entry = nearestOnPath(local(-4100, 550), track);
  const exit = nearestOnPath(local(5150, 0), track);
  const entryAlong = nearestOnPath(entry, track, true).along;
  const distances = trackDistances(track);
  const ahead = pointOnTrack(track, distances, entryAlong + 50);
  const tangentLength = Math.hypot(ahead.x - entry.x, ahead.y - entry.y);
  const controls = [
    entry,
    {
      x:
        entry.x +
        (((ahead.x - entry.x) * 750 + (ahead.y - entry.y) * 100) * unit) /
          tangentLength,
      y:
        entry.y +
        (((ahead.y - entry.y) * 750 - (ahead.x - entry.x) * 100) * unit) /
          tangentLength,
    },
    local(-4400, -440),
    local(-3400, -440),
  ];
  const bezier = (p, count = 40) =>
    Array.from({ length: count + 1 }, (_, i) => {
      const t = i / count,
        v = 1 - t;
      return {
        x:
          v ** 3 * p[0].x +
          3 * v * v * t * p[1].x +
          3 * v * t * t * p[2].x +
          t ** 3 * p[3].x,
        y:
          v ** 3 * p[0].y +
          3 * v * v * t * p[1].y +
          3 * v * t * t * p[2].y +
          t ** 3 * p[3].y,
      };
    });
  const route = [
    ...bezier(controls),
    ...bezier([
      local(-3400, -440),
      local(-1000, -440),
      local(1400, -440),
      local(3800, -440),
    ]).slice(1),
    ...bezier([
      local(3800, -440),
      local(4450, -350),
      {
        x: exit.x - forward.x * 350 * unit - inward.x * 90 * unit,
        y: exit.y - forward.y * 350 * unit - inward.y * 90 * unit,
      },
      exit,
    ]).slice(1),
  ];
  return {
    route,
    garage: nearestOnPath(local(650, -440), route),
    label: local(2300, -440),
  };
}

// Find the instant the recorded racing line reaches a display route join.
function findJoinTime(locations, track, distances, join, low, high) {
  const target = nearestOnPath(join, track, true).along,
    total = distances.at(-1);
  const difference = (along) =>
    ((along - target + total * 1.5) % total) - total / 2;
  const candidates = locations.filter((p) => p.t >= low && p.t <= high);
  let previous = null,
    closest = null;
  for (const p of candidates) {
    const delta = difference(nearestOnPath(p, track, true).along);
    if (!closest || Math.abs(delta) < Math.abs(closest.delta))
      closest = { t: p.t, delta };
    if (
      previous &&
      previous.delta <= 0 &&
      delta >= 0 &&
      p.t - previous.t <= GAP_LIMIT
    )
      return (
        previous.t +
        ((p.t - previous.t) * -previous.delta) / (delta - previous.delta || 1)
      );
    previous = { t: p.t, delta };
  }
  return closest?.t ?? low;
}

function calibratedProgress(raw, window, total, boxFraction = null) {
  const first =
    locationAt(raw, window.start) ??
    raw[Math.max(0, indexAt(raw, window.start))];
  const last =
    locationAt(raw, window.end) ?? raw[Math.max(0, indexAt(raw, window.end))];
  const samples = [
    { ...first, t: window.start },
    ...raw.filter((p) => p.t > window.start && p.t < window.end),
    { ...last, t: window.end },
  ];
  let distance = 0;
  const points = samples.map((p, i) => {
    if (i)
      distance += Math.hypot(p.x - samples[i - 1].x, p.y - samples[i - 1].y);
    return { t: p.t, along: distance };
  });
  let run = null;
  const runs = [];
  const closeRun = end => {
    if (run != null && samples[end].t - samples[run].t >= 0.6)
      runs.push({ start: run, end, duration: samples[end].t - samples[run].t });
    run = null;
  };
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const stationary = a.t >= window.entry_s + 1 && b.t <= window.exit_s - 1
      && b.t - a.t <= GAP_LIMIT && Math.hypot(b.x - a.x, b.y - a.y) <= 10;
    if (!stationary) { closeRun(i - 1); continue; }
    if (run === null) run = i - 1;
  }
  closeRun(samples.length - 1);
  const longest = list => [...list].sort((a, b) => b.duration - a.duration)[0];
  const queue = window.exit_queue_fraction != null ? longest(runs.filter(r => r.duration >= 6)) : null;
  const service = boxFraction != null
    ? longest(queue ? runs.filter(r => r.end < queue.start && r.duration < 6) : runs) : null;
  const anchors = [
    ...(service ? [{ ...service, along: total * boxFraction, boxStop: true }] : []),
    ...(queue ? [{ ...queue, along: total * window.exit_queue_fraction, exitQueue: true }] : []),
  ].sort((a, b) => a.start - b.start);
  if (!anchors.length) return points.map(p => ({ ...p, along: distance ? p.along / distance * total : 0 }));
  const knots = [{ index: 0, along: 0 }, ...anchors.flatMap(a => [
    { index: a.start, along: a.along }, { index: a.end, along: a.along },
  ]), { index: points.length - 1, along: total }];
  return points.map((point, i) => {
    const anchor = anchors.find(a => i >= a.start && i <= a.end);
    if (anchor) return { ...point, along: anchor.along, ...(anchor.boxStop ? { boxStop: true } : { exitQueue: true }) };
    const nextIndex = knots.findIndex(k => k.index > i), a = knots[Math.max(0, nextIndex - 1)], b = knots[nextIndex];
    if (!b) return { ...point, along: total };
    const rawStart = points[a.index].along, rawEnd = points[b.index].along;
    const fraction = rawEnd > rawStart ? clamp((point.along - rawStart) / (rawEnd - rawStart), 0, 1) : 0;
    return { ...point, along: a.along + (b.along - a.along) * fraction };
  });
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
    data.map_moving_at ??
    data.telemetry?.find((s) => s.speed !== null && s.speed >= 5)?.t ??
    0;
  const firstProjection = nearestOnPath(data.locations[0], track, true);
  const openingEligible =
    firstProjection.distance <= extent * 0.1 &&
    data.locations[0].t <= GAP_LIMIT;
  const joinTime = openingEligible
    ? Math.max(
        movingAt + 1,
        Math.min(movingAt + 25, (data.laps?.[0]?.end_s ?? Infinity) - 1),
      )
    : 0;
  const firstAlong = nearestOnPath(data.locations[0], track, true).along;
  const backOffset =
    extent *
    (data.map_grid_position
      ? 0.0175 + 0.00875 * data.map_grid_position
      : 0.035);
  const totalDistance = distances.at(-1);
  const openingOffset =
    ((-backOffset - firstAlong + totalDistance * 1.5) % totalDistance) -
    totalDistance / 2;
  const opening = {
    eligible: openingEligible,
    movingAt,
    joinTime,
    backOffset,
    startPoint: pointOnTrack(track, distances, -backOffset),
  };
  // The lane starts before the speed-limit timing line, at the final-corner approach.
  let windows = data.pits.map((p) => ({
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
  const calibrated =
    data.race?.circuit_name?.toLowerCase().includes("sepang") &&
    reference.length > 100
      ? sepangLane(track, extent)
      : null;
  if (calibrated) {
    pitRoute = calibrated.route;
    windows = windows.map((w) => ({
      ...w,
      start: findJoinTime(
        data.locations,
        track,
        distances,
        pitRoute[0],
        w.entry_s - 22,
        w.entry_s - 2,
      ),
      end: findJoinTime(
        data.locations,
        track,
        distances,
        pitRoute.at(-1),
        w.exit_s,
        w.exit_s + 22,
      ),
    }));
  }
  const locations = data.locations.map((p) => {
    const onTrack = nearestOnPath(p, track, true);
    if (
      onTrack.distance > extent * 0.1 &&
      (!pitRoute.length || nearestOnPath(p, pitRoute).distance > extent * 0.1)
    )
      return { ...p, unavailable: true };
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
    const q = onTrack;
    if (openingActive) {
      const blend = ease((p.t - movingAt) / (joinTime - movingAt));
      const adjusted = pointOnTrack(
        track,
        distances,
        q.along + openingOffset * (1 - blend),
      );
      return {
        ...p,
        x: adjusted.x,
        y: adjusted.y,
        trackAlong:
          (((q.along + openingOffset * (1 - blend)) % distances.at(-1)) +
            distances.at(-1)) %
          distances.at(-1),
      };
    }
    return { ...p, x: q.x, y: q.y, trackAlong: q.along };
  });
  const pitDistances = trackDistances(pitRoute);
  const pitProgress = windows.map((window) => {
    if (calibrated)
      return {
        ...window,
        points: calibratedProgress(data.locations, window, pitDistances.at(-1), data.map_pit_fraction),
      };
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
  for (const window of pitProgress) {
    const queuePoints = window.points.filter(p => p.exitQueue);
    window.queue_start_s = queuePoints[0]?.t ?? null;
    window.queue_end_s = queuePoints.at(-1)?.t ?? null;
  }
  // Explicit display join anchors let along-track interpolation meet the pit
  // route between source samples. Never create anchors across a source gap.
  if (calibrated) {
    for (const window of pitProgress)
      for (const [t, point] of [
        [window.start, pitRoute[0]],
        [window.end, pitRoute.at(-1)],
      ]) {
        const i = indexAt(data.locations, t),
          a = data.locations[i],
          b = data.locations[i + 1];
        if (
          !a ||
          !b ||
          b.t - a.t > GAP_LIMIT ||
          nearestOnPath(a, track).distance > extent * 0.1 ||
          nearestOnPath(b, track).distance > extent * 0.1
        )
          continue;
        const anchor = {
          joinAnchor: true,
          t,
          x: point.x,
          y: point.y,
          trackAlong: nearestOnPath(point, track, true).along,
        };
        const existing = locations.findIndex((p) => Math.abs(p.t - t) < 1e-9);
        if (existing >= 0)
          locations[existing] = { ...locations[existing], ...anchor };
        else locations.push(anchor);
      }
    locations.sort((a, b) => a.t - b.t);
  }
  smoothTrackProgress(locations, track, distances, opening, extent);
  const model = {
    pitDistances,
    pitProgress,
    distances,
    pitGarage:
      data.map_pit_fraction != null && pitRoute.length
        ? pointOnTrack(pitRoute, pitDistances, pitDistances.at(-1) * data.map_pit_fraction, false)
        : calibrated?.garage ?? pitRoute[Math.floor(pitRoute.length * 0.6)],
    pitLabel: calibrated?.label ?? pitRoute[Math.floor(pitRoute.length * 0.55)],
    calibratedPit: Boolean(calibrated),
    track,
    pitRoute,
    locations,
    windows,
    opening,
    bounds: [...track, ...pitRoute],
  };
  if (calibrated) {
    const unit = 5543 / distances.at(-1);
    const trackSpeed = (a, b) => {
      const first = trackAlongAt(model, a), last = trackAlongAt(model, b);
      if (first == null || last == null) return 0;
      return Math.max(0, ((last - first + distances.at(-1) * 1.5) % distances.at(-1) - distances.at(-1) / 2) / (b - a));
    };
    for (const window of pitProgress) window.motion = buildPitTravel(window.points, {
      startSpeed: trackSpeed(window.start - 0.3, window.start),
      endSpeed: trackSpeed(window.end, window.end + 0.3),
      maxSpeed: 440 / (unit * 3.6),
    });
  }
  return model;
}

// A bounded, centred local fit reduces timestamp/coordinate jitter without
// stretching the clock. It never crosses missing data or a pit-route segment.
function smoothTrackProgress(rows, track, distances, opening, extent) {
  const total = distances.at(-1),
    spans = [];
  let span = [];
  for (const p of rows) {
    if (
      !Number.isFinite(p.trackAlong) ||
      p.unavailable ||
      (span.length && p.t - span.at(-1).t > GAP_LIMIT)
    ) {
      if (span.length) spans.push(span);
      span = [];
    }
    if (Number.isFinite(p.trackAlong) && !p.unavailable) span.push(p);
  }
  if (span.length) spans.push(span);
  for (const points of spans) {
    const values = [];
    let along = points[0].trackAlong;
    for (let i = 0; i < points.length; i++) {
      if (i)
        along +=
          ((points[i].trackAlong - points[i - 1].trackAlong + total * 1.5) %
            total) -
          total / 2;
      values.push(along);
    }
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (
        p.joinAnchor ||
        p.t <= opening.movingAt ||
        (values[i - 1] === values[i] && values[i] === values[i + 1])
      )
        continue;
      let sw = 0,
        sx = 0,
        sy = 0,
        sxx = 0,
        sxy = 0,
        min = Infinity,
        max = -Infinity,
        count = 0;
      for (let j = i; j >= 0 && p.t - points[j].t <= 1.1; j--) {
        const x = points[j].t - p.t,
          w = 1 / (1 + Math.abs(x) / 0.5),
          y = values[j];
        sw += w;
        sx += w * x;
        sy += w * y;
        sxx += w * x * x;
        sxy += w * x * y;
        min = Math.min(min, y);
        max = Math.max(max, y);
        count++;
      }
      for (let j = i + 1; j < points.length && points[j].t - p.t <= 1.1; j++) {
        const x = points[j].t - p.t,
          w = 1 / (1 + Math.abs(x) / 0.5),
          y = values[j];
        sw += w;
        sx += w * x;
        sy += w * y;
        sxx += w * x * x;
        sxy += w * x * y;
        min = Math.min(min, y);
        max = Math.max(max, y);
        count++;
      }
      const determinant = sw * sxx - sx * sx;
      if (count < 3 || determinant <= 0) continue;
      const predicted = (sy * sxx - sx * sxy) / determinant;
      const filtered = clamp(
        predicted,
        Math.max(min, values[i] - extent * 0.025),
        Math.min(max, values[i] + extent * 0.025),
      );
      p.trackAlong = ((filtered % total) + total) % total;
      const q = pointOnTrack(track, distances, p.trackAlong);
      p.x = q.x;
      p.y = q.y;
    }
  }
}

export function mapPositionAt(model, t) {
  const sourceIndex = indexAt(model.locations, t),
    current = model.locations[sourceIndex];
  if (current?.unavailable || current && t - current.t > GAP_LIMIT) {
    let i = sourceIndex;
    while (i >= 0 && model.locations[i].unavailable) i--;
    const last = model.locations[i];
    if (last && t - last.t <= 10) {
      const heldWindow = model.pitProgress.find(w => last.t >= w.start && last.t <= w.end);
      const q = heldWindow?.motion ? pointOnTrack(model.pitRoute, model.pitDistances, pitTravelAt(heldWindow.motion, last.t).distance, false) : last;
      return { ...last, x: q.x, y: q.y, feedHeld: true, interpolated: false };
    }
    return null;
  }
  const next = model.locations[sourceIndex + 1];
  let point = current && t - current.t <= GAP_LIMIT ? { ...current, interpolated: false } : null;
  if (point && next && !next.unavailable && next.t - current.t <= GAP_LIMIT) {
    const f = clamp((t - current.t) / (next.t - current.t), 0, 1);
    point = { ...point, x: current.x + (next.x - current.x) * f, y: current.y + (next.y - current.y) * f, interpolated: f > 0 };
  }
  const first = model.locations[0];
  if (
    !point &&
    first &&
    !first.unavailable &&
    model.opening.eligible !== false &&
    t >= 0 &&
    t < first.t &&
    first.t <= GAP_LIMIT
  )
    point = { ...model.opening.startPoint, interpolated: false };
  if (!point) return null;
  const window =
    model.pitRoute.length &&
    model.pitProgress.find((w) => t >= w.start && t <= w.end);
  const q = window
    ? pointOnTrack(
        model.pitRoute,
        model.pitDistances,
        window.motion ? pitTravelAt(window.motion, current && (!next || next.unavailable || next.t - current.t > GAP_LIMIT) ? current.t : t).distance : routeProgressAt(window.points, t),
        false,
      )
    : trackPositionAt(model, t, point);
  return { ...point, x: q.x, y: q.y,
    queueing: Boolean(window && window.queue_start_s != null && t >= window.queue_start_s && t <= window.queue_end_s),
  };
}

// Interpolate distance along the circuit, avoiding chord cuts and branch snaps
// through corners. Shortest signed distance also handles the start/finish wrap.
function trackAlongAt(model, t) {
  const i = indexAt(model.locations, t), a = model.locations[i], b = model.locations[i + 1];
  if (!Number.isFinite(a?.trackAlong)) return null;
  let along = a.trackAlong;
  if (b && !b.unavailable && Number.isFinite(b.trackAlong) && b.t - a.t <= GAP_LIMIT) {
    const total = model.distances.at(-1);
    const delta = ((b.trackAlong - a.trackAlong + total * 1.5) % total) - total / 2;
    along += delta * clamp((t - a.t) / (b.t - a.t), 0, 1);
  }
  return along;
}
function trackPositionAt(model, t, point) {
  const along = trackAlongAt(model, t);
  return along == null ? nearestOnPath(point, model.track) : pointOnTrack(model.track, model.distances, along);
}

/** Clearly simulated post-race movement; never appended to recorded samples. */
export function buildCooldown(model, raceEnd, options = {}) {
  const start = mapPositionAt(model, raceEnd) ?? model.track[0];
  const startAlong = nearestOnPath(start, model.track, true).along;
  const entryAlong = nearestOnPath(
    model.pitRoute[0] ?? model.track[0],
    model.track,
    true,
  ).along;
  const total = model.distances.at(-1);
  let roadDistance = (((entryAlong - startAlong) % total) + total) % total;
  if (roadDistance < total * 0.6) roadDistance += total;
  const roadSeconds = options.roadSeconds ?? 110;
  const parkAlong = options.parkFraction != null
    ? model.pitDistances.at(-1) * options.parkFraction
    : (nearestOnPath(model.pitGarage ?? model.pitRoute.at(-1), model.pitRoute, true)?.along ?? 0);
  const earlier = mapPositionAt(model, raceEnd - 1),
    earlierAlong = earlier ? nearestOnPath(earlier, model.track, true).along : startAlong,
    observedStep = ((startAlong - earlierAlong + total * 1.5) % total) - total / 2,
    meanSpeed = roadDistance / roadSeconds,
    initialSpeed = clamp(observedStep, meanSpeed, meanSpeed * 2.3),
    rampSeconds = 8,
    entryRampSeconds = 8,
    pitSpeed = 80 / 3.6 * total / 5543,
    roadSpeed = (roadDistance - initialSpeed * rampSeconds / 2 - pitSpeed * entryRampSeconds / 2) / (roadSeconds - (rampSeconds + entryRampSeconds) / 2),
    brakeSeconds = Math.min(4, parkAlong / pitSpeed),
    pitSeconds = parkAlong / pitSpeed + brakeSeconds / 2;
  // The same distance law drives the dot and its instruments. A longer drawn
  // pit route takes longer at the limiter; never fake a lower gauge speed.
  const pitMotion = buildTravelSegment({ t: 0, along: 0 }, { t: pitSeconds, along: parkAlong }, {
    startSpeed: pitSpeed, endSpeed: 0, maxSpeed: pitSpeed, rampSeconds: 0,
  });
  pitMotion.rampIn = 0;
  pitMotion.rampOut = brakeSeconds;
  pitMotion.cruiseSpeed = pitSpeed;
  return {
    raceEnd,
    startAlong,
    roadDistance,
    roadSeconds,
    initialSpeed,
    roadSpeed,
    rampSeconds,
    paceAmplitude: clamp(options.paceAmplitude ?? 0, 0, 0.2),
    pacePhase: options.pacePhase ?? 0,
    paceCycles: options.paceCycles ?? 1,
    parkAlong,
    pitSeconds,
    pitSpeed,
    entryRampSeconds,
    pitMotion,
    duration: roadSeconds + pitSeconds,
    end: raceEnd + roadSeconds + pitSeconds,
  };
}

export function cooldownAt(model, cooldown, time) {
  if (time <= cooldown.raceEnd) return null;
  const elapsed = clamp(time - cooldown.raceEnd, 0, cooldown.duration);
  if (elapsed < cooldown.roadSeconds)
    return {
      phase: "COOLDOWN",
      inPit: false,
      roadFraction: cooldownRoadDistance(cooldown, elapsed) / cooldown.roadDistance,
      ...pointOnTrack(
        model.track,
        model.distances,
        cooldown.startAlong +
          cooldownRoadDistance(cooldown, elapsed),
      ),
    };
  const parked = time >= cooldown.end;
  return {
    phase: parked ? "PARKED" : "PIT RETURN",
    inPit: true,
    ...pointOnTrack(
      model.pitRoute,
      model.pitDistances,
      travelAt(cooldown.pitMotion, elapsed - cooldown.roadSeconds).distance,
      false,
    ),
  };
}

export function trackPointAt(model, along) {
  return pointOnTrack(model.track, model.distances, along);
}

/** Reviewed speed-based correction for the corrupt Lawson opening-grid trace. */
export function applyOpeningMotion(model, profile) {
  if (!profile?.samples?.length) return model;
  const speed = profile.samples.map(([t, v]) => ({ t, v, distance: 0 }));
  for (let i = 1; i < speed.length; i++) speed[i].distance = speed[i - 1].distance + (speed[i].t - speed[i - 1].t) * (speed[i].v + speed[i - 1].v) / 7.2;
  const distanceAt = t => {
    const i = Math.max(0, indexAt(speed, t)), a = speed[i], b = speed[i + 1];
    return a.distance + (b ? clamp((t - a.t) / (b.t - a.t), 0, 1) * (b.distance - a.distance) : 0);
  };
  const total = model.distances.at(-1), anchorDistance = distanceAt(profile.stop_anchor_s),
    start = mapPositionAt(model, profile.start_s), end = mapPositionAt(model, profile.end_s),
    startAlong = nearestOnPath(start, model.track, true).along,
    endAlong = nearestOnPath(end, model.track, true).along;
  const difference = (a, b) => ((a - b + total * 1.5) % total) - total / 2;
  const alongAt = t => {
    let along = -model.opening.backOffset + (distanceAt(t) - anchorDistance) * total / 5543;
    if (t < profile.start_s + 6) along += difference(startAlong, -model.opening.backOffset + (distanceAt(profile.start_s) - anchorDistance) * total / 5543) * (1 - ease((t - profile.start_s) / 6));
    if (t > profile.end_s - 6) along += difference(endAlong, -model.opening.backOffset + (distanceAt(profile.end_s) - anchorDistance) * total / 5543) * ease((t - profile.end_s + 6) / 6);
    return ((along % total) + total) % total;
  };
  const initialEnd = profile.initial_end_s ?? 0;
  const initialJoin = initialEnd ? mapPositionAt(model, initialEnd) : null;
  const initialJoinAlong = initialJoin ? nearestOnPath(initialJoin, model.track, true).along : 0;
  const initialAlong = t => {
    let along = -model.opening.backOffset + (distanceAt(t) - distanceAt(0)) * total / 5543;
    if (t > initialEnd - 6) {
      const expectedEnd = -model.opening.backOffset + (distanceAt(initialEnd) - distanceAt(0)) * total / 5543;
      along += difference(initialJoinAlong, expectedEnd) * ease((t - initialEnd + 6) / 6);
    }
    return ((along % total) + total) % total;
  };
  const rows = model.locations.filter(p => (p.t < profile.start_s || p.t > profile.end_s) && (!initialEnd || p.t > initialEnd));
  if (initialEnd) for (const row of [{t:0}, ...speed.filter(p=>p.t>0 && p.t<initialEnd), {t:initialEnd}]) {
    const along = initialAlong(row.t);
    rows.push({t:row.t, ...trackPointAt(model, along), trackAlong:along, motionEstimated:true, stationary_since: row.t < 27 ? 0 : row.t });
  }
  for (const row of [{ t: profile.start_s }, ...speed.filter(p => p.t > profile.start_s && p.t < profile.end_s), { t: profile.end_s }]) {
    const along = alongAt(row.t);
    rows.push({ t: row.t, ...trackPointAt(model, along), trackAlong: along, motionEstimated: true,
      stationary_since: row.t >= profile.stop_anchor_s && row.t < 390.2 ? profile.stop_anchor_s : row.t });
  }
  rows.sort((a, b) => a.t - b.t);
  model.locations = rows;
  model.openingCorrection = { start: profile.start_s, end: profile.end_s, quality: profile.quality };
  model.opening.visual_departure_s = profile.samples.find(([, speed]) => speed >= 5)?.[0] ?? model.opening.movingAt;
  return model;
}

export function cooldownRoadDistance(c, elapsed) {
  if (!c.rampSeconds) return c.roadDistance * elapsed / c.roadSeconds;
  const time = clamp(elapsed, 0, c.roadSeconds), u = clamp(time / c.rampSeconds, 0, 1);
  if (time < c.rampSeconds) return c.initialSpeed * time + (c.roadSpeed - c.initialSpeed) * c.rampSeconds * (u ** 3 - 0.5 * u ** 4);
  const middleSeconds = c.roadSeconds - c.rampSeconds - c.entryRampSeconds;
  const initialDistance = (c.initialSpeed + c.roadSpeed) * c.rampSeconds / 2;
  if (time > c.roadSeconds - c.entryRampSeconds) {
    const t = time - c.roadSeconds + c.entryRampSeconds, f = t / c.entryRampSeconds;
    return initialDistance + c.roadSpeed * middleSeconds + c.roadSpeed * t
      + (c.pitSpeed - c.roadSpeed) * c.entryRampSeconds * (f ** 3 - 0.5 * f ** 4);
  }
  const fraction = (time - c.rampSeconds) / middleSeconds;
  const cycles = c.paceCycles ?? 1, amplitude = c.paceAmplitude ?? 0;
  const variation = amplitude * Math.sin(Math.PI * fraction) ** 2
    * Math.sin(2 * Math.PI * cycles * fraction + (c.pacePhase ?? 0))
    / (2 * Math.PI * cycles + Math.PI);
  return initialDistance + c.roadSpeed * middleSeconds * (fraction + variation);
}

export function cooldownMotionSpeed(c, elapsed) {
  if (elapsed >= c.duration) return 0;
  if (elapsed >= c.roadSeconds) return travelAt(c.pitMotion, elapsed - c.roadSeconds).speed;
  if (elapsed < c.rampSeconds) {
    const u = clamp(elapsed / c.rampSeconds, 0, 1);
    return c.initialSpeed + (c.roadSpeed - c.initialSpeed) * u * u * (3 - 2 * u);
  }
  if (elapsed > c.roadSeconds - c.entryRampSeconds) {
    const u = (elapsed - c.roadSeconds + c.entryRampSeconds) / c.entryRampSeconds;
    return c.roadSpeed + (c.pitSpeed - c.roadSpeed) * u * u * (3 - 2 * u);
  }
  const f = (elapsed - c.rampSeconds) / (c.roadSeconds - c.rampSeconds - c.entryRampSeconds);
  const angle = 2 * Math.PI * c.paceCycles * f + c.pacePhase;
  const derivative = c.paceAmplitude * (Math.PI * Math.sin(2 * Math.PI * f) * Math.sin(angle)
    + 2 * Math.PI * c.paceCycles * Math.sin(Math.PI * f) ** 2 * Math.cos(angle)) / (2 * Math.PI * c.paceCycles + Math.PI);
  return c.roadSpeed * (1 + derivative);
}

export function pitPointAt(model, fraction) {
  return pointOnTrack(model.pitRoute, model.pitDistances, model.pitDistances.at(-1) * fraction, false);
}

/** User-selected synchronized opening illustration; source arrays stay untouched. */
export function buildSynchronizedOpening(model, config) {
  if (!config) return null;
  const start = Math.max(0, config.start_s ?? 0);
  const departure = model.opening.visual_departure_s ?? model.opening.movingAt;
  // Ensure the eased time mapping is monotone even for the last pit departure.
  const end = Math.max(config.end_s ?? 120, start + Math.abs(departure - start) * 1.6 + 1);
  const total = model.distances.at(-1), anchor = trackAlongAt(model, departure);
  const gridAlong = nearestOnPath(model.opening.startPoint, model.track, true).along;
  const offset = anchor == null ? 0 : ((gridAlong - anchor + total * 1.5) % total) - total / 2;
  return { start_s: start, end_s: end, departure_s: departure, offset, quality: 'simulated_synchronized_opening_map' };
}
export function openingPositionAt(model, t) {
  const opening = model.synchronizedOpening;
  if (!opening || t < 0 || t >= opening.end_s) return mapPositionAt(model, t);
  if (t <= opening.start_s) return { ...model.opening.startPoint, motionIllustrated: true, interpolated: false };
  const f = ease((t - opening.start_s) / (opening.end_s - opening.start_s));
  const elapsed = t - opening.start_s;
  const ramp = 0.8 * (1 - Math.exp(-elapsed / 0.8)) * (1 - f);
  const sourceTime = t + (opening.departure_s - opening.start_s) * (1 - f) - ramp;
  const point = mapPositionAt(model, sourceTime);
  if (!point) return null;
  const along = trackAlongAt(model, sourceTime);
  const q = along == null ? point : pointOnTrack(model.track, model.distances, along + opening.offset * (1 - f));
  return { ...point, x: q.x, y: q.y, motionIllustrated: true, sourceTime };
}
