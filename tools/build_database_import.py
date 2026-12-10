"""Build the offline PostgreSQL import from the reviewed research CSV snapshot.

Usage: python tools/build_database_import.py --source-dir path/to/source
The release ZIP contains that source directory. No network or DB credentials needed.
"""
import argparse
import csv
import hashlib
import json
import shutil
import zipfile
from datetime import datetime
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATASET = 'hamilton_sepang_2026_review_20261203'
CSV_FILES = ['lap_review.csv','replay_lap_windows_reviewed.csv','tyre_stints_reviewed.csv',
             'car_telemetry_race.csv','car_positions_race.csv','sector_events_reviewed.csv',
             'pit_visits_reviewed.csv','position_events.csv']
JSON_FILES = ['audit_summary.json','retrieval_manifest.json','github_source_versions.json',
              'data_handling_policy.json','file_sha256.json']

def number(v):
    return Decimal(str(v)) if v not in ('',None) else None

def boolean(v):
    if v in ('True','true',True): return True
    if v in ('False','false',False): return False
    if v in ('',None): return None
    raise ValueError(f'Unexpected boolean: {v!r}')

def literal(v):
    if v is None: return 'NULL'
    if isinstance(v,bool): return 'TRUE' if v else 'FALSE'
    if isinstance(v,(int,Decimal)): return str(v)
    return "'"+str(v).replace("'","''")+"'"

