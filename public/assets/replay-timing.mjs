import { indexAt, clock } from './replay-core.mjs';

export function timingDriver(snapshot, number) {
  return snapshot?.drivers?.find(d => d.number === number) ?? null;
}
export function completedLapAt(driver, t) {
  return driver?.laps?.findLast(l => l.end_s != null && l.end_s <= t) ?? null;
}
export function driverFinish(snapshot, number, fallback) {
  return timingDriver(snapshot, number)?.finish_s ?? fallback;
}
export function timingRow(snapshot, row, rows, t) {
  const driver = timingDriver(snapshot, row.number),
    ownTime = Math.min(t, driver?.finish_s ?? t),
    completed = completedLapAt(driver, ownTime),
    current = driver?.laps?.findLast(l => l.start_s <= ownTime),
    aheads = rows.filter(r => r.position === row.position - 1),
    ahead = aheads.length === 1 && !row.conflict ? aheads[0] : null,
    leaders = rows.filter(r => r.position === 1),
    leader = leaders.length === 1 ? leaders[0] : null,
    observation = driver?.intervals?.[indexAt(driver.intervals, ownTime, 0)],
    fresh = observation && ownTime - observation[0] <= 30,
    aheadDriver = ahead ? timingDriver(snapshot, ahead.number) : null,
    sameLap = completed && aheadDriver?.laps?.find(l => l.lap === completed.lap && l.end_s != null && l.end_s <= t),
    delta = sameLap?.lap_time_s != null && completed?.lap_time_s != null
      ? completed.lap_time_s - sameLap.lap_time_s : null;
  return {
    lap: current?.lap ?? null,
    completed,
    interval: row.position === 1 && !row.conflict ? 'LEADER'
      : fresh && ahead && observation[3] === ahead.number ? observation[1] : null,
    gap: row.position === 1 && !row.conflict ? 'LEADER'
      : fresh && leader && observation[4] === leader.number ? observation[2] : null,
    ahead: ahead?.acronym ?? null,
    delta,
    observationTime: observation?.[0] ?? null,
    finished: driver?.finish_s != null && t >= driver.finish_s,
  };
}
export function gapText(value) {
  if (value == null || !Number.isFinite(value) && typeof value !== 'string') return '—';
  if (typeof value === 'string') return value;
  return `${value >= 0 ? '+' : ''}${value.toFixed(3)}`;
}
export function deltaText(value) {
  return value == null ? '—' : `${value >= 0 ? '+' : ''}${value.toFixed(3)}`;
}

/** Rolling sector cards: previous splits stay until that sector starts again. */
export function sectorCardsAt(data, t) {
  const lap = data.laps[Math.max(0, indexAt(data.laps, t, 'start_s'))],
    previous = data.laps.find(l => l.lap_number === lap.lap_number - 1),
    events = data.sectors.filter(s => s.lap_number === lap.lap_number),
    boundaries = [lap.start_s, ...[1, 2, 3].map(n => events.find(s => s.sector_number === n)?.t ?? (n === 3 ? lap.end_s : null))];
  let active = 1;
  for (let n = 1; n <= 3; n++) if (boundaries[n] != null && t >= boundaries[n]) active = n + 1;
  return [1, 2, 3].map(n => {
    if (n === active) return { sector: n, lap: lap.lap_number, value: Math.max(0, t - boundaries[n - 1]), phase: 'running', note: `L${lap.lap_number} · RUNNING` };
    const source = n < active ? lap : previous;
    if (!source) return { sector: n, lap: null, value: null, phase: 'waiting', note: 'AWAITING SECTOR' };
    const calculated = n === 3 && source.s3 == null && source.s3_calculated != null;
    const value = source[`s${n}`] ?? (calculated ? source.s3_calculated : null);
    return { sector: n, lap: source.lap_number, value, phase: 'complete', note: `L${source.lap_number} · ${calculated ? 'CALCULATED' : n === 1 && source.sector1_quality === 'provider_only' ? 'PROVIDER' : value == null ? 'UNAVAILABLE' : 'RECORDED'}` };
  });
}
