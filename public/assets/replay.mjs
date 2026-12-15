import {
  clamp,
  indexAt,
  stateAt,
  clock,
  buildBattery,
  batteryAt,
  GAP_LIMIT,
  fieldAt,
} from "./replay-core.mjs";
import {
  buildMapModel,
  mapPositionAt,
  buildCooldown,
  cooldownAt,
} from "./replay-map.mjs";
import { buildRaceControl, raceControlAt } from "./replay-race-control.mjs";

const $ = (id) => document.getElementById(id);
const compoundColours = {
  SOFT: "#f34d58",
  MEDIUM: "#f2ce54",
  HARD: "#e7edf4",
  INTERMEDIATE: "#4bdeb2",
  WET: "#53a5fb",
};
let data = null,
  batteryValues = [],
  time = 0,
  playing = false,
  speed = 5,
  lastFrame = null;
let lastPaint = -Infinity,
  state = null,
  reference = [],
  trackSegments = [];
let loading = false;
let mapModel = null,
  cooldown = null,
  postRace = null;
const playbackEnd = () => cooldown?.end ?? data.race.duration_s;
let raceHistory = [];
let positionSignature = "";
const text = (id, value) => {
  const el = $(id);
  const next = String(value ?? "—");
  if (el.textContent !== next) el.textContent = next;
};
const fill = (id, value) => {
  $(id).style.width = `${value ?? 0}%`;
};

for (let i = 0; i < 16; i++)
  $("rpm-lights").append(document.createElement("i"));

function setPlaying(next) {
  playing = next && data !== null;
  if (!playing) $("battery-panel").classList.remove("energy-active");
  text("play", playing ? "PAUSE" : "PLAY");
  $("play").classList.toggle("is-playing", playing);
  $("play").setAttribute(
    "aria-label",
    playing ? "Pause replay" : "Play replay",
  );
  text(
    "load-status",
    data
      ? playing
        ? "REPLAY RUNNING · Recorded samples on an approximate shared race clock"
        : "REPLAY PAUSED · Press play or jump to a lap / pit stop"
      : "Connecting to your race database…",
  );
  lastFrame = null;
}

function seek(next) {
  if (!data) return;
  time = clamp(next, 0, playbackEnd());
  if (Math.abs(time - data.race.duration_s) < 0.025)
    time = data.race.duration_s;
  if (time >= playbackEnd()) setPlaying(false);
  lastFrame = null;
  render();
}

