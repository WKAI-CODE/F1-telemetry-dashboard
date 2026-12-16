import test from 'node:test';
import assert from 'node:assert/strict';
import { createFieldBuilder } from '../public/assets/replay-field-loader.mjs';
const snapshot = { driver_number: 44 }, metadata = { marker: 'metadata' }, reference = [{x:1,y:2}];
const local = (s, m, r) => ({ number:s.driver_number, metadata:m.marker, reference:r });

test('a blocked Worker constructor or failed init uses the normal map builder', async () => {
 class Blocked { constructor() { throw new Error('Blocked'); } }
 class BadInit { postMessage() { throw new Error('Cannot clone init'); } terminate() {} }
 for(const WorkerClass of [Blocked,BadInit,undefined]){
  const builder=createFieldBuilder({reference,WorkerClass,build:local});
  assert.deepEqual(await builder.build(snapshot,metadata),local(snapshot,metadata,reference));builder.dispose();
 }
});
test('worker replies preserve per-job results and do not call the fallback', async () => {
 class Worker { postMessage(data) { if(data.type==='init')return;queueMicrotask(()=>this.onmessage({data:{jobId:data.jobId,car:{number:data.snapshot.driver_number}}})); } terminate(){} }
 const b=createFieldBuilder({reference,WorkerClass:Worker,build:()=>assert.fail('unneeded fallback')});
 assert.deepEqual(await Promise.all([b.build({driver_number:3},metadata),b.build(snapshot,metadata)]),[{number:3},{number:44}]);b.dispose();
});
test('a later worker error releases every pending request and disables further worker attempts', async () => {
 let instance,created=0,prevented=false;
 class Worker { constructor(){instance=this;created++;}postMessage(){}terminate(){} }
 const b=createFieldBuilder({reference,WorkerClass:Worker,build:local});const first=b.build(snapshot,metadata),second=b.build({driver_number:3},metadata);
 instance.onerror({preventDefault(){prevented=true;}});
 assert.deepEqual(await first,local(snapshot,metadata,reference));assert.equal((await second).number,3);await b.build(snapshot,metadata);assert.equal(created,1);assert.equal(prevented,true);b.dispose();
});
test('a worker that never replies times out to the fallback, including concurrent jobs', async () => {
 class Worker {postMessage(){}terminate(){}}
 const b=createFieldBuilder({reference,WorkerClass:Worker,build:local,timeoutMs:15});
 const result=await Promise.all([b.build(snapshot,metadata),b.build({driver_number:3},metadata)]);assert.deepEqual(result.map(r=>r.number),[44,3]);b.dispose();
});
test('a worker message error or synchronous task-send failure still falls back', async () => {
 let instance;
 class MessageError {constructor(){instance=this;}postMessage(){}terminate(){}}
 const first=createFieldBuilder({reference,WorkerClass:MessageError,build:local});const job=first.build(snapshot,metadata);instance.onmessageerror();assert.deepEqual(await job,local(snapshot,metadata,reference));
 class BadTask {postMessage(data){if(data.type!=='init')throw new Error('clone failure');}terminate(){}}
 const second=createFieldBuilder({reference,WorkerClass:BadTask,build:local});assert.deepEqual(await second.build(snapshot,metadata),local(snapshot,metadata,reference));first.dispose();second.dispose();
});
