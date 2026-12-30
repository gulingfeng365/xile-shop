// Original isolated air passenger host generates the actual itinerary and
// outside endpoint. The combined reply adapter is synthetic and carries no
// live account/ledger. Server CAS is separately covered by the ordinary ACK
// integration test; this test exercises only the session receipt reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import {atCounter,enterGate} from './operator-fixture.mjs';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {readAirPassengerLanding} from '../../../../site/city2d-rebuild-session.js';

test('actual ordinary passenger outside twice retains read-only pending without inventing the actual ground',async()=>{
 const {f,calls}=await atCounter();await enterGate(f);await f.choose('admit');
 const route=airJourney(f.reply.itinerary);
 f.setTime(Math.max(route.returning.endMs,f.context.nowMs)+15000);await f.step();
 assert.equal(f.reply.pose.stage,'outside');assert.equal(f.reply.itinerary.role,null);
 const saved=structuredClone(f.context.ground),last=structuredClone(f.reply),scope=f.context.scope;
 const snapshot={ok:true,scope,pose:saved,journey:{ok:true,pose:null},link:{ok:true,pose:null},air:{...last,held:true}};
 const verify=s=>{assert.equal(s.scope,scope);assert.deepEqual(s.pose.pin,saved.pin);return s.pose};
 let reads=0;
 await assert.rejects(readAirPassengerLanding(saved,last,async()=>{reads++;return structuredClone(snapshot)},verify,async()=>{}),/original air landing still pending/);
 assert.equal(reads,2);assert.equal(calls.payments.length,1);
 let changed=structuredClone(snapshot);changed.air.itinerary.seat++;
 await assert.rejects(readAirPassengerLanding(saved,last,async()=>changed,verify,async()=>{}),/unconfirmed airport arrival/);
 changed=structuredClone(snapshot);changed.pose.motionMs++;
 await assert.rejects(readAirPassengerLanding(saved,last,async()=>changed,verify,async()=>{}),/unconfirmed airport arrival/);
 // A subsequent exact original owner arrival is still a read-only dual-seq
 // proof. No seat, account, or extra admission is issued by the reader.
 const arrived=await f.choose('ack');assert.ok(arrived.reply.settled);assert.deepEqual(arrived.land,last.pose.point);
 const final={...snapshot,pose:{...saved,seq:saved.seq+1,point:arrived.land},air:arrived.reply};
 const result=await readAirPassengerLanding(saved,last,async()=>final,verify,async()=>{});
 assert.deepEqual(result.pose.point,arrived.land);assert.equal(calls.payments.length,1);
});
