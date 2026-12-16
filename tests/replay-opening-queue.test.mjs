import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMapModel,mapPositionAt,buildSynchronizedOpening,openingPositionAt} from '../public/assets/replay-map.mjs';
import {buildFieldCar,fieldCarAt} from '../public/assets/replay-field-map.mjs';
import {pitExitQueueAssignments} from '../public/assets/replay-experience.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const manifest=read('../data/field-map-11731.json'),order=read('../data/pit-order-11731.json'),profile=read('../data/opening-motion-30.json'),reference=read('./fixtures/sepang-map.json').reference,opening={start_s:5.522,end_s:120},queues=pitExitQueueAssignments(manifest,390.083);
function carFor(number){const meta=manifest.drivers.find(d=>d.number===number);return buildFieldCar(read(`../data/locations-11731/${number}.json`),{...meta,pit_order:order,synchronized_opening:opening,opening_motion:number===30?profile:null,queue_windows:queues.filter(q=>q.number===number)},reference);}

test('all 22 map dots hold together, move from one shared launch and rejoin the unchanged clock smoothly',()=>{
 const selected=read('./fixtures/hamilton-opening.json'),before=JSON.stringify(selected),ham=buildMapModel(selected,reference);ham.synchronizedOpening=buildSynchronizedOpening(ham,opening);
 const models=[ham,...manifest.drivers.filter(d=>d.number!==44).map(d=>carFor(d.number).model)];assert.equal(models.length,22);
 for(const model of models){
  const waiting=openingPositionAt(model,4),signal=openingPositionAt(model,opening.start_s),moving=openingPositionAt(model,opening.start_s+1);
  assert.ok(waiting&&signal&&moving);assert.ok(Math.hypot(waiting.x-signal.x,waiting.y-signal.y)<1e-7);
  assert.ok(Math.hypot(moving.x-signal.x,moving.y-signal.y)>1,'Every car moves in the first shared second');
  const justAfter=openingPositionAt(model,opening.start_s+.001);assert.ok(Math.hypot(justAfter.x-signal.x,justAfter.y-signal.y)<1,'No jump at the shared signal');
  const end=openingPositionAt(model,120),raw=mapPositionAt(model,120);assert.deepEqual(end,raw);
  const beforeEnd=openingPositionAt(model,119.999);assert.ok(Math.hypot(beforeEnd.x-end.x,beforeEnd.y-end.y)<2,'No reset when source timing resumes');
 }
 assert.equal(JSON.stringify(selected),before);
});
test('synchronized opening never runs its illustrative source-time mapping backwards and supports deterministic seeking',()=>{
 for(const number of [3,12,30,41]){
  const model=carFor(number).model;let previous=-Infinity;
  for(let t=opening.start_s+.01;t<120;t+=.1){const p=openingPositionAt(model,t);assert.ok(p);assert.ok(p.sourceTime>=previous);previous=p.sourceTime;}
  assert.deepEqual(openingPositionAt(model,30),openingPositionAt(model,30));
 }
});
test('lap-2 long waits form an ordered pit-exit queue beyond the garages, while short service stops remain at team boxes',()=>{
 assert.deepEqual(queues.map(q=>q.number),[81,5,18,27,11]);
 for(const q of queues){
  const car=carFor(q.number),w=car.model.pitProgress.find(p=>p.lap_number===2),total=car.model.pitDistances.at(-1),box=order.teams.find(t=>t.drivers.includes(q.number));
  const points=w.points.filter(p=>p.exitQueue);assert.ok(points.length>1);
  for(const point of points)assert.ok(Math.abs(point.along/total-q.fraction)<1e-8);
  assert.ok(q.fraction>Math.max(...order.teams.map(t=>t.fraction)));
  const queued=fieldCarAt(car,(w.queue_start_s+w.queue_end_s)/2);assert.equal(queued.queueing,true);assert.equal(queued.inPit,true);
  const service=w.points.filter(p=>p.boxStop);if(q.number===11)assert.equal(service.length,0,'No unobserved Perez service plateau is invented');else {
   assert.ok(service.length>1);for(const point of service)assert.ok(Math.abs(point.along/total-box.fraction)<1e-8);
   assert.ok(service.at(-1).t<w.queue_start_s);
  }
 }
});
test('queue arrival, hold and release preserve continuous lane motion without changing source windows',()=>{
 for(const q of queues){
  const metadata=manifest.drivers.find(d=>d.number===q.number),before=JSON.stringify(metadata.pits),car=carFor(q.number),w=car.model.pitProgress.find(p=>p.lap_number===2);
  for(const t of [w.start,w.queue_start_s,w.queue_end_s,w.end]){const a=mapPositionAt(car.model,t-.001),b=mapPositionAt(car.model,t+.001);if(a&&b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<5);}
  const a=fieldCarAt(car,w.queue_start_s+1),b=fieldCarAt(car,w.queue_end_s-1);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-6);
  assert.equal(JSON.stringify(metadata.pits),before);
 }
});
