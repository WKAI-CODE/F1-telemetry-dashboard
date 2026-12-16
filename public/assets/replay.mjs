import { buildStartContext, startContextAt } from "./replay-start-context.mjs";
import { createFieldBuilder } from "./replay-field-loader.mjs";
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
  pitPointAt,
  buildSynchronizedOpening,
  openingPositionAt,
} from "./replay-map.mjs";
import { buildRaceControl, raceControlAt } from "./replay-race-control.mjs";

import {
  buildFieldCar,
  fieldCarAt,
  pitAt,
  neutralisationContext,
  neutralisationIntervals,
  retiredAt,
} from "./replay-field-map.mjs";

import {
  weatherAt,
  pitPhaseAt,
  driverBadge,
  parkingFraction,
  pitMarkerScale,
  pitBoxFor,
  pitParkingFraction,
} from "./replay-context.mjs";

import { timingDriver, driverFinish, timingRow, gapText, deltaText, sectorCardsAt } from "./replay-timing.mjs";

import { gridLaunchAt, positionChange, cooldownOptions, pitExitQueueAssignments } from "./replay-experience.mjs";

import { buildCooldownReadings, cooldownReadingsAt } from "./replay-cooldown-telemetry.mjs";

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
  speed = 1,
  lastFrame = null;
let lastPaint = -Infinity,
  state = null,
  reference = [],
  trackSegments = [];
let loading = false;
let initialFieldPrepared = false;
let timelineScrubbing = false;
let mapModel = null,
  cooldown = null,
  postRace = null;
let cooldownReadings = null;
const playbackEnd = () =>
  Math.max(
    cooldown?.end ?? data.race.duration_s,
    ...[...fieldCars.values()].map((car) => car.cooldown?.end ?? 0),
  );
let raceHistory = [];
let launchTime = 0;
let startContext = null;
let openingConfig = null, queuePlans = [];
const fieldCars = new Map(),
  fieldFrame = new Map();
const fieldPoint = (number) => {
  if (!fieldFrame.has(number)) fieldFrame.set(number, fieldCarAt(fieldCars.get(number), time));
  return fieldFrame.get(number);
};
const finishFor = (number) => driverFinish(data?.timing, number, data.race.duration_s);
const fieldRaceEnd = () => Math.max(data.race.duration_s, ...(data.timing?.drivers.map(d => d.finish_s ?? 0) ?? []));
let fieldBuilder = null,
  fieldLoading = false,
  fieldFailures = new Set(),
  mapDots = [],
  mapLabels = [],
  hoverNumber = null;
const selectedDriver = () => data.field?.drivers?.find(d => d.number === data.race.car_number) ?? {
  number: data.race.car_number, acronym: data.race.abbreviation, name: data.race.driver,
  team: data.race.team_name, colour: '#ED1131', start_position: data.race.grid_position,
  result: { position: data.race.finish_position ?? data.laps.at(-1)?.position_at_end },
};
const fieldPit = (number) =>
  number === data.race.car_number
    ? state.pit
    : pitAt(data.field_map, number, Math.min(time, data.race.duration_s));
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
  launchTime = gridLaunchAt(data);
  startContext = buildStartContext(data, launchTime);
  openingConfig = { start_s: data.telemetry.find(sample => sample.speed >= 5)?.t ?? 0, end_s: 120 };
  queuePlans = pitExitQueueAssignments(data.field_map, launchTime);
  for (const d of data.field?.drivers ?? []) {
    d.finish_s = finishFor(d.number);
    d.start_position = data.field_map?.drivers?.find(m => m.number === d.number)?.grid_position
      ?? d.events.find(e => e.t <= 0)?.position ?? null;
  }
  $('opening-replay').title = `Jump to the later recorded grid launch at ${clock(launchTime)}. Restart returns to the synchronized opening at 0:00.`;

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
  const pitOrder = $('pit-order-list');
  pitOrder.replaceChildren(...(data.pit_order?.teams ?? []).map(team => {
    const li = document.createElement('li');
    li.textContent = `${team.team} · garages ${team.garages.join(', ')}`;
    return li;
  }));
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
  mapModel = buildMapModel({ ...data, map_pit_fraction: pitBoxFor(data.pit_order, data.race.car_number)?.fraction }, reference);
  mapModel.synchronizedOpening = buildSynchronizedOpening(mapModel, openingConfig);
  const result = selectedDriver().result;
  cooldown = buildCooldown(mapModel, data.race.duration_s, {
    parkFraction: pitParkingFraction(data.pit_order, data.race.car_number, result?.position),
    ...cooldownOptions(data.race.car_number),
  });
  cooldownReadings = buildCooldownReadings(mapModel, cooldown, batteryAt(data.telemetry, batteryValues, data.race.duration_s).value);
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
  for (const interval of neutralisationIntervals(
    raceHistory,
    data.race.duration_s,
  )) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "neutral-marker";
    button.dataset.kind = interval.kind;
    button.dataset.start = interval.start;
    button.dataset.end = interval.end;
    button.style.left = `${(100 * interval.start) / playbackEnd()}%`;
    button.style.width = `${(100 * (interval.end - interval.start)) / playbackEnd()}%`;
    button.title = `${interval.kind.toUpperCase()}: ${clock(interval.start)}–${clock(interval.end)}. Jump to deployment.`;
    button.setAttribute("aria-label", button.title);
    button.addEventListener("click", () => seek(interval.start));
    $("pit-markers").prepend(button);
  }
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
  time = 0;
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
  loadFieldMap();
}

