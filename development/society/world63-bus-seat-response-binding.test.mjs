import test from 'node:test';
import assert from 'node:assert/strict';
import {withVerifiedBusSeatSession} from './world63-bus-seat-response-binding.mjs';

const clock={nowIso:'2026-12-19T01:00:00.000Z'};
const role={uid:'u',cid:'c',generation:1,worldEpoch:'fixture'};
const dbFor=row=>({prepare(){return {bind(){return {async first(){return row}}}}}});
const makeReq=(suffix,token='test-cookie')=>new Request('https://test.invalid/api/world/world63/society'+suffix,
 {headers:{cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63'}});
const core=(body)=>Response.json(body,{headers:{'Referrer-Policy':'no-referrer'}});

test('authorized society and existing seat present the same opaque session tag without token disclosure',async()=>{
 const db=dbFor({uid:'u',epoch:'fixture'});
 const live=await withVerifiedBusSeatSession(makeReq(''),core({readOnly:true,preview:false,me:{cid:'c',generation:1}}),db,role,clock);
 const seat=await withVerifiedBusSeatSession(makeReq('/apricot6-active-seat'),core({ok:true,state:'riding',vehicleId:'bus'}),db,role,clock);
 const a=await live.json(),b=await seat.json();
 assert.equal(a.seatSessionBinding,b.seatSessionBinding);assert.match(b.seatSessionBinding,/^[a-f0-9]{64}$/);
 assert.equal(seat.headers.get('Cache-Control'),'private, no-store');
 assert.equal(seat.headers.get('Referrer-Policy'),'no-referrer');
 assert.equal(JSON.stringify(b).includes('test-cookie'),false);
 const changed=await withVerifiedBusSeatSession(makeReq('/apricot6-active-seat','next-cookie'),
  core({ok:true,state:'none'}),db,role,clock);
 assert.notEqual((await changed.json()).seatSessionBinding,b.seatSessionBinding);
});
test('scope changed between handlers, no matching session, unverified seat and wrong role all fail closed',async()=>{
 const r=makeReq(''),m=makeReq('/apricot6-active-seat'),db=dbFor({uid:'u',epoch:'fixture'});
 for(const res of [
  await withVerifiedBusSeatSession(r,core({readOnly:true,preview:false,me:{cid:'different',generation:1}}),db,role,clock),
  await withVerifiedBusSeatSession(m,core({ok:true,state:'riding'}),dbFor(null),role,clock),
  await withVerifiedBusSeatSession(m,core({ok:true,state:'departed'}),db,role,clock),
 ]){assert.equal(res.status,503);assert.deepEqual(await res.json(),{ok:false,code:'seat-session-unavailable'});}
});
