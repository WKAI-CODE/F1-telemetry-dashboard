const byId = (id) => document.getElementById(id);
let selectedData = null;
let controller = null;
let requestNumber = 0;

function lapTime(seconds) {
  if (seconds === null) return '—';
  const ms = Math.round(seconds * 1000);
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}

function renderSamples() {
  if (!selectedData) return;
  const all = selectedData.telemetry;
  const filtered = byId('unavailable-only').checked
    ? all.filter((row) => row.throttle_percent === null || row.brake_on === null)
    : all;
  const visible = filtered.slice(0, 10);
  byId('samples').replaceChildren();
  for (const sample of visible) {
    const row = document.createElement('tr');
    const values = [sample.elapsed_s.toFixed(3), sample.speed_kmh, sample.rpm,
      sample.gear, sample.throttle_percent,
      sample.brake_on === null ? null : (sample.brake_on ? 'ON' : 'OFF')];
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = value === null ? '—' : String(value);
      if (value === null) { cell.className = 'unavailable'; cell.title = 'Reading unavailable'; }
      row.appendChild(cell);
    }
    byId('samples').appendChild(row);
  }
  byId('preview-count').textContent = filtered.length === 0
    ? 'No unavailable control readings in this lap.'
    : `Showing the first ${visible.length} of ${filtered.length} ${byId('unavailable-only').checked ? 'samples with unavailable controls' : 'recorded samples'}.`;
}

function renderLap(data) {
  selectedData = data;
  const lap = data.lap;
  byId('lap-heading').textContent = `Lap ${lap.lap_number} of ${data.race.total_laps} · ${data.driver.name}`;
  byId('race-description').textContent = `${data.race.circuit_name} · ${data.driver.team} · Car ${data.driver.car_number}`;
  byId('lap-time').textContent = lapTime(lap.reported_lap_time_s);
  byId('position').textContent = `P${lap.position_at_end}`;
  byId('tyres').textContent = `${data.tyres.compound} · fitted ${data.tyres.is_new ? 'new' : 'used'}`;
  byId('tyre-age').textContent = `Reported age at lap end: ${data.tyres.reported_age_lap_end} laps`;
  byId('sample-count').textContent = `${data.sample_counts.telemetry} car readings`;
  byId('location-count').textContent = `${data.sample_counts.locations} approximate location readings`;
  byId('sector-1').textContent = lapTime(lap.sector1_recorded_s) + (data.quality.sector1 === 'provider_only' ? ' (provider only)' : '');
  byId('sector-2').textContent = lapTime(lap.sector2_recorded_s);
  byId('sector-3').textContent = lap.sector3_recorded_s === null && lap.sector3_calculated_s !== null
    ? `${lapTime(lap.sector3_calculated_s)} (calculated; recorded split unavailable)`
    : lapTime(lap.sector3_recorded_s);
  const notes = ['Replay timestamps and map coordinates are approximate. Tyre age is reported lap usage, not measured wear.'];
  if (data.quality.invalid_throttle_samples || data.quality.invalid_brake_samples) {
    notes.push(`Unavailable controls: ${data.quality.invalid_throttle_samples} throttle and ${data.quality.invalid_brake_samples} brake readings. Missing values show as —.`);
  }
  if (data.quality.note) notes.push(data.quality.note);
  byId('quality-note').textContent = notes.join(' ');
  byId('timestamps').textContent = `${lap.start_utc} → ${lap.end_utc}`;
  byId('json-link').href = `api/lap.php?lap=${lap.lap_number}`;
  renderSamples();
  byId('lap-result').hidden = false;
}

async function loadLap(value) {
  const thisRequest = ++requestNumber;
  if (controller) controller.abort();
  controller = new AbortController();
  selectedData = null;
  byId('lap-result').hidden = true;
  byId('samples').replaceChildren();
  byId('status').className = '';
  byId('status').textContent = `Loading lap ${value}…`;
  byId('load-button').disabled = true;
  try {
    const response = await fetch(`api/lap.php?lap=${encodeURIComponent(value)}`, { signal: controller.signal });
    const data = await response.json();
    if (thisRequest !== requestNumber) return;
    if (!response.ok) throw new Error(data.error || 'Could not load this lap.');
    renderLap(data);
    byId('status').textContent = `Lap ${data.lap.lap_number} loaded from PostgreSQL through PHP.`;
  } catch (error) {
    if (error.name === 'AbortError' || thisRequest !== requestNumber) return;
    byId('status').className = 'error';
    byId('status').textContent = error instanceof SyntaxError
      ? 'The server did not return JSON. Open this page through the PHP server, not VS Code Live Server.'
      : error.message;
  } finally {
    if (thisRequest === requestNumber) byId('load-button').disabled = false;
  }
}

byId('lap-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (byId('lap-form').reportValidity()) loadLap(byId('lap-number').value);
});
byId('unavailable-only').addEventListener('change', renderSamples);
const initialLap = new URL(window.location.href).searchParams.get('lap') ?? '31';
byId('lap-number').value = initialLap;
loadLap(initialLap);
