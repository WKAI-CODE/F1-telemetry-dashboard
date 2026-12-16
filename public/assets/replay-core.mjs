// Pure replay rules. UI code is separate so timing and seeking can be tested.
export const GAP_LIMIT = 1.5;
// Only map display interpolation tolerates sparse retained samples. Telemetry stays strict.
export const MAP_GAP_LIMIT = 2.5;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function indexAt(rows, t, key = "t") {
  let low = 0,
    high = rows.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (rows[mid][key] <= t) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}

export function sampleAt(rows, t) {
  const index = indexAt(rows, t);
  return index < 0 || t - rows[index].t > GAP_LIMIT ? null : rows[index];
}

// Only position is interpolated. Never turn missing controls into valid readings.
export function locationAt(rows, t) {
  const i = indexAt(rows, t);
  if (i < 0 || t - rows[i].t > GAP_LIMIT) return null;
  const a = rows[i],
    b = rows[i + 1];
  if (!b || b.t - a.t > GAP_LIMIT) return { ...a, interpolated: false };
  const f = (t - a.t) / (b.t - a.t);
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    interpolated: f > 0,
  };
}

// Illustrative energy controller, not measured ERS data. Deployment is deliberately
// faster than recovery; a reserve avoids a battery that sticks at an empty reading.
export const BATTERY = Object.freeze({
  start: 65,
  reserve: 15,
  charge: 1.4,
  deploy: 2.8,
});

export function batteryRate(sample, value = BATTERY.start) {
  if (sample.brake === true && sample.speed >= 40 && value < 100)
    return BATTERY.charge;
  if (
    sample.brake === false &&
    sample.throttle !== null &&
    sample.throttle >= 85 &&
    sample.speed >= 100 &&
    value > BATTERY.reserve
  )
    return -BATTERY.deploy;
  return 0;
}

export function buildBattery(samples) {
  let value = BATTERY.start;
  return samples.map((sample, i) => {
    if (i) {
      const previous = samples[i - 1],
        dt = sample.t - previous.t;
      if (dt <= GAP_LIMIT)
        value = clamp(
          value + batteryRate(previous, value) * dt,
          BATTERY.reserve,
          100,
        );
    }
    return value;
  });
}

export function batteryAt(samples, values, t) {
  const i = indexAt(samples, t);
  if (i < 0) return { value: BATTERY.start, mode: "HOLD", rate: 0 };
  const sample = samples[i],
    next = samples[i + 1],
    dt = t - sample.t;
  const valid = dt <= GAP_LIMIT && (!next || next.t - sample.t <= GAP_LIMIT);
  const rate = valid ? batteryRate(sample, values[i]) : 0;
  const value = clamp(values[i] + rate * dt, BATTERY.reserve, 100);
  const actualRate = valid ? batteryRate(sample, value) : 0;
  const atReserve =
    valid &&
    value <= BATTERY.reserve &&
    sample.brake === false &&
    sample.throttle >= 85 &&
    sample.speed >= 100;
  return {
    value,
    mode:
      actualRate > 0
        ? "CHARGING"
        : actualRate < 0
          ? "DEPLOYING"
          : atReserve
            ? "RESERVE"
            : "HOLD",
    rate: actualRate,
  };
}

// Keep the source's positions, including transient duplicate ranks while the
// feed updates asynchronously. Never invent an ordering to fill those gaps.
export function fieldAt(field, t, duration) {
  if (!field?.drivers?.length) return [];
  const rows = field.drivers.map((driver) => {
    const event = driver.events[indexAt(driver.events, t)];
    const finished = t >= (driver.finish_s ?? duration);
    const position = finished
      ? (driver.result?.position ?? event?.position)
      : event?.position;
    const result = finished ? driver.result : null;
    return {
      ...driver,
      position: position ?? null,
      status: result?.dsq
        ? "DSQ"
        : result?.dns
          ? "DNS"
          : result?.dnf
            ? "DNF"
            : "",
      conflict: false,
    };
  });
  const counts = new Map();
  for (const row of rows)
    if (row.position !== null)
      counts.set(row.position, (counts.get(row.position) ?? 0) + 1);
  for (const row of rows)
    row.conflict = row.position !== null && counts.get(row.position) > 1;
  return rows.sort(
    (a, b) =>
      (a.position ?? Infinity) - (b.position ?? Infinity) ||
      a.number - b.number,
  );
}

export function stateAt(data, t) {
  const lap = data.laps[Math.max(0, indexAt(data.laps, t, "start_s"))];
  const lastSector = data.sectors
    .filter((s) => s.lap_number === lap.lap_number && s.t !== null && s.t <= t)
    .at(-1);
  const sector = Math.min(3, (lastSector?.sector_number ?? 0) + 1);
  let stintNumber = data.stints[0].stint_number;
  for (const pit of data.pits)
    if (t >= pit.switch_s) stintNumber = pit.next_stint_number;
  const stint = data.stints.find((s) => s.stint_number === stintNumber);
  const ageLap = data.laps.find(
    (l) =>
      l.lap_number === clamp(lap.lap_number, stint.first_lap, stint.last_lap),
  );
  const positionIndex = indexAt(data.positions, t);
  return {
    lap,
    sector,
    stint,
    ageLap,
    position:
      positionIndex < 0
        ? data.race.grid_position
        : data.positions[positionIndex].position,
    pit: data.pits.find((p) => t >= p.entry_s && t < p.exit_s) ?? null,
    sample: sampleAt(data.telemetry, t),
    location: locationAt(data.locations, t),
  };
}

export function clock(seconds, milliseconds = false) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds))
    return "—";
  const ms = Math.round(Math.max(0, seconds) * 1000);
  const minutes = Math.floor(ms / 60000);
  const secs = String(Math.floor(ms / 1000) % 60).padStart(2, "0");
  return `${minutes}:${secs}${milliseconds ? "." + String(ms % 1000).padStart(3, "0") : ""}`;
}
