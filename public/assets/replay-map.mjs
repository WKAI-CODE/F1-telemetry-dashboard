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

function calibratedProgress(raw, window, total) {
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
  return points.map((p) => ({
    ...p,
    along: distance ? (p.along / distance) * total : 0,
  }));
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
        points: calibratedProgress(data.locations, window, pitDistances.at(-1)),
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
  return {
    pitDistances,
    pitProgress,
    distances,
    pitGarage:
      calibrated?.garage ?? pitRoute[Math.floor(pitRoute.length * 0.6)],
    pitLabel: calibrated?.label ?? pitRoute[Math.floor(pitRoute.length * 0.55)],
    calibratedPit: Boolean(calibrated),
    track,
    pitRoute,
    locations,
    windows,
    opening,
    bounds: [...track, ...pitRoute],
  };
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
  if (current?.unavailable) return null;
  let point = locationAt(model.locations, t);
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
        routeProgressAt(window.points, t),
        false,
      )
    : trackPositionAt(model, t, point);
  return { ...point, x: q.x, y: q.y };
}

// Interpolate distance along the circuit, avoiding chord cuts and branch snaps
// through corners. Shortest signed distance also handles the start/finish wrap.
function trackPositionAt(model, t, point) {
  const i = indexAt(model.locations, t),
    a = model.locations[i],
    b = model.locations[i + 1];
  if (!Number.isFinite(a?.trackAlong)) return nearestOnPath(point, model.track);
  let along = a.trackAlong;
  if (
    b &&
    !b.unavailable &&
    Number.isFinite(b.trackAlong) &&
    b.t - a.t <= GAP_LIMIT
  ) {
    const total = model.distances.at(-1),
      delta = ((b.trackAlong - a.trackAlong + total * 1.5) % total) - total / 2;
    along += delta * clamp((t - a.t) / (b.t - a.t), 0, 1);
  }
  return pointOnTrack(model.track, model.distances, along);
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
  const roadSeconds = options.roadSeconds ?? 180;
  const parkAlong =
    options.parkFraction != null
      ? model.pitDistances.at(-1) * options.parkFraction
      : (nearestOnPath(
          model.pitGarage ?? model.pitRoute.at(-1),
          model.pitRoute,
          true,
        )?.along ?? 0);
  const pitSeconds = Math.max(
    25,
    (3 * parkAlong) / (roadDistance / roadSeconds),
  );
  return {
    raceEnd,
    startAlong,
    roadDistance,
    roadSeconds,
    parkAlong,
    pitSeconds,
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
      ...pointOnTrack(
        model.track,
        model.distances,
        cooldown.startAlong +
          (cooldown.roadDistance * elapsed) / cooldown.roadSeconds,
      ),
    };
  const parked = time >= cooldown.end;
  const u = parked
    ? 1
    : clamp((elapsed - cooldown.roadSeconds) / cooldown.pitSeconds, 0, 1);
  return {
    phase: parked ? "PARKED" : "PIT RETURN",
    inPit: true,
    ...pointOnTrack(
      model.pitRoute,
      model.pitDistances,
      cooldown.parkAlong * (1 - (1 - u) ** 3),
      false,
    ),
  };
}
