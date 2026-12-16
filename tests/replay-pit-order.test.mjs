import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pitBoxFor, pitParkingFraction} from '../public/assets/replay-context.mjs';
import {buildMapModel, mapPositionAt} from '../public/assets/replay-map.mjs';
import {buildFieldCar, fieldCarAt, retiredAt, neutralisationIntervals} from '../public/assets/replay-field-map.mjs';
import {buildRaceControl} from '../public/assets/replay-race-control.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const order=read('../data/pit-order-11731.json'),field=read('../data/field-11731.json'),manifest=read('../data/field-map-11731.json'),fixture=read('./fixtures/sepang-map.json'),periods=neutralisationIntervals(buildRaceControl(read('../data/race-control-11731.json').events),6440.147);
test('FIA allocations cover all eleven teams and both cars; parking follows teams independently of classification',()=>{
 assert.equal(order.source.document,7);assert.equal(order.source.page,3);assert.equal(order.teams.length,11);
 assert.deepEqual(pitBoxFor(order,44).garages,[14,15,16]);assert.deepEqual(pitBoxFor(order,1).garages,[6,7,8]);
 for(const d of field.drivers){const box=pitBoxFor(order,d.number);assert.equal(box.team,d.team);assert.ok(box.fraction>0&&box.fraction<1);assert.equal(pitParkingFraction(order,d.number,1),pitParkingFraction(order,d.number,19));}
 assert.notEqual(pitParkingFraction(order,44,3),pitParkingFraction(order,16,4));
});
test('observed stationary pit stops anchor to the assigned team box while preserving timing and continuous joins',()=>{
 const fraction=pitBoxFor(order,44).fraction,before=JSON.stringify(fixture),model=buildMapModel({...fixture,map_pit_fraction:fraction},fixture.reference);
 let anchored=0;
 for(const w of model.pitProgress){
  const stops=w.points.filter(p=>p.boxStop);if(stops.length){anchored++;for(const p of stops)assert.ok(Math.abs(p.along-model.pitDistances.at(-1)*fraction)<1e-7);}
  for(const t of [w.start,w.end]){const a=mapPositionAt(model,t-.001),b=mapPositionAt(model,t+.001);if(a&&b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<2);}
 }
 assert.ok(anchored>=1);assert.equal(JSON.stringify(fixture),before);
});
test('confirmed retirements wait for a recorded caution, fade gradually and rewind deterministically',()=>{
 for(const [number,fadeStart,end] of [[77,1155.886,1161.886],[23,4801.786,4807.786],[63,5761.147,5767.147]]){
 const snapshot=read(`../data/locations-11731/${number}.json`),metadata={...manifest.drivers.find(d=>d.number===number),result:{dnf:true},race_end_s:6440.147,neutralisation:periods},car=buildFieldCar(snapshot,metadata,fixture.reference);
 assert.ok(Math.abs(car.retirement.fade_from_s-fadeStart)<1e-6);
 const waiting=fieldCarAt(car,car.retirement.confirmed_from_s-.01),fading=fieldCarAt(car,fadeStart+3);
 assert.equal(waiting.retirementOpacity,1);assert.ok(fading.retirementOpacity>0&&fading.retirementOpacity<1);assert.ok(Math.hypot(waiting.x-fading.x,waiting.y-fading.y)<1);
 assert.equal(retiredAt(car,end-.01),false);assert.equal(fieldCarAt(car,end+.01),null);assert.deepEqual(fieldCarAt(car,fadeStart+3),fading);
 const noCaution=buildFieldCar(snapshot,{...metadata,neutralisation:[]},fixture.reference);assert.ok(fieldCarAt(noCaution,end+100),'No invented recovery without a recorded caution');
 }
});