def build(source):
    data=source/'data'
    def rows(name):
        with (data/name).open(newline='',encoding='utf-8') as f: return list(csv.DictReader(f))
    hashes=json.loads((source/'file_sha256.json').read_text())
    for name in CSV_FILES:
        assert hashlib.sha256((data/name).read_bytes()).hexdigest()==hashes['data/'+name], f'Source changed: {name}'
    audit=json.loads((source/'audit_summary.json').read_text())
    assert audit['race_car_samples']==24017 and audit['race_location_samples']==24404
    blocks=[]
    counts={}
    def insert(table,columns,values):
        counts[table]=len(values)
        for offset in range(0,len(values),400):
            chunk=values[offset:offset+400]
            blocks.append('INSERT INTO f1.'+table+' ('+', '.join(columns)+') VALUES\n'+
                ',\n'.join('('+', '.join(literal(v) for v in row)+')' for row in chunk)+
                '\nON CONFLICT DO NOTHING;\n')

    provenance=dict(openf1=json.loads((source/'retrieval_manifest.json').read_text()),
        tracinginsights_repository='TracingInsights/2026',
        tracinginsights_versions=json.loads((source/'github_source_versions.json').read_text()),
        source_csv_sha256={n:hashes['data/'+n] for n in CSV_FILES},
        clock_policy='UTC samples; OpenF1 approximate lap windows; no sesT/lST/lSD joins',
        actual_battery_available=False)
    insert('source_datasets',['dataset_key','reviewed_on','description','provenance'],[
        (DATASET,'2026-12-03','Reviewed Hamilton race snapshot; recorded, calculated and unavailable fields stay distinct',json.dumps(provenance,separators=(',',':')))])
    insert('races',['race_id','event_name','circuit_name','event_date','display_timezone','total_laps','openf1_meeting_key','openf1_session_key','replay_start_utc','replay_end_utc'],[
        (1,'Formula 1 Gulf Air Bahrain Grand Prix in Malaysia 2026','Sepang International Circuit','2026-10-04','Asia/Kuala_Lumpur',55,1308,11731,audit['approximate_race_start_utc'],audit['approximate_race_end_utc'])])
    insert('drivers',['driver_id','full_name','abbreviation'],[(1,'Lewis Hamilton','HAM')])
    insert('race_entries',['race_id','driver_id','dataset_key','car_number','team_name','grid_position','finish_position','reported_elapsed_s'],[
        (1,1,DATASET,44,'Ferrari',2,3,Decimal('6439.727'))])
    tyre=rows('tyre_stints_reviewed.csv')
    assert [(r['lap_start'],r['lap_end']) for r in tyre]==[('1','31'),('32','43'),('44','55')]
    insert('tyre_stints',['race_id','driver_id','stint_number','first_lap','last_lap','compound','is_new','reported_age_first_lap_end','reported_age_last_lap_end','prior_age_calculated_laps','quality_note'],[
        (1,1,int(r['stint']),int(r['lap_start']),int(r['lap_end']),r['compound'],boolean(r['fresh']),int(r['reported_life_first_lap_end']),int(r['reported_life_last_lap_end']),int(r['prior_age_calculated']),
         'Reviewed boundaries; age is reported lap usage, not wear; prior usage is calculated') for r in tyre])
    laps=rows('lap_review.csv'); windows={int(r['lap']):r for r in rows('replay_lap_windows_reviewed.csv')}
    assert len(laps)==len(windows)==55
    assert sum(number(r['duration_tracing_s']) for r in laps)==Decimal('6439.727')
    lap_values=[]
    for r in laps:
        n=int(r['lap']); w=windows[n]
        lap_values.append((1,1,n,int(r['stint_reviewed']),w['replay_start_utc'],w['replay_end_utc'],w['boundary_quality'],
            number(r['duration_tracing_s']),number(r['duration_openf1_s']),number(r['sector1_openf1_s']),number(r['sector2_openf1_s']),number(r['sector3_openf1_s']),number(r['sector3_calculated_remainder_s']),
            'provider_only' if n==1 else 'recorded','unavailable_with_calculated_remainder' if n==2 else 'recorded',int(r['position_lap_end']),int(r['tyre_life_reported_lap_end']),r['sector_note']))
    insert('laps',['race_id','driver_id','lap_number','stint_number','replay_start_utc','replay_end_utc','boundary_quality','reported_lap_time_s','openf1_lap_time_s','sector1_recorded_s','sector2_recorded_s','sector3_recorded_s','sector3_calculated_s','sector1_quality','sector3_quality','position_at_end','reported_tyre_age_lap_end','quality_note'],lap_values)
    insert('sector_events',['race_id','driver_id','lap_number','sector_number','event_utc','elapsed_s','quality','source_note'],[
        (1,1,int(r['lap']),int(r['sector']),r['event_utc'] or None,number(r['event_elapsed_s']),r['quality'],r['source']) for r in rows('sector_events_reviewed.csv')])
    cars=rows('car_telemetry_race.csv')
    assert len(cars)==24017 and len({r['date_utc'] for r in cars})==24017
    assert sum(r['throttle_percent']=='' for r in cars)==43
    assert sum(r['brake_on']=='' for r in cars)==70
    insert('telemetry_samples',['race_id','driver_id','recorded_at','approximate_lap_number','elapsed_s','speed_kmh','rpm','gear','throttle_percent','brake_on','throttle_raw','brake_raw','drs_raw','throttle_quality','brake_quality'],[
        (1,1,r['date_utc'],int(r['approximate_openf1_lap']),number(r['elapsed_from_openf1_approximate_start_s']),number(r['speed_kmh']),number(r['rpm']),number(r['gear']),number(r['throttle_percent']),boolean(r['brake_on']),number(r['throttle_raw']),number(r['brake_raw']),number(r['drs_raw']),r['throttle_quality'],r['brake_quality']) for r in cars])
    locations=rows('car_positions_race.csv')
    assert len(locations)==24404 and len({r['date_utc'] for r in locations})==24404
    insert('location_samples',['race_id','driver_id','recorded_at','approximate_lap_number','elapsed_s','x','y','z'],[
        (1,1,r['date_utc'],int(r['approximate_openf1_lap']),number(r['elapsed_from_openf1_approximate_start_s']),int(r['x']),int(r['y']),number(r['z'])) for r in locations])
    stops=rows('pit_visits_reviewed.csv')
    insert('pit_stops',['race_id','driver_id','stop_number','lap_number','next_stint_number','entry_utc','exit_utc','openf1_event_utc','reported_lane_time_s','reported_stationary_time_s','proposed_tyre_switch_utc','switch_quality','exact_fitting_time_known'],[
        (1,1,i,int(r['pit_lap']),i+1,r['feed_pit_entry_utc'],r['feed_pit_exit_utc'],r['openf1_pit_event_utc'],number(r['official_pit_lane_duration_s']),number(r['provider_standstill_s']),r['proposed_display_switch_utc'],r['switch_quality'],boolean(r['exact_tyre_fitting_time_available'])) for i,r in enumerate(stops,1)])
    insert('position_events',['race_id','driver_id','recorded_at','position','before_replay_start','within_replay_window'],[
        (1,1,r['date'],int(r['position']),boolean(r['before_approximate_race_start']),boolean(r['within_approximate_race_window'])) for r in rows('position_events.csv')])
    schema=(ROOT/'database/schema.sql').read_text()
    validation=(ROOT/'database/validate_import.sql').read_text()
    guard="""-- START DATABASE GUARD
DO $database_guard$
BEGIN
    IF current_database() <> 'f1_telemetry' THEN
        RAISE EXCEPTION 'Select the f1_telemetry database before running this import. No data was imported.';
    END IF;
END;
$database_guard$;
-- END DATABASE GUARD
"""
    sql='-- Generated from the reviewed snapshot; do not edit data rows manually.\n-- Run the WHOLE file in pgAdmin Query Tool, connected to f1_telemetry.\nBEGIN;\nSET LOCAL TIME ZONE \'UTC\';\n'+guard+schema+'\n'+''.join(blocks)+'\n'+validation+"""
SELECT setval(pg_get_serial_sequence('f1.races','race_id'), (SELECT max(race_id) FROM f1.races));
SELECT setval(pg_get_serial_sequence('f1.drivers','driver_id'), (SELECT max(driver_id) FROM f1.drivers));
COMMIT;
SELECT 'Hamilton import complete. Run validate_import.sql to see the row-count summary.' AS status;
"""
    out=ROOT/'database/generated'
    out.mkdir(parents=True,exist_ok=True)
    (out/'hamilton_import.sql').write_text(sql,encoding='utf-8')
    manifest=dict(dataset_key=DATASET,reviewed_on='2026-12-03',counts=counts,
        import_sql_sha256=hashlib.sha256(sql.encode()).hexdigest(),source_csv_sha256=provenance['source_csv_sha256'],
        schema_sha256=hashlib.sha256(schema.encode()).hexdigest(),validation_sha256=hashlib.sha256(validation.encode()).hexdigest(),
        notes=['UTC replay is approximate, not certified millisecond timing','No battery data generated','Invalid controls remain NULL; raw values retained','Separate simulated battery planned for later'])
    (out/'import_manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    package=ROOT/'database/hamilton-import.zip'
    with zipfile.ZipFile(package,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        # Fixed archive metadata keeps regeneration deterministic.
        def add(name,content):
            info=zipfile.ZipInfo(name,date_time=(2026,12,10,0,0,0)); info.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(info,content,compresslevel=9)
        add('hamilton_import.sql',sql)
        add('import_manifest.json',json.dumps(manifest,indent=2)+'\n')
        add('validate_import.sql',validation)
        add('README.txt','Extract this ZIP. In pgAdmin create/select f1_telemetry, open Query Tool, open hamilton_import.sql, and execute the WHOLE script. See database/README.md in the GitHub repository for detailed steps.\n')
        for name in CSV_FILES: add('source/data/'+name,(data/name).read_bytes())
        for name in JSON_FILES: add('source/'+name,(source/name).read_bytes())
    with zipfile.ZipFile(package) as z: assert z.testzip() is None
    return dict(manifest=manifest,package_bytes=package.stat().st_size,sql_bytes=len(sql.encode()))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir',type=Path,required=True)
    args=parser.parse_args()
    print(json.dumps(build(args.source_dir.resolve()),indent=2))