function setupSession() {
  text("driver-name", data.race.driver.toUpperCase());
  text("driver-team", data.race.team_name.toUpperCase());
  text("car-number", data.race.car_number);
  text(
    "session-description",
    `${data.race.circuit_name} · ${data.race.event_date} · ${data.race.event_name}`,
  );
  text("total-laps", ` / ${data.race.total_laps}`);
  text("timeline-laps", data.race.total_laps);
  text("duration", clock(data.race.duration_s));
  // Round up to a valid range step so the slider can reach the exact race end.
  $("timeline").max = Math.ceil(data.race.duration_s * 20) / 20;
  $("lap-jump").max = data.race.total_laps;
  for (const id of [
    "timeline",
    "play",
    "restart",
    "playback-speed",
    "lap-jump",
    "jump-button",
  ])
    $(id).disabled = false;
  $("pit-buttons").replaceChildren();
  $("pit-markers").replaceChildren();
  $("stints").replaceChildren();
  for (const pit of data.pits) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = `PIT ${pit.stop_number} / LAP ${pit.lap_number} ↗`;
    button.title = `Jump to 5 seconds before pit entry. Reported lane time ${pit.lane_s.toFixed(3)}s.`;
    button.addEventListener("click", () => seek(pit.entry_s - 5));
    $("pit-buttons").append(button);
    const marker = document.createElement("span");
    marker.className = "pit-marker";
    marker.dataset.time = pit.entry_s;
    $("pit-markers").append(marker);
  }
  for (const stint of data.stints) {
    const item = document.createElement("div");
    item.className = "stint";
    item.dataset.stint = stint.stint_number;
    item.style.flex = stint.last_lap - stint.first_lap + 1;
    item.style.setProperty(
      "--stint-color",
      compoundColours[stint.compound] ?? "#aaa",
    );
    const name = document.createElement("strong");
    name.textContent = stint.compound;
    const laps = document.createElement("span");
    laps.textContent = `L${stint.first_lap}–${stint.last_lap} · ${stint.is_new ? "NEW" : "USED"}`;
    item.append(name, laps);
    $("stints").append(item);
  }
  batteryValues = buildBattery(data.telemetry);
  raceHistory = buildRaceControl(data.race_control?.events ?? []);
  $("positions-panel").hidden = !data.field?.drivers?.length;
  document
    .querySelector(".workspace")
    .classList.toggle("without-positions", !data.field?.drivers?.length);
  text("field-count", data.field?.drivers?.length ?? "—");
  // A clean, complete racing lap supplies the background outline. Actual replay
  // coordinates remain independent, so the car follows the recorded pit lane too.
  const referenceLap =
    data.laps.find((l) => l.lap_number === 10) ?? data.laps[0];
  reference = data.locations.filter((p) => p.lap === referenceLap.lap_number);
  mapModel = buildMapModel(data, reference);
  cooldown = buildCooldown(mapModel, data.race.duration_s);
  text("duration", clock(playbackEnd()));
  $("timeline").max = Math.ceil(playbackEnd() * 20) / 20;
  const finish = document.createElement("span");
  finish.className = "race-finish-marker";
  finish.dataset.time = data.race.duration_s;
  finish.title = "Recorded race ends here; simulated cooldown follows";
  $("pit-markers").append(finish);
  for (const marker of $("pit-markers").children)
    marker.style.left = `${(100 * Number(marker.dataset.time)) / playbackEnd()}%`;
  $("cooldown-band").style.left =
    `${(100 * data.race.duration_s) / playbackEnd()}%`;
  $("cooldown-band").title = "Simulated cooldown and return to pit lane";
  const events = data.sectors.filter(
    (s) => s.lap_number === referenceLap.lap_number && s.t !== null,
  );
  trackSegments = [1, 2, 3].map((n) => {
    const start =
      n === 1
        ? referenceLap.start_s
        : events.find((s) => s.sector_number === n - 1)?.t;
    const end =
      events.find((s) => s.sector_number === n)?.t ?? referenceLap.end_s;
    return reference.filter(
      (p) => start !== undefined && p.t >= start && p.t <= end,
    );
  });
  const targetLap = Number(new URLSearchParams(location.search).get("lap"));
  if (
    Number.isInteger(targetLap) &&
    targetLap >= 1 &&
    targetLap <= data.race.total_laps
  ) {
    time = data.laps.find((l) => l.lap_number === targetLap).start_s;
  }
  setPlaying(false);
  render();
}

