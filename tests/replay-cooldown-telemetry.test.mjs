import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMapModel,buildCooldown} from '../public/assets/replay-map.mjs';
import {cooldownOptions} from '../public/assets/replay-experience.mjs';
import {buildCooldownReadings,cooldownReadingsAt} from '../public/assets/replay-cooldown-telemetry.mjs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/sepang-map.json',import.meta.url)));
const model=buildMapModel(fixture,fixture.reference),cooldown=buildCooldown(model,fixture.race.duration_s,cooldownOptions(44));

test('cooldown instruments supply explicitly simulated, bounded readings only after the recorded finish',()=>{
 const before=JSON.stringify(fixture),series=buildCooldownReadings(model,cooldown,15);
 assert.equal(cooldownReadingsAt(series,cooldown.raceEnd),null);
 assert.equal(cooldownReadingsAt(series,cooldown.raceEnd-1),null);
 const speeds=new Set(),gears=new Set(),brakes=new Set();
 for(const row of series.samples){
  assert.equal(row.simulated,true);assert.ok(Number.isFinite(row.speed)&&row.speed>=0);assert.ok(row.rpm>=0&&row.rpm<=11800);assert.ok(row.gear>=0&&row.gear<=8);assert.ok(row.throttle>=0&&row.throttle<=48);assert.equal(typeof row.brake,'boolean');
  if(row.phase==='PIT RETURN')assert.ok(row.speed<=80);
  speeds.add(row.speed);gears.add(row.gear);brakes.add(row.brake);
 }
 assert.ok(speeds.size>20);assert.ok(gears.size>=3);assert.equal(brakes.size,2);assert.equal(JSON.stringify(fixture),before);
});
test('cooldown battery recovers partially, never overfills, stops charging when parked and is seek deterministic',()=>{
 const series=buildCooldownReadings(model,cooldown,15),first=cooldownReadingsAt(series,cooldown.raceEnd+.01),end=cooldownReadingsAt(series,cooldown.end);
 assert.ok(Math.abs(first.battery.value-15)<.01);assert.ok(end.battery.value>15&&end.battery.value<=37&&end.battery.value<100);
 let previous=15;
 for(const row of series.energy){assert.ok(row.value>=previous);assert.ok(row.value<=series.ceiling);previous=row.value;}
 const middle=cooldownReadingsAt(series,cooldown.raceEnd+30);assert.equal(middle.battery.mode,'CHARGING');
 assert.deepEqual(cooldownReadingsAt(series,cooldown.raceEnd+30),middle);
 assert.equal(end.battery.rate,0);assert.equal(end.battery.mode,'HOLD');assert.deepEqual(cooldownReadingsAt(series,cooldown.end+100),end);
 const full=buildCooldownReadings(model,cooldown,100);assert.equal(cooldownReadingsAt(full,cooldown.end).battery.value,100);
 const nearlyFull=buildCooldownReadings(model,cooldown,95);assert.ok(cooldownReadingsAt(nearlyFull,cooldown.end).battery.value>=95&&cooldownReadingsAt(nearlyFull,cooldown.end).battery.value<100);
});
test('pit entry readings ease to limiter speed and settle to zero with the parked engine off',()=>{
 const series=buildCooldownReadings(model,cooldown,15),entry=cooldown.raceEnd+cooldown.roadSeconds;
 const a=cooldownReadingsAt(series,entry-.01),b=cooldownReadingsAt(series,entry+.01);
 assert.ok(Math.abs(a.sample.speed-b.sample.speed)<=3);assert.ok(b.sample.speed<=80);
 const parked=cooldownReadingsAt(series,cooldown.end+.1);
 assert.deepEqual([parked.sample.speed,parked.sample.rpm,parked.sample.gear,parked.sample.throttle,parked.sample.brake],[0,0,0,0,false]);
});
