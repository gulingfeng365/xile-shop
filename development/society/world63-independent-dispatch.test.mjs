import test from 'node:test';
import assert from 'node:assert/strict';
import {independentOwnerDispatch} from './world63-independent-dispatch.mjs';
test('isolated wait and lake handlers cannot simultaneously pass async intent parsing',async()=>{
 let finish,started=[];
 const d=independentOwnerDispatch({async fetch(req){started.push(req);if(req==='wait')await new Promise(r=>{finish=r});return Response.json({ok:true,req})}});
 const wait=d.fetch('wait');
 const lake=await d.fetch('lake');assert.equal(lake.status,409);assert.deepEqual(started,['wait']);
 finish();assert.equal((await wait).status,200);
 assert.equal((await d.fetch('lake')).status,200);assert.deepEqual(started,['wait','lake']);
});
test('unexpected operation failure releases the private dispatch fence without granting a success',async()=>{
 const d=independentOwnerDispatch({fetch:async req=>{if(req==='bad')throw Error('bad');return Response.json({ok:true})}});
 await assert.rejects(d.fetch('bad'));assert.equal((await d.fetch('read')).status,200);
});