function render() {
  if (!data) return;
  const raceTime = Math.min(time, data.race.duration_s);
  postRace = cooldownAt(mapModel, cooldown, time);
  state = stateAt(data, raceTime);
  if (postRace) state = { ...state, sample: null, pit: null };
  const inPit = Boolean(state.pit || postRace?.inPit);
  const { lap, sector, stint, ageLap, sample, pit } = state;
  text("lap", lap.lap_number);
  text("sector", postRace ? "—" : `S${sector}`);
  text("position", `P${state.position}`);
  text("lap-elapsed", clock(raceTime - lap.start_s, true));
  text("reported-lap-time", clock(lap.lap_time_s, true));
  if (document.activeElement !== $("lap-jump"))
    $("lap-jump").value = lap.lap_number;
  text("elapsed", clock(time));
  if (document.activeElement !== $("timeline")) $("timeline").value = time;
  $("timeline").style.setProperty(
    "--played",
    `${(time / playbackEnd()) * 100}%`,
  );
  $("timeline").setAttribute(
    "aria-valuetext",
    postRace
      ? `${postRace.phase}, simulated, ${clock(time - data.race.duration_s)} after race finish`
      : `${clock(time)}, lap ${lap.lap_number}`,
  );
  text(
    "track-state",
    postRace
      ? postRace.phase
      : time >= data.race.duration_s
        ? "FINISHED"
        : pit
          ? "IN PIT LANE"
          : "ON TRACK",
  );
  $("track-state").classList.toggle("in-pit", inPit);
  text("speed", sample?.speed);
  text("gear", sample?.gear === 0 ? "N" : sample?.gear);
  text("rpm", sample?.rpm?.toLocaleString("en-US"));
  text("throttle", sample?.throttle == null ? "—" : `${sample.throttle}%`);
  text("brake", sample?.brake == null ? "—" : sample.brake ? "ON" : "OFF");
  $("brake-card").dataset.brake =
    sample?.brake == null ? "unavailable" : sample.brake ? "on" : "off";
  text(
    "brake-description",
    sample?.brake == null
      ? "NO READING"
      : sample.brake
        ? "BRAKING"
        : "RELEASED",
  );
  const control = raceControlAt(raceHistory, raceTime);
  $("race-status").dataset.kind = control.kind;
  text("race-status-label", control.label);
  text("race-status-detail", control.detail);
  $("race-status").title = control.message
    ? `${control.message} (${control.date_utc})`
    : control.detail;
  fill("throttle-fill", sample?.throttle);
  fill("brake-fill", sample?.brake === true ? 100 : 0);
  text(
    "sample-status",
    postRace
      ? "SIMULATED MOTION"
      : sample
        ? "RECORDED FEED"
        : "NO CURRENT SAMPLE",
  );
  text(
    "load-status",
    postRace
      ? `${postRace.phase === "PARKED" ? "PARKED" : playing ? "COOLDOWN RUNNING" : "COOLDOWN PAUSED"} · SIMULATED post-race motion · Recorded race complete; no telemetry beyond finish`
      : playing
        ? "REPLAY RUNNING · Recorded samples on an approximate shared race clock"
        : "REPLAY PAUSED · Press play or jump to a lap / pit stop",
  );
  Array.from($("rpm-lights").children).forEach((el, i) =>
    el.classList.toggle(
      "active",
      sample?.rpm != null &&
        i < Math.round(clamp(sample.rpm / 15000, 0, 1) * 16),
    ),
  );
  text("compound", stint.compound);
  text("compound-icon", stint.compound[0]);
  document.documentElement.style.setProperty(
    "--compound",
    compoundColours[stint.compound] ?? "#aaa",
  );
  text("tyre-set", stint.is_new ? "FITTED NEW" : "FITTED USED");
  text("tyre-age", ageLap?.tyre_age);
  text(
    "tyre-age-note",
    `Reported at end of lap ${ageLap?.lap_number ?? "—"}; not wear`,
  );
  for (const n of [1, 2, 3])
    text(
      `s${n}`,
      clock(lap[`s${n}`] ?? (n === 3 ? lap.s3_calculated : null), true),
    );
  text(
    "s1-note",
    lap.sector1_quality === "provider_only"
      ? "Provider-only split"
      : "Reported split",
  );
  text(
    "s3-note",
    lap.s3 === null && lap.s3_calculated !== null
      ? "Calculated remainder"
      : "Reported split",
  );
  const battery = batteryAt(data.telemetry, batteryValues, raceTime);
  if (postRace) {
    battery.mode = "HOLD";
    battery.rate = 0;
  }
  text("battery", Math.round(battery.value));
  fill("battery-fill", battery.value);
  text(
    "battery-mode",
    `${battery.mode === "CHARGING" ? "↑ " : battery.mode === "DEPLOYING" ? "↓ " : ""}${battery.mode}`,
  );
  text(
    "battery-rate",
    `${battery.rate > 0 ? "+" : ""}${battery.rate.toFixed(1)}%/s`,
  );
  $("battery-panel").dataset.mode = battery.mode;
  $("battery-panel").classList.toggle(
    "energy-active",
    playing && ["DEPLOYING", "CHARGING"].includes(battery.mode),
  );
  if (postRace)
    text(
      "pit-message",
      postRace.phase === "PARKED"
        ? "Post-race illustration complete · Parked in pit lane"
        : "Race result fixed · Simulated cooldown and pit return; no extra race lap",
    );
  else if (pit)
    text(
      "pit-message",
      `PIT ${pit.stop_number} · L${pit.lap_number} · Lane ${pit.lane_s.toFixed(3)}s · Stop ${pit.stationary_s === null ? "—" : pit.stationary_s.toFixed(1) + "s"}`,
    );
  else {
    const completed = data.pits.filter((p) => p.exit_s <= time).length;
    text(
      "pit-message",
      `${completed}/${data.pits.length} stops complete${data.pits[completed] ? ` · Next: lap ${data.pits[completed].lap_number}` : " · All recorded stops complete"}`,
    );
  }
  for (const item of $("stints").children)
    item.classList.toggle(
      "current",
      Number(item.dataset.stint) === stint.stint_number,
    );
  drawMap();
  drawTrace();
  drawSpeedGauge();
  renderPositions();
}

