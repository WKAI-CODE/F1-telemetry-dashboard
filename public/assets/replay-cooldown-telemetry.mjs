import { clamp, indexAt } from './replay-core.mjs';
import { cooldownMotionSpeed } from './replay-map.mjs';

// Read the exact same speed profile used to place the cooldown dot.
function speedAt(model, c, t) {
  return cooldownMotionSpeed(c, clamp(t - c.raceEnd, 0, c.duration)) * 5543 / model.distances.at(-1) * 3.6;
}

function simulatedSample(model, c, t) {
  const elapsed = t - c.raceEnd, parked = t >= c.end, inPit = elapsed >= c.roadSeconds;
  const speed = speedAt(model, c, t);
  const acceleration = (speedAt(model, c, t + 0.15) - speedAt(model, c, Math.max(c.raceEnd, t - 0.15))) / (t - Math.max(c.raceEnd, t - 0.15) + 0.15) / 3.6;
  const brake = !parked && speed > 2 && acceleration < -0.45;
  const throttle = parked || brake ? 0 : inPit ? 15 : Math.round(clamp(18 + speed * 0.06 + acceleration * 12, 10, 48));
  const gear = parked || speed < 1 ? 0 : inPit ? 2 : clamp(Math.ceil(speed / 40), 1, 8);
  const rpm = parked ? 0 : Math.round(clamp(inPit ? 2500 + speed * 50 : 4000 + speed / Math.max(1, gear) * 150, 3500, 11800) / 50) * 50;
  return { t, speed: Math.round(speed), rpm, gear, throttle, brake, simulated: true, phase: parked ? 'PARKED' : inPit ? 'PIT RETURN' : 'COOLDOWN' };
}
function recoveryRate(sample, value, ceiling) {
  if (sample.phase === 'PARKED' || sample.speed < 20 || value >= ceiling) return 0;
  if (sample.brake) return 0.5;
  return sample.throttle <= 35 ? 0.16 : 0;
}

export function buildCooldownReadings(model, cooldown, finishBattery) {
  const start = clamp(finishBattery, 0, 100);
  const ceiling = Math.max(start, Math.min(98, start + 22));
  const samples = [], energy = [];
  let value = start;
  const times = [];
  for (let elapsed = 0; elapsed < cooldown.duration; elapsed += 0.25) times.push(cooldown.raceEnd + elapsed);
  times.push(cooldown.end);
  for (const t of times) {
    if (energy.length) {
      const previous = energy.at(-1);
      value = Math.min(ceiling, previous.value + previous.rate * (t - previous.t));
    }
    const sample = simulatedSample(model, cooldown, t);
    const rate = recoveryRate(sample, value, ceiling);
    samples.push(sample);
    energy.push({ t, value, rate, mode: rate > 0 ? 'CHARGING' : 'HOLD' });
  }
  return { raceEnd: cooldown.raceEnd, end: cooldown.end, start, ceiling, samples, energy };
}
export function cooldownReadingsAt(series, t) {
  if (!series || t <= series.raceEnd) return null;
  const time = Math.min(t, series.end), i = Math.max(0, indexAt(series.samples, time));
  const energy = series.energy[i];
  const value = Math.min(series.ceiling, energy.value + energy.rate * (time - energy.t));
  const rate = value >= series.ceiling || time >= series.end ? 0 : energy.rate;
  return { sample: series.samples[i], battery: { value, rate, mode: rate > 0 ? 'CHARGING' : 'HOLD' } };
}
