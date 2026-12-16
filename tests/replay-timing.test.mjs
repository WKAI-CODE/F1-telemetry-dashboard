import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { timingRow, sectorCardsAt, completedLapAt, gapText } from '../public/assets/replay-timing.mjs';
import { buildFieldCar, fieldCarAt } from '../public/assets/replay-field-map.mjs';
import { nearestOnPath, cooldownAt } from '../public/assets/replay-map.mjs';
import { pitMarkerScale, driverBadge } from '../public/assets/replay-context.mjs';
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const timing = read('../data/timing-11731.json'), manifest = read('../data/field-map-11731.json'), field = read('../data/field-11731.json'), profile = read('../data/opening-motion-30.json'), reference = read('./fixtures/sepang-map.json').reference;

test('sector cards reset only the active sector, lock completed splits and never reveal future splits', () => {
  const data = { laps: [
    {lap_number:1,start_s:0,end_s:60,s1:10,s2:20,s3:30},
    {lap_number:2,start_s:60,end_s:123,s1:11,s2:21,s3:null,s3_calculated:31},
    {lap_number:3,start_s:123,end_s:180,s1:9,s2:19,s3:29}],
    sectors: [
      {lap_number:1,sector_number:1,t:10},{lap_number:1,sector_number:2,t:30},{lap_number:1,sector_number:3,t:60},
      {lap_number:2,sector_number:1,t:71},{lap_number:2,sector_number:2,t:92},{lap_number:2,sector_number:3,t:123},
      {lap_number:3,sector_number:1,t:132},{lap_number:3,sector_number:2,t:151},{lap_number:3,sector_number:3,t:180}] };
  assert.deepEqual(sectorCardsAt(data,5).map(c=>c.value),[5,null,null]);
  assert.deepEqual(sectorCardsAt(data,10).map(c=>c.value),[10,0,null]);
  assert.deepEqual(sectorCardsAt(data,60).map(c=>c.value),[0,20,30]);
  assert.deepEqual(sectorCardsAt(data,71).map(c=>c.value),[11,0,30]);
  assert.deepEqual(sectorCardsAt(data,92).map(c=>c.value),[11,21,0]);
  assert.equal(sectorCardsAt(data,100)[2].value,8);
  assert.deepEqual(sectorCardsAt(data,123).map(c=>c.value),[0,21,31]);
  assert.match(sectorCardsAt(data,123)[2].note,/CALCULATED/);
  assert.deepEqual(sectorCardsAt(data,180).map(c=>c.phase),['complete','complete','complete']);
});
test('intervals follow the immediately preceding rank; stale and wrong-neighbour observations stay unavailable', () => {
 const snapshot={drivers:[{number:3,finish_s:100,laps:[{lap:1,start_s:0,end_s:50,lap_time_s:50}],intervals:[]},{number:44,finish_s:105,laps:[{lap:1,start_s:0,end_s:52,lap_time_s:52}],intervals:[[53,2.5,2.5,3,3]]}]}, rows=[{number:3,acronym:'VER',position:1},{number:44,acronym:'HAM',position:2}];
 assert.equal(timingRow(snapshot,rows[1],rows,52).interval,null);
 assert.equal(timingRow(snapshot,rows[1],rows,54).interval,2.5);
 assert.equal(timingRow(snapshot,rows[1],rows,54).delta,2);
 assert.equal(timingRow(snapshot,rows[1],rows,90).interval,null);
 assert.equal(timingRow(snapshot,rows[1],[{number:12,position:1},rows[1]],54).interval,null);
 assert.equal(completedLapAt(snapshot.drivers[1],51),null);
 assert.equal(gapText('+1 LAP'),'+1 LAP');assert.equal(gapText(null),'—');
});
test('recorded timing covers 22 drivers and individual finish boundaries; later finishers keep racing', () => {
 assert.equal(timing.drivers.length,22);assert.equal(timing.drivers.reduce((n,d)=>n+d.intervals.length,0),21448);
 const ver=timing.drivers.find(d=>d.number===3), per=timing.drivers.find(d=>d.number===11);
 assert.ok(ver.finish_s<6440.147);assert.ok(per.finish_s>6440.147);
 for(const d of timing.drivers){
  const meta={...manifest.drivers.find(m=>m.number===d.number),result:field.drivers.find(m=>m.number===d.number).result,finish_s:d.finish_s,race_end_s:6440.147};
  if(d.number===44)continue;
  const car=buildFieldCar(read(`../data/locations-11731/${d.number}.json`),meta,reference);
  if(d.finish_s==null){assert.equal(car.cooldown,null);continue;}
  assert.equal(fieldCarAt(car,d.finish_s-0.01).phase,undefined);
  assert.equal(fieldCarAt(car,d.finish_s+0.01).phase,'COOLDOWN');
  const a=fieldCarAt(car,d.finish_s),b=fieldCarAt(car,d.finish_s+.001);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<2);
  if(d.number===11)assert.equal(fieldCarAt(car,6445).phase,undefined);
  assert.ok(car.cooldown.roadSeconds>=98 && car.cooldown.roadSeconds<=126 && car.cooldown.pitSeconds>0 && car.cooldown.pitSeconds<=65);
 }
});
test('Lawson waits at a stable grid position, without a branch sweep, then restarts continuously from recorded speed', () => {
 const meta={...manifest.drivers.find(m=>m.number===30),opening_motion:profile}, snapshot=read('../data/locations-11731/30.json'), before=JSON.stringify(snapshot), car=buildFieldCar(snapshot,meta,reference);
 const openingA=fieldCarAt(car,10),openingB=fieldCarAt(car,20);assert.ok(openingA&&openingB);assert.ok(Math.hypot(openingA.x-openingB.x,openingA.y-openingB.y)<1);
 const a=fieldCarAt(car,350),b=fieldCarAt(car,385);assert.ok(a&&b);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1);assert.equal(b.stopped,true);
 let last=fieldCarAt(car,290);
 for(let t=290.05;t<401;t+=.05){const p=fieldCarAt(car,t);assert.ok(p);assert.ok(Math.hypot(last.x-p.x,last.y-p.y)<100,'no teleport at the grid or joins');last=p;}
 assert.equal(JSON.stringify(snapshot),before);
});
test('short retained-map gaps never blink, while missing telemetry rules stay separate', () => {
 for(const meta of manifest.drivers.filter(m=>m.number!==44)){
  const car=buildFieldCar(read(`../data/locations-11731/${meta.number}.json`),{...meta,opening_motion:meta.number===30?profile:null},reference);
  const rows=car.model.locations;
  for(let i=1;i<rows.length;i++)if(rows[i].t-rows[i-1].t>1.5 && rows[i].t-rows[i-1].t<=2.5 && !rows[i].unavailable && !rows[i-1].unavailable){
    for(let f=.1;f<1;f+=.2)assert.ok(fieldCarAt(car,rows[i-1].t+(rows[i].t-rows[i-1].t)*f),`driver ${meta.number} gap`);
  }
 }
});
test('pit markers reduce gradually; confirmed retirees stop, shrink and only then disappear', () => {
 const pits=[{entry_s:10,exit_s:30}];assert.equal(pitMarkerScale(pits,8),1);assert.equal(pitMarkerScale(pits,15),.72);assert.equal(pitMarkerScale(pits,32),1);assert.ok(pitMarkerScale(pits,9)>.72);
 const n=77,meta={...manifest.drivers.find(m=>m.number===n),result:{dnf:true},race_end_s:6440.147,neutralisation:[{kind:"sc",start:1155.886,end:1635.886}]},car=buildFieldCar(read(`../data/locations-11731/${n}.json`),meta,reference),start=car.retirement.stationary_from_s;
 const a=fieldCarAt(car,start+1),b=fieldCarAt(car,1158.886);assert.equal(a.stopped,true);assert.ok(b.retirementScale<a.retirementScale);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1);assert.equal(fieldCarAt(car,1161.886),null);assert.ok(fieldCarAt(car,start+2));
 assert.ok(driverBadge({...a,markerScale:.62},500).r<driverBadge(a,500).r);
});
