import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStartContext, startContextAt } from '../public/assets/replay-start-context.mjs';
function sampleData() {
 const telemetry=[{t:330.5,speed:4}];for(let t=331.202;t<389.923;t+=1)telemetry.push({t,speed:0});telemetry.push({t:389.923,speed:0},{t:390.083,speed:4},{t:390.323,speed:12});
 return {race:{session_key:11731},laps:[{lap_number:2,start_s:157.191,end_s:392.859},{lap_number:3,start_s:392.859,end_s:534.469}],race_control:{events:[{t:216.886,message:'STANDING START'}]},telemetry};
}
test('opening context follows announcement, observed grid wait, launch and lap-3 crossing without revealing later phases',()=>{
 const data=sampleData(),before=JSON.stringify(data),model=buildStartContext(data);
 assert.equal(model.wait_s,331.202);assert.equal(model.launch_s,390.083);assert.equal(model.lap3_s,392.859);
 assert.equal(model.end_s,400.859);
 for(const [t,phase] of [[200,null],[216.885,null],[216.886,'forming'],[331.201,'forming'],[331.202,'waiting'],[390.082,'waiting'],[390.083,'launching'],[392.858,'launching'],[392.859,'racing'],[400.858,'racing'],[400.859,null],[534.468,null],[534.469,null]])assert.equal(startContextAt(model,t)?.id??null,phase);
 assert.equal(JSON.stringify(data),before);assert.deepEqual(startContextAt(model,350),startContextAt(model,350));
});
test('a normal stop, a stale feed or another event cannot be labelled as this standing start',()=>{
 const missing=sampleData();missing.race_control=null;assert.equal(buildStartContext(missing),null);
 const other=sampleData();other.race.session_key=999;assert.equal(buildStartContext(other),null);
 const stale=sampleData();stale.telemetry=[{t:331.202,speed:0},{t:390.083,speed:4}];assert.equal(buildStartContext(stale,390.083),null);
 const moving=sampleData();moving.telemetry=moving.telemetry.map(s=>({...s,speed:10}));assert.equal(buildStartContext(moving,390.083),null);
 const noLap=sampleData();noLap.laps=noLap.laps.slice(0,1);assert.equal(buildStartContext(noLap),null);
});
test('launch explanation does not mislabel the timing lap or blame the earlier software delay for the grid wait',()=>{
 const model=buildStartContext(sampleData());const wait=startContextAt(model,350),launch=startContextAt(model,391),racing=startContextAt(model,400);
 assert.match(wait.detail,/standing start/);assert.match(wait.detail,/Safety Car/);assert.doesNotMatch(wait.detail,/software|red.flag/i);
 assert.doesNotMatch(launch.title,/LAP 3/);assert.match(racing.title,/LAP 3/);assert.equal(startContextAt(null,350),null);
});
test('racing acknowledgement clears shortly after the last restart crossing or pit release, with a short fallback when field data is absent',()=>{
 const data=sampleData();
 data.timing={drivers:[{number:30,laps:[{lap:3,start_s:395.078}]},{number:43,laps:[{lap:3,start_s:397.686}]}]};
 assert.equal(buildStartContext(data).end_s,400.859);
 data.field_map={drivers:[{number:11,pits:[{lap_number:2,entry_s:367.512,exit_s:409.233},{lap_number:31,entry_s:3500,exit_s:3540}]},{number:5,pits:[{lap_number:2,entry_s:332.632,exit_s:406.498}]}]};
 const before=JSON.stringify(data),model=buildStartContext(data);
 assert.equal(model.field_resumed_s,409.233);assert.equal(model.end_s,412.233);
 assert.equal(startContextAt(model,410).id,'racing');assert.equal(startContextAt(model,412.233),null);
 assert.equal(startContextAt(model,500),null);assert.equal(startContextAt(model,400).id,'racing');
 assert.equal(JSON.stringify(data),before);
 data.timing.drivers.push({number:1,laps:[{lap:3,start_s:533}]});
 assert.equal(buildStartContext(data).end_s,534.469,'Expiry never extends beyond lap 3');
});
