import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTravelSegment, travelAt, buildPitTravel, pitTravelAt } from '../public/assets/replay-motion.mjs';
import { buildMapModel, buildCooldown, cooldownAt, cooldownMotionSpeed, cooldownRoadDistance, mapPositionAt } from '../public/assets/replay-map.mjs';
import { buildFieldCar } from '../public/assets/replay-field-map.mjs';
import { cooldownOptions, pitExitQueueAssignments } from '../public/assets/replay-experience.mjs';
import { buildCooldownReadings, cooldownReadingsAt } from '../public/assets/replay-cooldown-telemetry.mjs';
import { pitBoxFor } from '../public/assets/replay-context.mjs';
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const fixture = read('./fixtures/sepang-map.json'), manifest = read('../data/field-map-11731.json'), order = read('../data/pit-order-11731.json');

test('travel segments meet exact anchors, preserve stops and bound speed without a step at acceleration joins', () => {
 const s = buildTravelSegment({t:2,along:10},{t:10,along:90},{maxSpeed:14,startSpeed:0,endSpeed:0});
 let last=10;
 for(let t=2;t<=10;t+=.01){const p=travelAt(s,t);assert.ok(p.distance>=last-1e-8);assert.ok(p.speed<=14+1e-8);assert.ok(p.speed>=0);last=p.distance;}
 assert.deepEqual(travelAt(s,2),{distance:10,speed:0});assert.deepEqual(travelAt(s,10),{distance:90,speed:0});
 for(const t of [s.start+s.rampIn,s.end-s.rampOut])assert.ok(Math.abs(travelAt(s,t-1e-5).speed-travelAt(s,t+1e-5).speed)<.001);
 const unlimited=buildTravelSegment({t:2,along:10},{t:10,along:90});assert.ok(Number.isFinite(travelAt(unlimited,5).speed));
 const stop=buildTravelSegment({t:2,along:10},{t:6,along:10});assert.deepEqual(travelAt(stop,4),{distance:10,speed:0});
});

test('all 71 field pit visits retain queue and box plateaux with bounded full-visit speed instead of short bursts', () => {
 const queues=pitExitQueueAssignments(manifest,390.083);let count=0;
 for(const meta of manifest.drivers.filter(d=>d.number!==44)){
  const snapshot=read(`../data/locations-11731/${meta.number}.json`),before=JSON.stringify(snapshot);
  const car=buildFieldCar(snapshot,{...meta,pit_order:order,queue_windows:queues.filter(q=>q.number===meta.number)},fixture.reference);
  const unit=5543/car.model.distances.at(-1);
  for(const w of car.model.pitProgress){
   assert.ok(w.motion.length);count++;
   for(const segment of w.motion){
    for(let t=segment.start;t<=segment.end;t+=.05){const p=travelAt(segment,t);assert.ok(p.speed*unit*3.6<=440.01,`Driver ${meta.number}, lap ${w.lap_number}, ${t}: bounded display speed`);assert.ok(p.distance>=-1e-7);}
   }
   for(const p of w.points.filter(p=>p.boxStop||p.exitQueue)){
    const segment=w.motion.find(s=>p.t>=s.start&&p.t<=s.end),position=travelAt(segment,p.t);
    assert.ok(Math.abs(position.distance-p.along)<1e-6,'Observed stop stays at its assigned box/queue');assert.ok(position.speed<1e-6,'No crawl during recorded plateau');
   }
  }
  assert.equal(JSON.stringify(snapshot),before);
 }
 assert.equal(count,71);
});

test('cooldown gauges share the dot distance derivative, including approach, limiter and parked endpoint', () => {
 const model=buildMapModel({...fixture,map_pit_fraction:pitBoxFor(order,44).fraction},fixture.reference);
 for(const n of [3,12,44,81]){
  const c=buildCooldown(model,fixture.race.duration_s,{...cooldownOptions(n),parkFraction:order.teams.find(t=>t.drivers.includes(n)).fraction}),unit=5543/model.distances.at(-1),series=buildCooldownReadings(model,c,15);
  for(let dt=.25;dt<c.duration-.25;dt+=.25){
   const t=c.raceEnd+dt,sample=cooldownReadingsAt(series,t).sample;
   assert.ok(Math.abs(sample.speed-cooldownMotionSpeed(c,dt)*unit*3.6)<=.51,'Instrument is the shared map speed, with integer rounding only');
   if(dt<c.roadSeconds-.01){const derivative=(cooldownRoadDistance(c,dt+.001)-cooldownRoadDistance(c,dt-.001))/.002;assert.ok(Math.abs(derivative-cooldownMotionSpeed(c,dt))<.01);}
   if(dt>c.roadSeconds+.01)assert.ok(cooldownMotionSpeed(c,dt)*unit*3.6<=80.0001);
  }
  const entry=c.roadSeconds;assert.ok(Math.abs(cooldownMotionSpeed(c,entry-.001)-cooldownMotionSpeed(c,entry+.001))*unit*3.6<.01);
  const pitSpeeds=[];for(let dt=entry;dt<c.duration;dt+=.1)pitSpeeds.push(cooldownMotionSpeed(c,dt));assert.ok(pitSpeeds.every((v,i)=>!i||v<=pitSpeeds[i-1]+1e-7),'Pit return never accelerates past the limiter');
  assert.equal(cooldownMotionSpeed(c,c.duration),0);assert.equal(cooldownAt(model,c,c.end).phase,'PARKED');
 }
});

// A missing feed must not be replaced by movement from the fitted pit profile.
test('pit smoothing holds the last displayed point through a source gap instead of inventing progress', () => {
 const data={...fixture,locations:fixture.locations.filter(p=>p.t<=3627||p.t>=3648)};
 const model=buildMapModel(data,fixture.reference),last=model.locations.findLast(p=>p.t<=3627);
 const anchor=mapPositionAt(model,last.t),short=mapPositionAt(model,last.t+1),held=mapPositionAt(model,last.t+3);
 assert.ok(anchor&&short&&held);assert.ok(Math.hypot(anchor.x-short.x,anchor.y-short.y)<1e-7);
 assert.equal(held.feedHeld,true);assert.ok(Math.hypot(anchor.x-held.x,anchor.y-held.y)<1e-7);
 assert.equal(mapPositionAt(model,last.t+11),null);
});

test('unmarked coordinate repeats do not create phantom pit stops', () => {
 const profile=buildPitTravel([{t:0,along:0},{t:1,along:4},{t:2,along:4},{t:4,along:10}],{startSpeed:2,endSpeed:2,maxSpeed:5});
 assert.equal(profile.length,1);assert.ok(pitTravelAt(profile,1.5).speed>0);
});
