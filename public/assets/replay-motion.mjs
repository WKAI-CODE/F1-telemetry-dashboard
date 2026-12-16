import { clamp, indexAt } from './replay-core.mjs';

// Display-only distance profiles. Cosine ramps have continuous speed and zero
// acceleration at their joins; source coordinates and event times stay intact.
export function buildTravelSegment(start, end, { startSpeed = 0, endSpeed = 0, maxSpeed = Infinity, rampSeconds = 0.9 } = {}) {
  const duration = end.t - start.t, distance = Math.max(0, end.along - start.along);
  if (duration < 0 || duration === 0 && distance > 0) throw new RangeError('Motion anchors must have increasing times.');
  if (!distance) return { start: start.t, end: end.t, origin: start.along, distance: 0, duration, startSpeed: 0, endSpeed: 0, cruiseSpeed: 0, rampIn: 0, rampOut: 0 };
  const mean = distance / duration;
  // A schematic lane can require more than a physical limit to reach a fixed
  // garage at its recorded time. Keep that quality limitation explicit.
  const ceiling = Math.max(maxSpeed, mean * 1.001);
  const v0 = clamp(startSpeed, 0, Math.min(ceiling, mean * 2)), v1 = clamp(endSpeed, 0, Math.min(ceiling, mean * 2));
  let rampIn = Math.min(rampSeconds, duration * 0.2), rampOut = rampIn;
  const deficit = ((ceiling - v0) * rampIn + (ceiling - v1) * rampOut) / 2;
  if (Number.isFinite(ceiling) && deficit > 0) {
    const factor = clamp((ceiling * duration - distance) / deficit, 0, 1);
    rampIn *= factor; rampOut *= factor;
  }
  const cruiseSpeed = (distance - (v0 * rampIn + v1 * rampOut) / 2) / (duration - (rampIn + rampOut) / 2);
  return { start: start.t, end: end.t, origin: start.along, distance, duration, startSpeed: v0, endSpeed: v1, cruiseSpeed, rampIn, rampOut };
}

export function travelAt(segment, t) {
  const s = segment, elapsed = clamp(t - s.start, 0, s.duration);
  if (!s.distance) return { distance: s.origin, speed: 0 };
  if (elapsed === s.duration) return { distance: s.origin + s.distance, speed: s.endSpeed };
  if (s.rampIn > 0 && elapsed < s.rampIn) {
    const u = elapsed / s.rampIn;
    return {
      distance: s.origin + (s.startSpeed + s.cruiseSpeed) * elapsed / 2 + (s.startSpeed - s.cruiseSpeed) * s.rampIn * Math.sin(Math.PI * u) / (2 * Math.PI),
      speed: (s.startSpeed + s.cruiseSpeed) / 2 + (s.startSpeed - s.cruiseSpeed) * Math.cos(Math.PI * u) / 2,
    };
  }
  if (s.rampOut > 0 && elapsed > s.duration - s.rampOut) {
    const remaining = s.duration - elapsed, u = remaining / s.rampOut;
    const tail = (s.endSpeed + s.cruiseSpeed) * remaining / 2 + (s.endSpeed - s.cruiseSpeed) * s.rampOut * Math.sin(Math.PI * u) / (2 * Math.PI);
    return { distance: s.origin + s.distance - tail, speed: (s.endSpeed + s.cruiseSpeed) / 2 + (s.endSpeed - s.cruiseSpeed) * Math.cos(Math.PI * u) / 2 };
  }
  return { distance: s.origin + (s.startSpeed + s.cruiseSpeed) * s.rampIn / 2 + s.cruiseSpeed * (elapsed - s.rampIn), speed: s.cruiseSpeed };
}

export function buildPitTravel(points, options) {
  const anchors = [points[0]];
  // Only confirmed service/queue anchors are stops. Repeated coordinates can
  // be packet quantisation while the car is moving, not a zero-speed event.
  for (let i = 0; i < points.length; i++) {
    if (!points[i].boxStop && !points[i].exitQueue) continue;
    const first = i;
    while (i + 1 < points.length && points[i + 1].boxStop === points[first].boxStop
      && points[i + 1].exitQueue === points[first].exitQueue) i++;
    if (points[i].t > points[first].t) anchors.push(points[first], points[i]);
  }
  anchors.push(points.at(-1));
  const knots = anchors.filter((p, i) => !i || p.t > anchors[i - 1].t);
  return knots.slice(1).map((end, i) => buildTravelSegment(knots[i], end, {
    ...options,
    startSpeed: i === 0 ? options.startSpeed : 0,
    endSpeed: i === knots.length - 2 ? options.endSpeed : 0,
  }));
}

export function pitTravelAt(segments, t) {
  const i = Math.max(0, indexAt(segments, t, 'start'));
  return travelAt(segments[i], t);
}
