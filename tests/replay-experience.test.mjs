import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gridLaunchAt,positionChange,cooldownOptions} from '../public/assets/replay-experience.mjs';
import {buildMapModel,buildCooldown,cooldownAt} from '../public/assets/replay-map.mjs';
import {fieldAt} from '../public/assets/replay-core.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const fixture=read('./fixtures/sepang-map.json');

test('default grid launch follows a sustained recorded stop, without relabelling the staggered prelude',()=>{
 const telemetry=[];
 for(let t=0;t<=80;t+=.25)telemetry.push({t,speed:t<2||t>=30&&t<60?0:100});
 const data={laps:[{lap_number:1,start_s:0,end_s:20},{lap_number:2,start_s:20,end_s:65}],telemetry};
 assert.equal(gridLaunchAt(data),60);assert.equal(data.telemetry[0].t,0);
 assert.equal(gridLaunchAt({laps:data.laps,telemetry:[{t:30,speed:0},{t:60,speed:100}]}),0,'A large feed gap cannot establish a launch');
 assert.equal(gridLaunchAt({laps:[],telemetry:[]}),0);
});
test('position change compares the original grid with current/final results and keeps non-finishes explicit',()=>{
 assert.equal(positionChange(11,7).text,'↑4');assert.equal(positionChange(2,3).text,'↓1');assert.equal(positionChange(1,1).text,'=');
 assert.equal(positionChange(19,22,'DNF').text,'DNF');assert.equal(positionChange(null,3).value,null);
});
test('cooldown profiles vary by car, remain positive/continuous and give the same result after seeking',()=>{
 const model=buildMapModel(fixture,fixture.reference),durations=new Set();
 for(const n of [1,3,5,6,10,11,12,14,16,18,27,30,31,41,43,44,55,81,87]){
  const options=cooldownOptions(n),c=buildCooldown(model,fixture.race.duration_s,options);durations.add(options.roadSeconds);
  assert.deepEqual(options,cooldownOptions(n));let previous=0;
  for(let t=.1;t<c.roadSeconds;t+=.25){const p=cooldownAt(model,c,c.raceEnd+t);assert.ok(p.roadFraction>=previous);assert.ok(p.roadFraction<1);previous=p.roadFraction;}
  const joined=cooldownAt(model,c,c.raceEnd+c.roadSeconds-.001),pit=cooldownAt(model,c,c.raceEnd+c.roadSeconds+.001);assert.ok(Math.hypot(joined.x-pit.x,joined.y-pit.y)<2);
  assert.deepEqual(cooldownAt(model,c,c.raceEnd+30),cooldownAt(model,c,c.raceEnd+30));
 }
 assert.ok(durations.size>=10);
});
test('simulated cars can pass in cooldown while final timing positions stay fixed',()=>{
 const model=buildMapModel(fixture,fixture.reference),end=fixture.race.duration_s;
 const slower=buildCooldown(model,end,cooldownOptions(3)),faster=buildCooldown(model,end+2.2,cooldownOptions(12));
 const earlyA=cooldownAt(model,slower,end+2.3).roadFraction,earlyB=cooldownAt(model,faster,end+2.3).roadFraction;
 const lateA=cooldownAt(model,slower,end+70).roadFraction,lateB=cooldownAt(model,faster,end+70).roadFraction;
 assert.ok(earlyA>earlyB);assert.ok(lateB>lateA,'Faster later car passes on the simulated road');
 const field={drivers:[{number:3,events:[{t:0,position:1}],result:{position:1}},{number:12,events:[{t:0,position:2}],result:{position:2}}]};
 assert.deepEqual(fieldAt(field,end+3,end).map(r=>r.number),[3,12]);assert.deepEqual(fieldAt(field,end+70,end).map(r=>r.number),[3,12]);
});