function render() {
  if (!data) return;
  fieldFrame.clear();
  const raceTime = Math.min(time, data.race.duration_s);
  postRace = cooldownAt(mapModel, cooldown, time);
  state = stateAt(data, raceTime);
  const simulated = postRace ? cooldownReadingsAt(cooldownReadings, time) : null;
  if (postRace) state = { ...state, sample: simulated?.sample ?? null, pit: null };
  document.querySelector('.car-panel').dataset.telemetry = postRace ? 'simulated' : 'recorded';
  $('sample-status').title = postRace ? 'Illustrative post-race readings, not recorded sensors' : 'Recorded race samples';
  const inPit = Boolean(state.pit || postRace?.inPit);
  const pitPhase = pitPhaseAt(data.pits, raceTime);
  const { lap, sector, stint, ageLap, sample, pit } = state;
  text('lap-stat-label', postRace ? 'POST-RACE PHASE' : 'RACE LAP');
  text('lap-clock-label', postRace ? 'COOLDOWN ELAPSED' : 'LAP ELAPSED · APPROX.');
  text('lap', postRace ? postRace.phase === 'COOLDOWN' ? 'COOLDOWN' : postRace.phase === 'PARKED' ? 'PARKED' : 'PIT RETURN' : lap.lap_number);
  $('total-laps').hidden = Boolean(postRace);
  document.querySelector('.driver-strip').dataset.phase = postRace ? 'cooldown' : 'race';
  const selected = selectedDriver();
  const change = positionChange(selected?.start_position, postRace ? selected?.result?.position : state.position);
  text('selected-position-change', `${postRace ? 'GRID → FINISH' : 'GRID → NOW'} · P${selected?.start_position ?? '—'} → P${postRace ? selected?.result?.position : state.position} · ${change.text}`);
  $('selected-position-change').title = change.label;
  text("sector", postRace ? "—" : `S${sector}`);
  text("position", `P${state.position}`);
  text("lap-elapsed", clock(postRace ? time - data.race.duration_s : raceTime - lap.start_s, true));
  text("reported-lap-time", clock(lap.lap_time_s, true));
  text("reported-lap-label", postRace ? "FINAL RACE LAP" : "REPORTED LAP TIME");
  text("sector-caption", postRace ? `FINAL RACE LAP SPLITS · LAP ${data.race.total_laps}` : "ROLLING SECTOR TIMES / HAMILTON");
  if (document.activeElement !== $("lap-jump"))
    $("lap-jump").value = lap.lap_number;
  text("elapsed", clock(time));
  if (!timelineScrubbing) $("timeline").value = time;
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
          : pitPhase.phase === "OUT PIT"
            ? "OUT PIT"
            : "ON TRACK",
  );
  $("track-state").classList.toggle("in-pit", inPit);
  $("track-state").classList.toggle(
    "out-pit",
    !postRace && pitPhase.phase === "OUT PIT",
  );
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
  const parked = postRace?.phase === "PARKED",
    allParked = time >= playbackEnd();
  $("finish-summary").hidden = !parked;
  document.querySelector(".sensor-panel").classList.toggle("finished", parked);
  if (parked) {
    text(
      "finish-position",
      `P${data.field?.drivers?.find((d) => d.number === data.race.car_number)?.result?.position ?? state.position}`,
    );
    text("finish-laps", data.race.total_laps);
    text("finish-stops", data.pits.length);
    text(
      "finish-summary-note",
      allParked
        ? "All available finishers parked · Use Replay again"
        : "Hamilton parked · other finishers returning (simulated)",
    );
  }
  text(
    "play",
    allParked && !playing ? "REPLAY AGAIN" : playing ? "PAUSE" : "PLAY",
  );
  $("play").setAttribute(
    "aria-label",
    allParked
      ? "Replay race from start"
      : playing
        ? "Pause replay"
        : "Play replay",
  );
  const control = raceControlAt(raceHistory, Math.min(time, fieldRaceEnd()));
  $("race-status").dataset.kind = control.kind;
  text("race-status-label", control.label);
  text("race-status-detail", control.detail);
  $("race-status").title = control.message
    ? `${control.message} (${control.date_utc})`
    : control.detail;
  const startPhase = ['clear', 'unknown'].includes(control.kind) ? startContextAt(startContext, time) : null;
  text('race-status-heading', startPhase ? 'RACE CONTEXT' : 'RACE STATUS');
  if (startPhase) {
    $('race-status').dataset.kind = startPhase.kind;
    text('race-status-label', startPhase.status);
    text('race-status-detail', startPhase.statusDetail);
    $('race-status').title = `Opening procedure context · ${startContext.quality}. Source: ${startContext.source}`;
  }
  fill("throttle-fill", sample?.throttle);
  fill("brake-fill", sample?.brake === true ? 100 : 0);
  text(
    "sample-status",
    parked
      ? "SIMULATED · PARKED"
      : postRace
        ? "SIMULATED TELEMETRY"
        : sample
          ? "RECORDED FEED"
          : "NO CURRENT SAMPLE",
  );
  text(
    "load-status",
    postRace
      ? `${allParked ? "ALL PARKED" : playing ? "FIELD COOLDOWN RUNNING" : "FIELD COOLDOWN PAUSED"} · SIMULATED finisher return · Recorded race complete; instruments simulated`
      : playing
        ? "REPLAY RUNNING · Recorded samples on an approximate shared race clock"
        : "REPLAY PAUSED · Press play or jump to a lap / pit stop",
  );
  if (postRace && time < fieldRaceEnd()) text('load-status', 'HAM COOLDOWN · Other drivers still finishing · Hamilton motion and instruments simulated');
  if (!postRace && time < launchTime) text('load-status', time < openingConfig.end_s
    ? `${playing ? 'OPENING RUNNING' : 'OPENING PAUSED'} · SYNCHRONIZED MAP ILLUSTRATION · Recorded readings unchanged`
    : `${playing ? 'OPENING RUNNING' : 'OPENING PAUSED'} · Recorded grid formation · Later grid launch at ${clock(launchTime)}`);
  if (startPhase) text('load-status', `${playing ? 'REPLAY RUNNING' : 'REPLAY PAUSED'} · ${startPhase.title}`);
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
  for (const card of sectorCardsAt(data, raceTime)) {
    text(`s${card.sector}`, clock(card.value, true));
    text(`s${card.sector}-note`, card.note);
    $(`s${card.sector}`).closest('.sector-grid > div').dataset.phase = card.phase;
  }
  const battery = simulated?.battery ?? batteryAt(data.telemetry, batteryValues, raceTime);
  text("battery", Math.round(battery.value));
  fill("battery-fill", battery.value);
  text(
    "battery-mode",
    `${battery.mode === "CHARGING" ? "↑ " : battery.mode === "DEPLOYING" ? "↓ " : ""}${battery.mode}`,
  );
  text(
    "battery-rate",
    `${battery.rate > 0 ? "+" : ""}${battery.rate.toFixed(postRace ? 2 : 1)}%/s`,
  );
  $("battery-panel").dataset.mode = battery.mode;
  $("battery-panel").classList.toggle(
    "energy-active",
    playing && ["DEPLOYING", "CHARGING"].includes(battery.mode),
  );
  if (postRace)
    text(
      "pit-message",
      allParked
        ? "Post-race illustration complete · All available finishers parked"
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
  if (postRace && time < fieldRaceEnd()) text('pit-message', 'Hamilton finished · other cars still on their final lap · each return begins at its own finish');
  for (const item of $("stints").children)
    item.classList.toggle(
      "current",
      Number(item.dataset.stint) === stint.stint_number,
    );
  const weather = weatherAt(data.weather, raceTime);
  for (const [id, key, unit] of [
    ["weather-track", "track_temperature", "°C"],
    ["weather-air", "air_temperature", "°C"],
    ["weather-wind", "wind_speed", " m/s"],
    ["weather-pressure", "pressure", " mbar"],
    ["weather-humidity", "humidity", "%"],
  ])
    text(
      id,
      weather?.[key] == null ? "—" : `${weather[key].toFixed(1)}${unit}`,
    );
  $("weather-strip").title = weather
    ? `Recorded ${weather.date_utc} · ${Math.round(weather.age_s)}s old · wind direction ${weather.wind_direction ?? "—"}°${postRace ? " · held at race finish" : ""}`
    : "No fresh recorded weather sample";
  text('trace-mode', postRace ? 'SIMULATED COOLDOWN' : 'LAST 15 SECONDS');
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
    (w - 42) / (maxX - minX),
    (h - (h < 260 ? 48 : 68)) / (maxY - minY),
  );
  const project = (p) => ({
    x: w / 2 + (p.x - (maxX + minX) / 2) * scale,
    y: h / 2 + 8 - (p.y - (maxY + minY) / 2) * scale,
  });
  const mapControl = raceControlAt(
    raceHistory,
    Math.min(time, data.race.duration_s),
  );
  const caution = ["sc", "vsc", "red"].includes(mapControl.kind) && time < fieldRaceEnd();
  const cooling = Boolean(postRace);
  const startPhase = !cooling && ['clear', 'unknown'].includes(mapControl.kind) ? startContextAt(startContext, time) : null;
  const openingIllustration = time < openingConfig.end_s && !caution && !cooling;
  $("circuit-alert").hidden = !caution && !cooling && !openingIllustration && !startPhase;
  $("circuit")
    .closest(".circuit-stage")
    .classList.toggle("caution-active", Boolean(caution || cooling || openingIllustration || startPhase));
  $("circuit").closest(".circuit-panel").dataset.control = caution
    ? mapControl.kind
    : cooling ? 'cooldown' : openingIllustration ? 'opening' : startPhase?.kind ?? "clear";
  if (openingIllustration) {
    $('circuit-alert').dataset.kind = 'opening';
    text('circuit-alert-symbol', 'MAP');
    text('circuit-alert-label', 'SYNCHRONIZED OPENING · SIMULATED');
    text('circuit-alert-detail', 'Shared launch motion · recorded clocks and readings unchanged');
  }
  if (startPhase) {
    $('circuit-alert').dataset.kind = startPhase.kind;
    text('circuit-alert-symbol', startPhase.symbol);
    text('circuit-alert-label', startPhase.title);
    text('circuit-alert-detail', startPhase.detail);
  }
  if (cooling) {
    $('circuit-alert').dataset.kind = 'cooldown';
    text('circuit-alert-symbol', 'CD');
    text('circuit-alert-label', postRace.phase === 'PARKED' ? 'COOLDOWN COMPLETE · PARKED' : postRace.phase === 'PIT RETURN' ? 'COOLDOWN · PIT RETURN' : 'COOLDOWN LAP · SIMULATED');
    text('circuit-alert-detail', `${data.race.total_laps} race laps completed · ${time < fieldRaceEnd() ? 'Others still finishing' : 'Final results locked; map order may differ'}`);
  }
  if (caution) {
    $("circuit-alert").dataset.kind = mapControl.kind;
    text("circuit-alert-symbol", mapControl.kind.toUpperCase());
    text(
      "circuit-alert-label",
      mapControl.label === "SAFETY CAR"
        ? "SAFETY CAR DEPLOYED"
        : mapControl.label,
    );
    text(
      "circuit-alert-detail",
      mapControl.label === "SC IN THIS LAP"
        ? "Returning · follow the restart procedure"
        : mapControl.kind === "vsc"
          ? "Virtual neutralisation · reduced pace"
          : "Field neutralised · passing restricted",
    );
    if (mapControl.kind === "vsc") ctx.setLineDash([7, 4]);
  }
  strokePath(
    ctx,
    reference,
    project,
    caution ? (mapControl.kind === "red" ? "#a84854" : "#af9148") : "#29333e",
    caution ? 9 : 6,
    true,
  );
  ctx.setLineDash([]);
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
  ctx.fillText("START", sf.x - 13, sf.y + 18);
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
    ctx.fillRect(label.x - 4, label.y - 18, 49, 12);
    ctx.fillStyle = "#a0c4ff";
    ctx.fillText("PIT LANE", label.x, label.y - 9);
    for (const team of data.pit_order?.teams ?? []) {
      const p = project(pitPointAt(mapModel, team.fraction));
      ctx.fillStyle = team.colour;
      ctx.fillRect(p.x - 2, p.y - 6, 4, 3);
    }
  }
  mapDots = [];
  const field = fieldAt(data.field, time, data.race.duration_s);
  for (const row of field) {
    if (row.number === data.race.car_number) continue;
    const location = fieldPoint(row.number);
    if (!location) continue;
    const returning = Boolean(location.phase);
    const phase = returning
      ? location.inPit ? "IN PIT" : "ON TRACK"
      : pitPhaseAt(
          data.field_map?.drivers?.find((d) => d.number === row.number)?.pits,
          time,
        ).phase;
    const p = project(location);
    mapDots.push({
      ...p,
      ...row,
      inPit: location.inPit,
      outPit: phase === "OUT PIT",
      phase: location.phase,
      feedHeld: location.feedHeld,
      motionEstimated: location.motionEstimated,
      motionIllustrated: location.motionIllustrated,
      queueing: location.queueing,
      retirementScale: location.retirementScale,
      retirementOpacity: location.retirementOpacity,
      markerScale: pitMarkerScale(data.field_map?.drivers?.find(d => d.number === row.number)?.pits, time, returning ? location : null),
    });
  }
  const location = postRace ?? openingPositionAt(mapModel, time);
  const phase = pitPhaseAt(data.pits, Math.min(time, data.race.duration_s));
  const inPit = Boolean(state.pit || postRace?.inPit);
  $("circuit").closest(".circuit-panel").classList.toggle("in-pit", inPit);
  if (location) {
    const p = project(location),
      driver = { ...selectedDriver(), position: state.position };
    mapDots.push({
      ...p,
      ...driver,
      inPit,
      outPit: !postRace && phase.phase === "OUT PIT",
      phase: postRace?.phase,
      feedHeld: location.feedHeld,
      motionEstimated: location.motionEstimated,
      motionIllustrated: location.motionIllustrated,
      queueing: location.queueing,
      markerScale: pitMarkerScale(data.pits, time, postRace),
    });
    text(
      "map-signal",
      postRace
        ? `${postRace.phase === 'COOLDOWN' ? 'COOLDOWN LAP' : postRace.phase} · SIMULATED`
        : location.motionIllustrated ? 'SYNCHRONIZED OPENING · SIMULATED MAP'
        : state.pit
          ? "PIT ROUTE · APPROX."
          : phase.phase === "OUT PIT"
            ? "OUT PIT · BACK ON TRACK"
            : time < mapModel.opening.joinTime
              ? "OPENING ALIGNMENT · APPROX."
              : "TRACK-ALIGNED · APPROX.",
    );
  } else text("map-signal", "HAM LOCATION UNAVAILABLE");
  const names = $("map-labels").checked;
  mapLabels = [];
  const ordered = [...mapDots].sort(
    (a, b) =>
      Number(a.number === data.race.car_number) -
        Number(b.number === data.race.car_number) ||
      Number(a.number === hoverNumber) - Number(b.number === hoverNumber),
  );
  for (const dot of ordered) {
    const badge = driverBadge(dot, Math.min(w, h * 1.3), names, hoverNumber === dot.number);
    dot.r = badge.r;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, badge.r, 0, Math.PI * 2);
    ctx.globalAlpha = (dot.feedHeld ? 0.5 : 1) * (dot.retirementOpacity ?? 1);
    ctx.fillStyle = badge.colour;
    ctx.fill();
    ctx.setLineDash(dot.feedHeld ? [2, 2] : []);
    ctx.strokeStyle = dot.outPit
      ? "#94e1bb"
      : dot.inPit
        ? "#8db9ff"
        : dot.number === 44 || dot.number === hoverNumber
          ? "white"
          : "#10151b";
    ctx.lineWidth = dot.number === 44 || dot.inPit || dot.outPit ? 2 : 1;
    ctx.stroke();
    ctx.setLineDash([]);
    if (names && badge.r >= 5.5) {
      ctx.font = `bold ${badge.fontSize}px Arial,sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = badge.textColour;
      ctx.fillText(dot.acronym, dot.x, dot.y + 0.5);
      mapLabels.push({
        number: dot.number,
        x: dot.x - badge.r,
        y: dot.y - badge.r,
        w: badge.r * 2,
        h: badge.r * 2,
      });
    }
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const available = 1 + fieldCars.size;
  const retired = [...fieldCars.values()].filter((car) =>
    retiredAt(car, time),
  ).length;
  $("circuit").dataset.loadedDrivers = available;
  $("circuit").dataset.retiredDrivers = retired;
  $("circuit").dataset.labelCount = mapLabels.length;
  text(
    "field-map-status",
    !data.field?.drivers?.length
      ? 'HAM ONLY · POSITION DATA UNAVAILABLE'
      : !data.field_map?.drivers?.length
        ? 'HAM ONLY · FIELD MAP UNAVAILABLE'
      : postRace
        ? `${mapDots.length} CARS · FINISHERS RETURNING`
      : fieldLoading
        ? `LOADING FIELD ${available}/22`
        : `${mapDots.length}/${22 - retired} ACTIVE${retired ? ` · ${retired} DNF` : ""}${fieldFailures.size ? " · RETRY" : ""}`,
  );
  $("circuit").dataset.dotCount = mapDots.length;
  $("circuit").setAttribute(
    "aria-label",
    `${time < openingConfig.end_s ? "Synchronized opening map illustration" : postRace ? "Simulated finisher cooldown" : "Recorded field map"}: ${mapDots.map((d) => `${d.acronym ?? "HAM"}${d.inPit ? " in pit lane" : ""}`).join(", ")}`,
  );
}

function refreshPlaybackRange() {
  text("duration", clock(playbackEnd()));
  $("timeline").max = Math.ceil(playbackEnd() * 20) / 20;
  for (const marker of $("pit-markers").children) {
    if (marker.classList.contains("neutral-marker")) {
      marker.style.left = `${(100 * Number(marker.dataset.start)) / playbackEnd()}%`;
      marker.style.width = `${(100 * (Number(marker.dataset.end) - Number(marker.dataset.start))) / playbackEnd()}%`;
    } else
      marker.style.left = `${(100 * Number(marker.dataset.time)) / playbackEnd()}%`;
  }
  $("cooldown-band").style.left =
    `${(100 * data.race.duration_s) / playbackEnd()}%`;
}

async function loadFieldMap() {
  if (fieldLoading || !data?.field_map?.drivers?.length || !data.field?.drivers?.length) return;
  const preparingInitialField = !initialFieldPrepared;
  fieldLoading = true;
  if (preparingInitialField) $('play').disabled = true;
  text('field-map-status', `LOADING FIELD ${1 + fieldCars.size}/22`);
  $('field-map-retry').hidden = true;
  const pending = data.field_map.drivers.filter(d => d.number !== data.race.car_number && !fieldCars.has(d.number));
  try {
    fieldBuilder ??= createFieldBuilder({ reference });
    let cursor = 0;
    const next = async () => {
      while (cursor < pending.length) {
        const base = pending[cursor++];
        const metadata = {
          ...base,
          result: data.field.drivers.find(d => d.number === base.number)?.result,
          race_end_s: data.race.duration_s, finish_s: finishFor(base.number),
          opening_motion: base.number === 30 ? data.opening_motion : null,
          pit_order: data.pit_order,
          neutralisation: neutralisationIntervals(raceHistory, data.race.duration_s),
          synchronized_opening: openingConfig,
          queue_windows: queuePlans.filter(queue => queue.number === base.number),
        };
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
          const response = await fetch(`api/field-map.php?driver=${metadata.number}`, { cache: 'no-store', signal: controller.signal });
          if (!response.ok) throw Error('Map unavailable');
          const snapshot = await response.json();
          if (snapshot.driver_number !== metadata.number || snapshot.session_key !== data.race.session_key || snapshot.replay_start_utc !== data.race.start_utc) throw Error('Map clock mismatch');
          const car = await fieldBuilder.build(snapshot, metadata);
          if (!car) throw Error('Empty map');
          fieldCars.set(metadata.number, car); fieldFailures.delete(metadata.number);
        } catch { fieldFailures.add(metadata.number); }
        finally { clearTimeout(timeout); }
        render();
      }
    };
    await Promise.all([next(), next(), next()]);
  } catch {
    for (const driver of pending) if (!fieldCars.has(driver.number)) fieldFailures.add(driver.number);
  } finally {
    fieldLoading = false;
    initialFieldPrepared = true;
    if (preparingInitialField) $('play').disabled = false;
    refreshPlaybackRange();
    $('field-map-retry').hidden = !fieldFailures.size;
    render();
  }
}
$("field-map-retry").addEventListener("click", loadFieldMap);
$("map-labels").addEventListener("change", () => {
  if (data) drawMap();
});
$("circuit").addEventListener("pointermove", (event) => {
  const rect = $("circuit").getBoundingClientRect(),
    x = event.clientX - rect.x,
    y = event.clientY - rect.y;
  const labelHit = mapLabels.find(
    (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
  );
  const hit = mapDots
    .filter(
      (d) =>
        d.number === labelHit?.number ||
        Math.hypot(d.x - x, d.y - y) < (d.r ?? 9) + 2,
    )
    .sort(
      (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
    )[0];
  hoverNumber = hit?.number ?? null;
  $("map-tooltip").hidden = !hit;
  if (hit)
    text(
      "map-tooltip",
      `${hit.acronym} #${hit.number} · ${hit.position ? "P" + hit.position : "rank unavailable"}${hit.queueing ? " · PIT EXIT QUEUE" : hit.inPit ? " · IN PIT" : ""}${hit.motionIllustrated ? " · SYNCHRONIZED MAP (SIMULATED)" : ""}${hit.feedHeld ? " · LOCATION FEED HOLD" : ""}${hit.motionEstimated ? " · SPEED-BASED GRID ALIGNMENT (ESTIMATED)" : ""}${hit.phase ? " · SIMULATED RETURN" : ""}${hit.number === 44 ? " · telemetry" : " · map only"}`,
    );
  if (data) drawMap();
});
$("circuit").addEventListener("pointerleave", () => {
  hoverNumber = null;
  $("map-tooltip").hidden = true;
  if (data) drawMap();
});

