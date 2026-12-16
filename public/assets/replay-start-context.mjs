import { GAP_LIMIT } from './replay-core.mjs';
import { gridLaunchAt } from './replay-experience.mjs';

// Event-specific explanation, separate from the raw flag/state resolver.
const phases = {
  forming: { id: 'forming', kind: 'grid', symbol: 'L2', title: 'LAP 2 · FORMING THE GRID',
    detail: 'Standing start announced. Cars are returning to their starting positions.',
    status: 'FORMING THE GRID', statusDetail: 'Preparing a standing start after the wet opening laps' },
  waiting: { id: 'waiting', kind: 'grid', symbol: 'L2', title: 'LAP 2 · WAITING FOR START',
    detail: 'Cars stop for a standing start after the wet Safety Car laps. Pit starters wait at pit exit.',
    status: 'WAITING FOR START', statusDetail: 'Grid wait before the standing start; the replay clock continues' },
  launching: { id: 'launching', kind: 'launch', symbol: 'GO', title: 'STANDING START · CARS MOVING',
    detail: 'The field is leaving the grid. Hamilton is approaching the lap-3 timing line.',
    status: 'STANDING START', statusDetail: 'Cars are moving from the grid; racing is beginning' },
  racing: { id: 'racing', kind: 'launch', symbol: 'L3', title: 'LAP 3 · RACING UNDERWAY',
    detail: 'First racing lap after the standing start. The opening laps remain in the lap count.',
    status: 'RACING UNDERWAY', statusDetail: 'Lap 3 · first lap after the standing start' },
};

export function buildStartContext(data, launch = gridLaunchAt(data)) {
  if (data.race?.session_key !== 11731) return null;
  const lap2 = data.laps?.find(l => l.lap_number === 2), lap3 = data.laps?.find(l => l.lap_number === 3);
  const announcement = data.race_control?.events?.find(e => e.message.trim().toUpperCase() === 'STANDING START'
    && e.t >= lap2?.start_s && e.t < launch);
  if (!lap2 || !lap3 || !announcement || !Number.isFinite(launch) || launch < lap2.start_s || launch > lap3.start_s) return null;
  let since = null, previous = null;
  for (const sample of data.telemetry ?? []) {
    if (sample.t >= launch) break;
    if (previous && sample.t - previous.t > GAP_LIMIT) since = null;
    if (sample.speed === 0) since ??= sample.t;
    else since = null;
    previous = sample;
  }
  if (since == null || !previous || launch - previous.t > GAP_LIMIT || launch - since < 10) return null;
  // This is a short acknowledgement, not a status for the whole racing lap.
  // Pit starters may cross the timing line while still waiting in the lane.
  const fieldStarts = (data.timing?.drivers ?? []).map(driver => driver.laps?.find(lap => lap.lap === 3)?.start_s)
    .filter(t => Number.isFinite(t) && t >= launch && t < lap3.end_s);
  const pitReleases = (data.field_map?.drivers ?? []).flatMap(driver => (driver.pits ?? [])
    .filter(pit => pit.lap_number === 2 && pit.entry_s < launch && pit.exit_s > launch && pit.exit_s < lap3.end_s)
    .map(pit => pit.exit_s));
  const resumed = Math.max(lap3.start_s, ...fieldStarts, ...pitReleases);
  const expires = Math.min(lap3.end_s, Math.max(lap3.start_s + 8, resumed + 3));
  return { announced_s: announcement.t, wait_s: Math.max(announcement.t, since), launch_s: launch,
    lap3_s: lap3.start_s, field_resumed_s: resumed, end_s: expires,
    quality: 'reported start procedure; observed Hamilton grid wait/launch and approximate lap crossings; brief display expiry after available field restart boundaries',
    source: 'https://www.formula1.com/en/latest/article/verstappen-wins-rain-hit-bahrain-gp-in-malaysia-over-antonelli-as-russell-retires-late-on.6qfpIHPch8mIVj2YgfHdCp' };
}
export function startContextAt(model, t) {
  if (!model || t < model.announced_s || t >= model.end_s) return null;
  return t < model.wait_s ? phases.forming : t < model.launch_s ? phases.waiting : t < model.lap3_s ? phases.launching : phases.racing;
}
