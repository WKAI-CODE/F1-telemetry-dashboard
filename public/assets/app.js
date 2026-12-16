const byId = (id) => document.getElementById(id);
let selectedData = null;
let controller = null;
let requestNumber = 0;
let samplePage = 0;
let metric = 'speed_kmh';
const PAGE_SIZE = 8;
const metricOptions = {
  speed_kmh: { title: 'SPEED / km/h', label: 'speed', max: 360 },
  rpm: { title: 'ENGINE SPEED / RPM', label: 'engine speed', max: 15000 },
  throttle_percent: { title: 'THROTTLE / %', label: 'throttle', max: 100 },
};
const compoundColours = { SOFT: '#ff514e', MEDIUM: '#e9c964', HARD: '#e5e7e6', INTERMEDIATE: '#86bd9c', WET: '#81b2dc' };

function lapTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const ms = Math.round(Math.max(0, seconds) * 1000);
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}
function shortTime(seconds) { return lapTime(seconds).replace(/\.\d{3}$/, ''); }
function show(id, value) { byId(id).textContent = value; }

function renderSamples() {
  if (!selectedData) return;
  const onlyMissing = byId('unavailable-only').checked;
  const filtered = onlyMissing ? selectedData.telemetry.filter(row => row.throttle_percent == null || row.brake_on == null) : selectedData.telemetry;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  samplePage = Math.max(0, Math.min(samplePage, pages - 1));
  const start = samplePage * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const rows = visible.map(sample => {
    const row = document.createElement('tr');
    const values = [sample.elapsed_s.toFixed(3), sample.speed_kmh, sample.rpm,
      sample.gear === 0 ? 'N' : sample.gear, sample.throttle_percent,
      sample.brake_on == null ? null : sample.brake_on ? 'ON' : 'OFF'];
    for (const [index, value] of values.entries()) {
      const cell = document.createElement('td');
      cell.textContent = value == null ? '—' : String(value);
      if (value == null) { cell.className = 'unavailable'; cell.title = 'Recorded channel unavailable; no replacement value has been invented'; }
      if (index === 4 && value != null) { cell.className = 'throttle-cell'; cell.style.setProperty('--throttle', `${value}%`); }
      if (index === 5 && value != null) cell.className = sample.brake_on ? 'brake-on' : 'brake-off';
      row.appendChild(cell);
    }
    return row;
  });
  byId('samples').replaceChildren(...rows);
  byId('samples-empty').hidden = filtered.length !== 0;
  show('preview-count', filtered.length === 0 ? 'No unavailable control readings in this lap.'
    : `${start + 1}–${start + visible.length} of ${filtered.length} ${onlyMissing ? 'samples with unavailable controls' : 'recorded samples'}`);
  show('page-label', `PAGE ${String(samplePage + 1).padStart(2, '0')} / ${String(pages).padStart(2, '0')}`);
  byId('samples-prev').disabled = samplePage === 0;
  byId('samples-next').disabled = samplePage >= pages - 1 || filtered.length === 0;
}

