"""Rebuild optional full-field map snapshots; stdlib only, never a runtime dependency.

Uses the existing reviewed session/clock manifest and Hamilton's reviewed pit windows.
A cache keeps captured API responses for audit/reproduction. No credentials are needed.
"""
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json
import time


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True, help='Raw API-response cache outside the repository')
    parser.add_argument('--retrieved-on', default=datetime.now(timezone.utc).date().isoformat())
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[1]
    field = json.loads((project/'data/field-11731.json').read_text())
    manifest_path = project/'data/field-map-11731.json'
    previous = json.loads(manifest_path.read_text())
    origin = datetime.fromisoformat(field['replay_start_utc'].replace('Z', '+00:00'))
    race_duration = previous.get('race_duration_s', 6440.147)
    timing_path = project/'data/timing-11731.json'
    timing = json.loads(timing_path.read_text()) if timing_path.exists() else {}
    last_finish = max([race_duration]+[d['finish_s'] for d in timing.get('drivers', []) if d.get('finish_s') is not None])
    finish = origin+timedelta(seconds=last_finish+2)
    args.cache.mkdir(parents=True, exist_ok=True)

    def fetch(name, endpoint, **params):
        url = 'https://api.openf1.org/v1/'+endpoint+'?'+urlencode(params)
        # OpenF1 comparison syntax has no additional '=' after the operator.
        url = url.replace('date%3E%3D=', 'date%3E').replace('date%3C%3D=', 'date%3C')
        path = args.cache/(name+('-through-'+str(round(last_finish)) if endpoint == 'location' else '')+'.json')
        if path.exists():
            raw = path.read_bytes()
        else:
            for attempt in range(7):
                try:
                    raw = urlopen(Request(url, headers={'User-Agent':'F1-student-replay-data-review'}), timeout=60).read()
                    path.write_bytes(raw)
                    break
                except (HTTPError, URLError, TimeoutError) as error:
                    if isinstance(error, HTTPError) and error.code not in (429, 500, 502, 503, 504):
                        raise
                    if attempt == 6:
                        raise
                    time.sleep(min(2**attempt, 12))
        rows = json.loads(raw)
        if not isinstance(rows, list):
            raise ValueError('Unexpected API response')
        return rows, {'url':url, 'response_sha256':sha256(raw).hexdigest()}

    pits, pit_source = fetch('pit', 'pit', session_key=field['session_key'])
    out = project/'data/locations-11731'
    out.mkdir(exist_ok=True)

    def build(driver):
        number = driver['number']
        if number == 44:
            return next(d for d in previous['drivers'] if d['number'] == 44)
        rows, source = fetch('locations-'+str(number), 'location', **{
            'session_key':field['session_key'], 'driver_number':number,
            'date>=':(origin-timedelta(seconds=2)).isoformat(), 'date<=':finish.isoformat()})
        samples = []
        last = float('-inf')
        for row in sorted(rows, key=lambda r:r['date']):
            if row['session_key'] != field['session_key'] or row['driver_number'] != number:
                raise ValueError('Mixed session/driver response')
            t = round((datetime.fromisoformat(row['date'])-origin).total_seconds(), 3)
            if t-last >= .75:
                samples.append([round(t*1000), row['x'], row['y']])
                last = t
        if not rows:
            raise ValueError('Empty driver location feed')
        final = max(rows, key=lambda r:r['date'])
        point = [round((datetime.fromisoformat(final['date'])-origin).total_seconds()*1000), final['x'], final['y']]
        if point[0] > samples[-1][0]:
            samples.append(point)
        snapshot = dict(version=1, session_key=field['session_key'], replay_start_utc=field['replay_start_utc'],
            driver_number=number, source=source, source_rows=len(rows),
            sampling='Recorded samples retained at least 0.75 seconds apart, plus final sample; no resampled coordinates',
            columns=['elapsed_ms', 'x', 'y'], samples=samples)
        payload = (json.dumps(snapshot, separators=(',', ':'))+'\n').encode()
        (out/(str(number)+'.json')).write_bytes(payload)
        windows = []
        for pit in pits:
            if pit['driver_number'] != number or not isinstance(pit.get('lane_duration'), (int, float)):
                continue
            exit_s = round((datetime.fromisoformat(pit['date'])-origin).total_seconds(), 3)
            windows.append(dict(entry_s=round(exit_s-pit['lane_duration'], 3), exit_s=exit_s,
                lap_number=pit['lap_number'], lane_s=pit['lane_duration'], stationary_s=pit.get('stop_duration'),
                quality='api_date_exit_minus_lane_duration'))
        grid = next((e['position'] for e in reversed(driver['events']) if e['t'] <= 0), None)
        print(driver['acronym'], len(rows), 'source ->', len(samples), 'retained', flush=True)
        return dict(number=number, grid_position=grid, pits=sorted(windows, key=lambda p:p['entry_s']),
            rows=len(samples), source_rows=len(rows), sha256=sha256(payload).hexdigest())

    with ThreadPoolExecutor(max_workers=2) as pool:
        drivers = list(pool.map(build, field['drivers']))
    manifest = {**previous, 'race_duration_s':race_duration, 'retrieved_on':args.retrieved_on,
        'pit_source':pit_source, 'drivers':sorted(drivers, key=lambda d:d['number'])}
    manifest_path.write_text(json.dumps(manifest, indent=2)+'\n')


if __name__ == '__main__':
    main()