function renderPositions() {
  const rows = fieldAt(data.field, time, data.race.duration_s);
  if (!rows.length) return;
  const final = time >= fieldRaceEnd();
  text(
    "positions-scope",
    final ? "FINAL CLASSIFICATION" : time >= data.race.duration_s ? "FINISHING FIELD" : "RECORDED POSITION FEED",
  );
  const conflict = rows.some((r) => r.conflict);
  const context = neutralisationContext(
    raceControlAt(raceHistory, Math.min(time, data.race.duration_s)),
    data.field_map,
    data.race_control?.events ?? [],
    time,
  );
  text(
    "positions-note",
    context
      ? context + (conflict ? " · feed updating" : "")
      : conflict
        ? "Source positions updating · duplicate ranks retained"
        : final ? 'Final positions locked · cooldown map order does not change results' : 'Driver arrows: places gained/lost from starting grid.', 
  );
  $("positions-note").title =
    (context ??
      "Recorded timing ranks, separate from approximate map positions") +
    (conflict
      ? " · Duplicate source ranks are retained while timing updates arrive"
      : "");
  const signature = JSON.stringify([
    [Boolean(state.pit), postRace?.phase],
    rows.map((r) => [
      r.number,
      r.position,
      r.status,
      r.conflict,
      Boolean(fieldPit(r.number)),
      Boolean(fieldPoint(r.number)?.stopped),
      Boolean(fieldPoint(r.number)?.queueing),
      retiredAt(fieldCars.get(r.number), time),
      postRace
        ? fieldPoint(r.number)?.phase
        : pitPhaseAt(
            data.field_map?.drivers?.find((d) => d.number === r.number)?.pits,
            time,
          ).phase,
    ]),
  ]);
  const timing = new Map(rows.map(r => [r.number, timingRow(data.timing, r, rows, time)]));
  const mode = $('gap-mode').value;
  const timingSignature = JSON.stringify(rows.map(r => { const a = timing.get(r.number); return [r.number, a.interval, a.gap, a.lap, a.completed?.lap, a.delta, fieldPoint(r.number)?.phase]; }));
  const fullSignature = signature + timingSignature + mode;
  if ($('timing-details').open) renderTimingDetails(rows, timing);
  if (fullSignature === positionSignature) return;
  positionSignature = fullSignature;
  const items = rows.map((row) => {
    const li = document.createElement("li");
    li.className = "position-row";
    li.dataset.driver = row.number;
    li.classList.toggle("selected", row.number === data.race.car_number);
    li.classList.toggle("pending", row.conflict);
    const returning = row.number === data.race.car_number ? postRace : fieldPoint(row.number)?.phase ? fieldPoint(row.number) : null;
    const phase = pitPhaseAt(
      data.field_map?.drivers?.find((d) => d.number === row.number)?.pits,
      time,
    );
    const inPit = returning ? Boolean(returning.inPit) : Boolean(fieldPit(row.number));
    const outPit = !returning && phase.phase === "OUT PIT";
    const retired = retiredAt(fieldCars.get(row.number), time);
    const queueing = Boolean(fieldPoint(row.number)?.queueing);
    const stopped =
      !returning && !inPit && !retired && fieldPoint(row.number)?.stopped;
    li.classList.toggle("retired", retired);
    li.classList.toggle("in-pit", inPit);
    li.classList.toggle("map-stopped", Boolean(stopped));
    if (row.number === data.race.car_number)
      li.setAttribute("aria-current", "true");
    li.style.setProperty("--team-colour", row.colour);
    li.title = `${row.name} · ${row.team}${row.number === data.race.car_number ? " · Telemetry selected" : " · Map and position data only"}`;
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
    const change = positionChange(row.start_position, row.position, row.status || (retired ? 'DNF' : ''));
    const gain = document.createElement('span');
    gain.className = 'position-change';
    gain.textContent = change.value == null && change.text !== '—' ? '—' : change.text;
    gain.dataset.direction = change.value > 0 ? 'up' : change.value < 0 ? 'down' : 'same';
    gain.title = change.label;
    li.title += ` · ${change.label}`;
    driver.append(code, gain, team);
    const status = document.createElement("span");
    status.className = "position-status";
    status.textContent = retired
      ? "DNF"
      : inPit
        ? returning?.phase === "PARKED"
          ? "PARKED"
          : queueing ? 'PIT EXIT' : "IN PIT"
        : outPit
          ? "OUT PIT"
          : row.status || (stopped ? "STOPPED" : `#${row.number}`);
    status.classList.toggle("pit-badge", inPit);
    status.classList.toggle("out-pit", outPit);
    if (retired)
      li.title +=
        " · DNF confirmed by final classification; map fades during recorded SC/VSC (illustrative recovery)";
    if (queueing) li.title += ' · Waiting in pit-exit queue; schematic alignment of recorded stationary period';
    if (stopped)
      li.title +=
        " · Approximate map coordinates stationary for at least 8 seconds; not a retirement timestamp";
    if (inPit)
      li.title += postRace
        ? ` · ${returning?.phase ?? "cooldown"} (simulated post-race motion)`
        : ` · In pit lane (recorded pit timing; approximate API window for other drivers)`;
    li.tabIndex = 0;
    li.setAttribute(
      "aria-label",
      `${row.acronym}, position ${row.position ?? "unknown"}${inPit ? ", in pit lane" : ""}. Focus to highlight on map; Hamilton telemetry stays selected.`,
    );
    li.addEventListener("pointerenter", () => {
      hoverNumber = row.number;
      drawMap();
    });
    li.addEventListener("pointerleave", () => {
      hoverNumber = null;
      drawMap();
    });
    li.addEventListener("focus", () => {
      hoverNumber = row.number;
      drawMap();
    });
    li.addEventListener("blur", () => {
      hoverNumber = null;
      drawMap();
    });
    const gap = document.createElement('span');
    gap.className = 'position-gap';
    const timingData = timing.get(row.number);
    gap.textContent = retired || row.status === 'DNF' ? '—' : gapText(timingData[mode]);
    gap.title = `${mode === 'interval' ? 'Gap to car ahead' : 'Gap to leader'} · recorded timing${timingData.observationTime == null ? ' unavailable' : ' at ' + clock(timingData.observationTime)}`;
    li.append(pos, stripe, driver, gap, status);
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
  const samples = postRace ? cooldownReadings.samples : data.telemetry;
  const a = Math.max(0, indexAt(samples, time - 15)), b = indexAt(samples, time);
  const points = samples.slice(a, b + 1);
  if (postRace && time > cooldownReadings.end) {
    points.push({ t: Math.max(time - 15, cooldownReadings.end), speed: 0 }, { t: time, speed: 0 });
  }
  ctx.strokeStyle = postRace ? '#91b9ed' : "#f34d58";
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
    if (!Array.isArray(next.field?.drivers)) next.field = null;
    if (!Array.isArray(next.field_map?.drivers)) next.field_map = null;
    data = next;
    setupSession();
  } catch (error) {
    setPlaying(false);
    data = null;
    for (const id of ['timeline', 'play', 'restart', 'playback-speed', 'lap-jump', 'jump-button']) $(id).disabled = true;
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
function togglePlayback() {
  if (!data || fieldLoading && !initialFieldPrepared) return;
  if (time >= playbackEnd()) seek(0);
  setPlaying(!playing);
  render();
}
$("play").addEventListener("click", togglePlayback);
$("restart").addEventListener("click", () => seek(0));
$("playback-speed").addEventListener("change", (e) => {
  speed = Number(e.target.value);
  lastFrame = null;
});
const timelineKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
const finishScrub = () => {
  if (!timelineScrubbing) return;
  timelineScrubbing = false;
  if (data) render();
};
$('timeline').addEventListener('pointerdown', () => { timelineScrubbing = true; });
window.addEventListener('pointerup', finishScrub);
window.addEventListener('pointercancel', finishScrub);
window.addEventListener('blur', finishScrub);
$('timeline').addEventListener('blur', finishScrub);
$('timeline').addEventListener('keydown', event => { if (timelineKeys.has(event.key)) timelineScrubbing = true; });
$('timeline').addEventListener('keyup', event => { if (timelineKeys.has(event.key)) finishScrub(); });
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
  if ($("data-notes").open || $("timing-details").open) return;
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
    } else {
      // Keep map motion at browser refresh rate; heavier readouts stay at 30 Hz.
      fieldFrame.clear();
      drawMap();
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

function renderTimingDetails(rows, timing) {
  const body = $('timing-body');
  text('timing-live-clock', clock(time));
  text('timing-play', time >= playbackEnd() && !playing ? 'Replay again' : playing ? 'Pause' : 'Play');
  $('timing-play').disabled = fieldLoading && !initialFieldPrepared;
  const signature = JSON.stringify(rows.map(r => [r.number, r.position, timing.get(r.number), retiredAt(fieldCars.get(r.number), time), fieldPoint(r.number)?.phase]));
  if (body.dataset.signature === signature) return;
  body.dataset.signature = signature;
  body.replaceChildren(...rows.map(r => {
    const a = timing.get(r.number), tr = document.createElement('tr');
    tr.classList.toggle('selected', r.number === 44);
    const phase = r.number === 44 ? postRace?.phase : fieldPoint(r.number)?.phase;
    const status = retiredAt(fieldCars.get(r.number), time) || r.status === 'DNF' ? 'DNF' : phase ?? (fieldPoint(r.number)?.queueing ? 'PIT EXIT QUEUE' : pitPhaseAt(data.field_map?.drivers?.find(d => d.number === r.number)?.pits, time).phase);
    const change = positionChange(r.start_position, r.position, status === 'DNF' ? 'DNF' : r.status);
    const values = [r.position ?? '—', r.start_position ?? '—', change.text, r.acronym, a.lap ?? '—', a.completed ? `${clock(a.completed.lap_time_s, true)} · L${a.completed.lap}` : '—', status === 'DNF' ? '—' : gapText(a.interval), status === 'DNF' ? '—' : gapText(a.gap), a.delta == null ? '—' : `${deltaText(a.delta)} / ${a.ahead}`, status];
    for (const v of values) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    tr.children[8].classList.toggle('delta-slower', a.delta > 0);
    tr.children[8].classList.toggle('delta-faster', a.delta < 0);
    return tr;
  }));
}
$('gap-mode').addEventListener('change', () => { if (data) renderPositions(); });
$('timing-open').addEventListener('click', () => {
  $('timing-details').showModal();
  if (data) renderPositions();
});
$('timing-close').addEventListener('click', () => $('timing-details').close());

$('timing-play').addEventListener('click', togglePlayback);

$('opening-replay').addEventListener('click', () => { if (data) seek(launchTime); });
