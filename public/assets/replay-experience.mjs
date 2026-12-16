import { GAP_LIMIT } from './replay-core.mjs';

/** The archive begins with staggered pit release; open at its later grid launch. */
export function gridLaunchAt(data) {
  const lap2 = data.laps?.find(l => l.lap_number === 2);
  if (!lap2) return 0;
  let since = null, previous = null, launch = 0;
  for (const sample of data.telemetry ?? []) {
    if (sample.t > lap2.end_s + 5) break;
    if (previous && sample.t - previous.t > GAP_LIMIT) since = null;
    if (sample.speed === 0) since ??= sample.t;
    else {
      if (sample.speed > 0 && since != null && sample.t - since >= 10 && sample.t >= lap2.start_s) launch = sample.t;
      since = null;
    }
    previous = sample;
  }
  return launch;
}

export function positionChange(start, current, status = '') {
  if (['DNF', 'DNS', 'DSQ'].includes(status)) return { value: null, text: status, label: `Started P${start ?? '—'} → ${status}` };
  if (!Number.isFinite(start) || !Number.isFinite(current)) return { value: null, text: '—', label: 'Starting position unavailable' };
  const value = start - current;
  return { value, text: value > 0 ? `↑${value}` : value < 0 ? `↓${-value}` : '=', label: `Original grid P${start} → P${current} · ${value > 0 ? `${value} places gained` : value < 0 ? `${-value} places lost` : 'unchanged'}` };
}

/** Deterministic, invented cooldown profiles; unrelated to finishing order. */
export function cooldownOptions(number) {
  const seed = Math.abs(Number(number) || 1);
  return {
    roadSeconds: 98 + (seed * 17) % 29,
    paceAmplitude: 0.1 + (seed % 4) * 0.03,
    pacePhase: (seed % 16) * Math.PI / 8,
    paceCycles: 1 + seed % 2,
  };
}
