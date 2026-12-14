import {
  clamp,
  indexAt,
  stateAt,
  clock,
  buildBattery,
  batteryAt,
  GAP_LIMIT,
} from "./replay-core.mjs";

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
  time = clamp(next, 0, data.race.duration_s);
  if (time >= data.race.duration_s) setPlaying(false);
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
    marker.style.left = `${(100 * pit.entry_s) / data.race.duration_s}%`;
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
  // A clean, complete racing lap supplies the background outline. Actual replay
  // coordinates remain independent, so the car follows the recorded pit lane too.
  const referenceLap =
    data.laps.find((l) => l.lap_number === 10) ?? data.laps[0];
  reference = data.locations.filter((p) => p.lap === referenceLap.lap_number);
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
  state = stateAt(data, time);
  const { lap, sector, stint, ageLap, sample, pit } = state;
  text("lap", lap.lap_number);
  text("sector", `S${sector}`);
  text("position", `P${state.position}`);
  text("lap-elapsed", clock(time - lap.start_s, true));
  if (document.activeElement !== $("lap-jump"))
    $("lap-jump").value = lap.lap_number;
  text("elapsed", clock(time));
  if (document.activeElement !== $("timeline")) $("timeline").value = time;
  $("timeline").setAttribute(
    "aria-valuetext",
    `${clock(time)}, lap ${lap.lap_number}`,
  );
  text(
    "track-state",
    time >= data.race.duration_s
      ? "FINISHED"
      : pit
        ? "IN PIT LANE"
        : "ON TRACK",
  );
  $("track-state").classList.toggle("in-pit", Boolean(pit));
  text("speed", sample?.speed);
  text("gear", sample?.gear === 0 ? "N" : sample?.gear);
  text("rpm", sample?.rpm?.toLocaleString("en-US"));
  text("throttle", sample?.throttle == null ? "—" : `${sample.throttle}%`);
  text("brake", sample?.brake == null ? "—" : sample.brake ? "ON" : "OFF");
  fill("throttle-fill", sample?.throttle);
  fill("brake-fill", sample?.brake === true ? 100 : 0);
  text("sample-status", sample ? "RECORDED FEED" : "NO CURRENT SAMPLE");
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
  const battery = batteryAt(data.telemetry, batteryValues, time);
  text("battery", Math.round(battery.value));
  fill("battery-fill", battery.value);
  text(
    "battery-mode",
    `${battery.mode === "CHARGING" ? "↑ " : battery.mode === "DEPLOYING" ? "↓ " : ""}${battery.mode}`,
  );
  $("battery-panel").classList.toggle(
    "energy-active",
    playing && battery.mode !== "HOLD",
  );
  if (pit)
    text(
      "pit-message",
      `PIT ${pit.stop_number} · LAP ${pit.lap_number} · Lane ${pit.lane_s.toFixed(3)}s · Stationary ${pit.stationary_s === null ? "unavailable" : pit.stationary_s.toFixed(1) + "s"} · Compound display changes at pit exit.`,
    );
  else {
    const completed = data.pits.filter((p) => p.exit_s <= time).length;
    text(
      "pit-message",
      `${completed} / ${data.pits.length} pit stops completed · Reported compounds shown above. Tyre display switches at pit exit; actual fitting time is unknown.`,
    );
  }
  for (const item of $("stints").children)
    item.classList.toggle(
      "current",
      Number(item.dataset.stint) === stint.stint_number,
    );
  drawMap();
  drawTrace();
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
  if (!reference.length || !state) return;
  // Fit the reference circuit with margins for labels and nearby pit-lane points.
  const xs = reference.map((p) => p.x),
    ys = reference.map((p) => p.y);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const scale = Math.min((w - 90) / (maxX - minX), (h - 115) / (maxY - minY));
  const project = (p) => ({
    x: w / 2 + (p.x - (maxX + minX) / 2) * scale,
    y: h / 2 + 15 - (p.y - (maxY + minY) / 2) * scale,
  });
  strokePath(ctx, reference, project, "#29333e", 13, true);
  strokePath(ctx, reference, project, "#576471", 5, true);
  ["#ef5762", "#aa9ef8", "#52b7c2"].forEach((colour, i) =>
    strokePath(ctx, trackSegments[i], project, colour, 2),
  );
  trackSegments.forEach((points, i) => {
    if (!points.length) return;
    const p = project(points[Math.floor(points.length * 0.6)]);
    ctx.font = "9px Consolas, monospace";
    ctx.fillStyle = ["#ef7681", "#bdb3ff", "#78c7ce"][i];
    ctx.fillText(`S${i + 1}`, p.x + 12, p.y - 10);
  });
  const sf = project(reference[0]);
  ctx.fillStyle = "#e6edf5";
  ctx.fillRect(sf.x - 3, sf.y - 3, 6, 6);
  ctx.font = "8px Consolas, monospace";
  ctx.fillText("S/F", sf.x - 23, sf.y + 18);
  const i = indexAt(data.locations, time),
    from = indexAt(data.locations, time - 4);
  const trail = data.locations.slice(Math.max(0, from), i + 1);
  // Split the trail at dropouts rather than drawing a line through a gap.
  let group = [];
  for (const p of trail) {
    if (group.length && p.t - group.at(-1).t > GAP_LIMIT) {
      strokePath(ctx, group, project, "#f34d58", 3);
      group = [];
    }
    group.push(p);
  }
  strokePath(ctx, group, project, "#f34d58", 3);
  if (state.location) {
    const p = project(state.location);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = "#f34d5826";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#f34d58";
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();
    const lx = clamp(p.x + 14, 5, w - 65),
      ly = clamp(p.y - 24, 70, h - 40);
    ctx.fillStyle = "#eb4d58";
    ctx.fillRect(lx, ly, 59, 21);
    ctx.fillStyle = "white";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText("44 HAM", lx + 7, ly + 14);
    text(
      "map-signal",
      state.location.interpolated
        ? "INTERPOLATED POSITION"
        : "RECORDED POSITION",
    );
  } else text("map-signal", "LOCATION UNAVAILABLE");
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
  if (time >= data.race.duration_s) seek(0);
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
  }
}).observe($("circuit"));
function frame(now) {
  if (playing && data) {
    if (lastFrame !== null)
      time = clamp(
        time + ((now - lastFrame) / 1000) * speed,
        0,
        data.race.duration_s,
      );
    lastFrame = now;
    if (now - lastPaint >= 33) {
      render();
      lastPaint = now;
    }
    if (time >= data.race.duration_s) {
      setPlaying(false);
      render();
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
load();