function contextFor(id) {
  const canvas = $(id),
    rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, rect.width),
    h = Math.max(1, rect.height);
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

function strokePath(ctx, points, project, colour, width, close = false) {
  if (!points.length) return;
  ctx.beginPath();
  points.forEach((p, i) => {
    const q = project(p);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  if (close) ctx.closePath();
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function drawMap() {
  const { ctx, w, h } = contextFor("circuit");
  if (!reference.length || !state || w < 90 || h < 90) return;
  // Fit the reference circuit with margins for labels and nearby pit-lane points.
  const xs = mapModel.bounds.map((p) => p.x),
    ys = mapModel.bounds.map((p) => p.y);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const scale = Math.min(
    (w - 65) / (maxX - minX),
    (h - (h < 260 ? 65 : 90)) / (maxY - minY),
  );
  const project = (p) => ({
    x: w / 2 + (p.x - (maxX + minX) / 2) * scale,
    y: h / 2 + 8 - (p.y - (maxY + minY) / 2) * scale,
  });
  strokePath(ctx, reference, project, "#29333e", 6, true);
  strokePath(ctx, reference, project, "#576471", 3, true);
  ["#ef5762", "#aa9ef8", "#52b7c2"].forEach((colour, i) =>
    strokePath(ctx, trackSegments[i], project, colour, 1.7),
  );
  trackSegments.forEach((points, i) => {
    if (!points.length) return;
    const p = project(
      points[Math.floor(points.length * (i === 2 ? 0.35 : 0.6))],
    );
    ctx.font = "9px Consolas, monospace";
    ctx.fillStyle = ["#ef7681", "#bdb3ff", "#78c7ce"][i];
    ctx.fillText(`S${i + 1}`, p.x + 12, p.y - 10);
  });
  const sf = project(reference[0]);
  const next = project(reference[1]);
  ctx.save();
  ctx.translate(sf.x, sf.y);
  ctx.rotate(Math.atan2(next.y - sf.y, next.x - sf.x));
  ctx.fillStyle = "#e6edf5";
  ctx.fillRect(-2, -7, 4, 14);
  ctx.fillStyle = "#17202a";
  for (let i = 0; i < 7; i++) ctx.fillRect(i % 2 ? 0 : -2, -7 + i * 2, 2, 2);
  ctx.restore();
  ctx.font = "7px Consolas, monospace";
  ctx.fillStyle = "#e6edf5";
  ctx.fillText("START", sf.x - 13, sf.y - 11);
  if (mapModel.pitRoute.length) {
    strokePath(ctx, mapModel.pitRoute, project, "#0c1323", 4.5);
    strokePath(ctx, mapModel.pitRoute, project, "#4f83d1", 2.4);
    ctx.setLineDash([5, 4]);
    strokePath(ctx, mapModel.pitRoute, project, "#b1d0ff", 1.1);
    ctx.setLineDash([]);
    const label = project(mapModel.pitLabel);
    ctx.fillStyle = "#a0c4ff";
    ctx.font = "8px Consolas, monospace";
    ctx.fillStyle = "#10151c";
    ctx.fillRect(label.x - 4, label.y + 5, 49, 12);
    ctx.fillStyle = "#a0c4ff";
    ctx.fillText("PIT LANE", label.x, label.y + 14);
    if (mapModel.pitGarage) {
      const garage = project(mapModel.pitGarage);
      ctx.strokeStyle = "#a0c4ff";
      ctx.lineWidth = 1;
      ctx.strokeRect(garage.x - 4, garage.y - 4, 8, 8);
    }
  }
  const location = postRace ?? mapPositionAt(mapModel, time);
  const inPit = Boolean(state.pit || postRace?.inPit);
  $("circuit").closest(".circuit-panel").classList.toggle("in-pit", inPit);
  if (location) {
    const p = project(location);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = inPit ? "#7babff" : "#f34d58";
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(
      "map-signal",
      postRace
        ? `${postRace.phase} · SIMULATED`
        : state.pit
          ? "PIT ROUTE · APPROX."
          : time < mapModel.opening.joinTime
            ? "OPENING ALIGNMENT · APPROX."
            : "TRACK-ALIGNED · APPROX.",
    );
  } else text("map-signal", "LOCATION UNAVAILABLE");
}

function renderPositions() {
  const rows = fieldAt(data.field, time, data.race.duration_s);
  if (!rows.length) return;
  const final = time >= data.race.duration_s;
  text(
    "positions-scope",
    final ? "FINAL CLASSIFICATION" : "RECORDED POSITION FEED",
  );
  const conflict = rows.some((r) => r.conflict);
  text(
    "positions-note",
    conflict
      ? "Source positions updating · duplicate ranks retained"
      : "All drivers: position only. Hamilton: telemetry + map.",
  );
  const signature = JSON.stringify([
    [Boolean(state.pit), postRace?.phase],
    rows.map((r) => [r.number, r.position, r.status, r.conflict]),
  ]);
  if (signature === positionSignature) return;
  positionSignature = signature;
  const items = rows.map((row) => {
    const li = document.createElement("li");
    li.className = "position-row";
    li.classList.toggle("selected", row.number === data.race.car_number);
    li.classList.toggle("pending", row.conflict);
    const inPit =
      row.number === data.race.car_number &&
      Boolean(state.pit || postRace?.inPit);
    li.classList.toggle("in-pit", inPit);
    if (row.number === data.race.car_number)
      li.setAttribute("aria-current", "true");
    li.style.setProperty("--team-colour", row.colour);
    li.title = `${row.name} · ${row.team}${row.number === data.race.car_number ? " · Telemetry selected" : " · Position data only"}`;
    const pos = document.createElement("b");
    pos.className = "position-rank";
    pos.textContent = row.position ?? "—";
    const stripe = document.createElement("i");
    stripe.className = "team-stripe";
    const driver = document.createElement("div");
    driver.className = "position-driver";
    const code = document.createElement("strong");
    code.textContent = row.acronym;
    const team = document.createElement("small");
    team.textContent = row.team;
    driver.append(code, team);
    const status = document.createElement("span");
    status.className = "position-status";
    status.textContent = inPit
      ? postRace?.phase === "PARKED"
        ? "PARKED"
        : "IN PIT"
      : row.status || `#${row.number}`;
    status.classList.toggle("pit-badge", inPit);
    if (inPit)
      li.title += postRace
        ? ` · ${postRace.phase} (simulated post-race motion)`
        : ` · In pit lane (recorded stop ${state.pit.stop_number})`;
    li.append(pos, stripe, driver, status);
    return li;
  });
  $("positions-list").replaceChildren(...items);
}

function drawSpeedGauge() {
  const { ctx, w, h } = contextFor("speed-gauge");
  // A canvas can briefly be hidden or unlaid-out during resize/loading.
  if (w < 80 || h < 80) return;
  const cx = w / 2,
    cy = h / 2,
    r = Math.min(w, h) / 2 - 17,
    start = Math.PI * 0.75,
    sweep = Math.PI * 1.5;
  const point = (angle, radius) => ({
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
  });
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + sweep);
  ctx.strokeStyle = "#2c3542";
  ctx.stroke();
  const value = state?.sample?.speed;
  if (Number.isFinite(value)) {
    const end = start + clamp(value / 400, 0, 1) * sweep;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.strokeStyle = "#f34d58";
    ctx.stroke();
    const tip = point(end, r);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
  }
  ctx.lineCap = "butt";
  for (let speed = 0; speed <= 400; speed += 20) {
    const angle = start + (speed / 400) * sweep,
      major = speed % 100 === 0;
    const a = point(angle, r - 10),
      b = point(angle, r - (major ? 20 : 15));
    ctx.strokeStyle = major ? "#9ca7b6" : "#485464";
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if (major && Math.min(w, h) >= 155) {
      const label = point(angle, r - 30);
      ctx.font = "8px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#9da9b8";
      ctx.fillText(String(speed), label.x, label.y);
    }
  }
}

function drawTrace() {
  const { ctx, w, h } = contextFor("speed-trace");
  if (!data) return;
  ctx.strokeStyle = "#27303b";
  ctx.lineWidth = 1;
  for (const y of [h * 0.25, h * 0.75]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  if (postRace) return;
  const a = Math.max(0, indexAt(data.telemetry, time - 15)),
    b = indexAt(data.telemetry, time);
  const points = data.telemetry.slice(a, b + 1);
  ctx.strokeStyle = "#f34d58";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  let previous = null;
  for (const p of points) {
    if (p.speed === null) {
      previous = null;
      continue;
    }
    const x = ((p.t - (time - 15)) / 15) * w,
      y = h - 6 - (p.speed / 360) * (h - 12);
    if (!previous || p.t - previous.t > GAP_LIMIT) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    previous = p;
  }
  ctx.stroke();
  ctx.fillStyle = "#727f8f";
  ctx.font = "8px Consolas, monospace";
  ctx.fillText("300", 0, 10);
  ctx.fillText("0", 0, h - 1);
}

async function load() {
  if (loading) return;
  loading = true;
  $("retry").hidden = true;
  $("load-status").classList.remove("error");
  text("load-status", "LOADING · Reading the full race from PostgreSQL…");
  try {
    const response = await fetch("api/replay.php", { cache: "no-store" });
    const next = await response.json();
    if (!response.ok) throw Error(next.error ?? "Replay request failed.");
    if (
      !next.race ||
      !next.laps?.length ||
      !next.telemetry?.length ||
      !next.locations?.length
    )
      throw Error("The imported replay is incomplete.");
    data = next;
    setupSession();
  } catch (error) {
    text(
      "load-status",
      `${error.message} Start PHP with tools/start-dev.ps1 and open this page through http://127.0.0.1:8000/replay.html.`,
    );
    $("load-status").classList.add("error");
    $("retry").hidden = false;
  } finally {
    loading = false;
  }
}

$("retry").addEventListener("click", load);
$("play").addEventListener("click", () => {
  if (!data) return;
  if (time >= playbackEnd()) seek(0);
  setPlaying(!playing);
});
$("restart").addEventListener("click", () => seek(0));
$("playback-speed").addEventListener("change", (e) => {
  speed = Number(e.target.value);
  lastFrame = null;
});
$("timeline").addEventListener("input", (e) => seek(Number(e.target.value)));
$("lap-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!data || !$("lap-form").reportValidity()) return;
  const lap = data.laps.find(
    (l) => l.lap_number === Number($("lap-jump").value),
  );
  if (lap) seek(lap.start_s);
});
document.addEventListener("keydown", (e) => {
  if ($("data-notes").open) return;
  if (
    e.code === "Space" &&
    !e.repeat &&
    !["INPUT", "SELECT", "BUTTON", "TEXTAREA", "SUMMARY"].includes(
      document.activeElement.tagName,
    )
  ) {
    e.preventDefault();
    $("play").click();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playing) setPlaying(false);
});
new ResizeObserver(() => {
  if (data) {
    drawMap();
    drawTrace();
    drawSpeedGauge();
  }
}).observe($("circuit"));
function frame(now) {
  if (playing && data) {
    if (lastFrame !== null)
      time = clamp(time + ((now - lastFrame) / 1000) * speed, 0, playbackEnd());
    lastFrame = now;
    if (now - lastPaint >= 33) {
      render();
      lastPaint = now;
    }
    if (time >= playbackEnd()) {
      setPlaying(false);
      render();
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
load();

// Secondary details stay available without increasing the dashboard's height.
$("notes-open").addEventListener("click", () => {
  if (playing) setPlaying(false);
  $("data-notes").showModal();
});
$("notes-close").addEventListener("click", () => $("data-notes").close());
$("jump-options").addEventListener("click", () => {
  const open = $("jump-controls").classList.toggle("open");
  $("jump-options").setAttribute("aria-expanded", String(open));
});

$("fullscreen").hidden = !document.fullscreenEnabled;
$("fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("fullscreen").title =
      "Full screen is unavailable in this browser window.";
  }
});
document.addEventListener("fullscreenchange", () => {
  const active = Boolean(document.fullscreenElement);
  text("fullscreen", active ? "Exit full screen" : "Full screen");
  $("fullscreen").setAttribute("aria-pressed", String(active));
});
new ResizeObserver(([entry]) => {
  document.documentElement.style.setProperty(
    "--dock-height",
    `${entry.target.getBoundingClientRect().height}px`,
  );
}).observe(document.querySelector(".playback-panel"));