function renderChart() {
  if (!selectedData) return;
  const config = metricOptions[metric], lap = selectedData.lap;
  const duration = lap.end_elapsed_s - lap.start_elapsed_s;
  const runs = []; let run = [], previous = null;
  const finishRun = () => { if (run.length) runs.push(run); run = []; };
  for (const sample of selectedData.telemetry) {
    const value = sample[metric];
    if (!Number.isFinite(value)) { finishRun(); previous = null; continue; }
    if (previous && sample.elapsed_s - previous.elapsed_s > 1.5) finishRun();
    const x = Math.max(0, Math.min(760, (sample.elapsed_s - lap.start_elapsed_s) / duration * 760));
    const y = 219 - Math.max(0, Math.min(1, value / config.max)) * 218;
    run.push([x.toFixed(2), y.toFixed(2)]); previous = sample;
  }
  finishRun();
  const line = runs.map(points => 'M' + points.map(p => p.join(',')).join('L')).join(' ');
  const area = runs.map(points => `M${points[0][0]},219 L${points.map(p => p.join(',')).join('L')} L${points.at(-1)[0]},219 Z`).join(' ');
  byId('trace-line').setAttribute('d', line); byId('trace-area').setAttribute('d', area);
  byId('lap-chart').setAttribute('aria-label', `Recorded ${config.label} samples in lap ${lap.lap_number}. Unavailable readings and gaps break the line.`);
  show('chart-unit', config.title); show('chart-max', config.max.toLocaleString('en-US')); show('chart-mid', (config.max / 2).toLocaleString('en-US'));
  show('chart-time-mid', shortTime(duration / 2)); show('chart-time-end', shortTime(duration));
  document.querySelectorAll('[data-metric]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.metric === metric)));
}

function renderLap(data) {
  selectedData = data; samplePage = 0;
  const lap = data.lap;
  show('lap-heading', `Lap ${String(lap.lap_number).padStart(2, '0')} of ${data.race.total_laps} · ${data.driver.name}`);
  show('lap-badge', `LAP ${String(lap.lap_number).padStart(2, '0')}`);
  show('race-description', `${data.race.circuit_name} · ${data.driver.team} · Car ${data.driver.car_number}`);
  show('lap-time', lapTime(lap.reported_lap_time_s)); show('position', `P${lap.position_at_end}`);
  show('tyres', `${data.tyres.compound} · fitted ${data.tyres.is_new ? 'new' : 'used'}`);
  show('tyre-age', `Reported age at lap end: ${data.tyres.reported_age_lap_end} laps`);
  show('tyre-roundel', data.tyres.compound[0]); byId('tyre-roundel').style.setProperty('--tyre', compoundColours[data.tyres.compound] ?? '#b9c3c8');
  show('sample-count', `${data.sample_counts.telemetry.toLocaleString('en-US')} car readings`);
  show('location-count', `${data.sample_counts.locations.toLocaleString('en-US')} location readings`);
  const splits = [lap.sector1_recorded_s, lap.sector2_recorded_s, lap.sector3_recorded_s ?? lap.sector3_calculated_s];
  const splitTotal = splits.reduce((sum, value) => sum + (value ?? 0), 0);
  splits.forEach((value, i) => {
    const n = i + 1, calculated = n === 3 && lap.sector3_recorded_s == null && value != null;
    const quality = calculated ? 'CALCULATED' : value == null ? 'UNAVAILABLE' : n === 1 && data.quality.sector1 === 'provider_only' ? 'PROVIDER ONLY' : 'RECORDED';
    show(`sector-${n}`, lapTime(value)); show(`sector-${n}-quality`, quality);
    byId(`sector-${n}-quality`).classList.toggle('calculated', calculated);
    byId(`sector-${n}-quality`).title = calculated ? 'Lap duration minus sectors 1 and 2; the recorded sector 3 split is unavailable.' : quality === 'PROVIDER ONLY' ? 'Provider-only split; absent from the printed FIA split sheet.' : quality;
    byId(`sector-${n}-bar`).style.width = `${splitTotal ? (value ?? 0) / splitTotal * 100 : 0}%`;
  });
  const rows = data.telemetry;
  const peak = key => { const values = rows.map(r => r[key]).filter(Number.isFinite); return values.length ? Math.max(...values).toLocaleString('en-US') : '—'; };
  const complete = rows.filter(row => row.throttle_percent != null && row.brake_on != null).length;
  show('peak-speed', peak('speed_kmh')); show('peak-rpm', peak('rpm')); show('control-coverage', `${complete} / ${rows.length}`);
  const missing = rows.length - complete;
  show('quality-label', missing ? `${missing} sample${missing === 1 ? '' : 's'} with unavailable controls` : 'All control samples available');
  byId('quality-dot').classList.toggle('attention', missing > 0);
  const notes = ['Replay timestamps and map coordinates are approximate. Tyre age is reported lap usage, not measured wear.'];
  if (missing) notes.push(`${data.quality.invalid_throttle_samples} throttle and ${data.quality.invalid_brake_samples} brake readings are unavailable. Missing values stay —.`);
  if (data.quality.note) notes.push(data.quality.note);
  show('quality-note', notes.join(' '));
  show('timestamps', `${lap.start_utc} → ${lap.end_utc}`);
  byId('json-link').href = `api/lap.php?lap=${lap.lap_number}`;
  byId('replay-lap-link').href = `replay.html?lap=${lap.lap_number}`;
  document.querySelectorAll('[data-lap]').forEach(button => button.classList.toggle('active', Number(button.dataset.lap) === lap.lap_number));
  renderChart(); renderSamples(); byId('lap-result').hidden = false;
}

async function loadLap(value) {
  value = String(Number(value));
  const thisRequest = ++requestNumber;
  if (controller) controller.abort(); controller = new AbortController();
  selectedData = null; byId('lap-result').hidden = true; byId('samples').replaceChildren();
  byId('status').className = ''; show('status', `Loading lap ${value}…`); byId('load-button').disabled = true;
  try {
    const response = await fetch(`api/lap.php?lap=${encodeURIComponent(value)}`, { signal: controller.signal, cache: 'no-store' });
    const data = await response.json();
    if (thisRequest !== requestNumber) return;
    if (!response.ok) throw new Error(data.error || 'Could not load this lap.');
    renderLap(data); show('status', `Lap ${data.lap.lap_number} loaded from PostgreSQL through PHP.`);
  } catch (error) {
    if (error.name === 'AbortError' || thisRequest !== requestNumber) return;
    byId('status').className = 'error';
    show('status', error instanceof SyntaxError ? 'The server did not return JSON. Open this page through the PHP server, not VS Code Live Server.' : error.message);
  } finally { if (thisRequest === requestNumber) byId('load-button').disabled = false; }
}

byId('lap-form').addEventListener('submit', event => { event.preventDefault(); if (byId('lap-form').reportValidity()) loadLap(byId('lap-number').value); });
byId('unavailable-only').addEventListener('change', () => { samplePage = 0; renderSamples(); });
byId('samples-prev').addEventListener('click', () => { samplePage--; renderSamples(); });
byId('samples-next').addEventListener('click', () => { samplePage++; renderSamples(); });
document.querySelectorAll('[data-metric]').forEach(button => button.addEventListener('click', () => { metric = button.dataset.metric; renderChart(); }));
document.querySelectorAll('[data-lap]').forEach(button => button.addEventListener('click', () => { byId('lap-number').value = button.dataset.lap; loadLap(button.dataset.lap); }));
const requestedLap = new URL(location.href).searchParams.get('lap');
const initialLap = requestedLap != null && /^\d+$/.test(requestedLap) && Number(requestedLap) >= 1 && Number(requestedLap) <= 55 ? String(Number(requestedLap)) : '31';
byId('lap-number').value = initialLap; loadLap(initialLap);
