import { indexAt, clamp } from "./replay-core.mjs";

export function weatherAt(snapshot, t, maxAge = 180) {
  const events = snapshot?.events ?? [],
    row = events[indexAt(events, t)];
  return !row || t - row.t > maxAge ? null : { ...row, age_s: t - row.t };
}
export function pitPhaseAt(pits, t) {
  const inside = pits?.find((p) => t >= p.entry_s && t < p.exit_s);
  if (inside) return { phase: "IN PIT", pit: inside };
  const recent = pits?.filter((p) => p.exit_s <= t && t - p.exit_s < 8).at(-1);
  return recent
    ? { phase: "OUT PIT", pit: recent }
    : { phase: "ON TRACK", pit: null };
}
export function driverBadge(dot, width, names = true, focus = false) {
  const r = names
    ? clamp(width / 55, 8, 12) + (dot.number === 44 || focus ? 0.8 : 0)
    : dot.number === 44
      ? 5.5
      : 3.7;
  const colour = dot.colour || "#8e9dab",
    hex = colour.replace("#", "");
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0),
    light = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return {
    ...dot,
    r: r * (dot.markerScale ?? 1) * (dot.retirementScale ?? 1),
    colour,
    textColour: light > 155 ? "#10151b" : "#ffffff",
    fontSize: Math.max(5, Math.round(r * 0.69 * (dot.markerScale ?? 1))),
  };
}
export const parkingFraction = (position) =>
  0.15 + (0.75 * (clamp(position ?? 10, 1, 19) - 1)) / 18;

export function pitMarkerScale(pits, t, returning = null) {
  if (returning) return returning.inPit ? 0.72 : 1;
  const p = pits?.find(p => t >= p.entry_s - 1.2 && t < p.exit_s + 1.2);
  if (!p) return 1;
  const blend = Math.max(0, Math.min(1, (t - p.entry_s + 1.2) / 1.2, (p.exit_s + 1.2 - t) / 1.2));
  return 1 - 0.28 * blend * blend * (3 - 2 * blend);
}

export function pitBoxFor(order, number) {
  return order?.teams?.find(team => team.drivers.includes(number)) ?? null;
}
export function pitParkingFraction(order, number, fallbackPosition) {
  const box = pitBoxFor(order, number);
  if (!box) return parkingFraction(fallbackPosition);
  return box.fraction + (box.drivers.indexOf(number) === 0 ? -0.014 : 0.014);
}
