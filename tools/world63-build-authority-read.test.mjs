import assert from 'node:assert/strict';
import test from 'node:test';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {hash} from '../development/society/worker.mjs';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';
import {apartment} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';

const origin='https://build-authority.invalid',api='/api/world/world63/society';
const now=shiftMs*1_000_000,version=9;
const uid={alpha:'fixture-home-alpha',beta:'fixture-home-beta',fresh:'fixture-home-fresh'};
const tokens={alpha:'fixture-alpha-session',beta:'fixture-beta-session',fresh:'fixture-fresh-session'};

async function fixture(){
 const state=create(now),ends=state.tick+1;
 const a={city:0,unit:0,until:ends},b={city:0,unit:1,until:ends+1};
 state.people[uid.alpha]={...newBlankPlayer(),cid:'fixture-cid-alpha',generation:2,lease:a};
 state.people[uid.beta]={...newBlankPlayer(),cid:'fixture-cid-beta',generation:5,lease:b};
 state.people[uid.fresh]=newBlankPlayer();
 const rows=JSON.stringify(state),calls=[];
 let worldMs=now;
 const accounts=new Map(await Promise.all(Object.keys(uid).map(async k=>[await hash(tokens[k]),uid[k]])));
 const make=fn=>({bind(...args){return {first:async()=>fn(...args),all:async()=>({results:fn(...args)})}}});
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs,motionMs:2000+(worldMs-now),paused:false,rate:1.5,protocol:dualPhaseV1,revision:19})},
  XILE_DB:{
   batch(){assert.fail('read-only housing evidence must not call a write batch')},
   prepare(q){
    calls.push(q);assert.match(q,/^\s*SELECT\b/i);
    if(q.includes('FROM sessions s JOIN users'))return make(digest=>{
     const user_id=accounts.get(digest);return user_id?{user_id}:null
    });
    if(q.includes('u.id AS uid, b.deposit, b.frozen, w.version'))return make(id=>{
     assert.ok(Object.values(uid).includes(id));return {uid:id,deposit:null,frozen:null,version,processed_ms:now,law_revision:0}
    });
    if(q.includes('FROM society_world UNION ALL SELECT revision'))return {all:async()=>({results:[{version,body:rows}]})};
    if(q.includes('SELECT delta,world_ms FROM society_receipts'))return make((id,maxVersion)=>{
     assert.ok(Object.values(uid).includes(id));assert.equal(maxVersion,version);return [];
    });
    if(q.includes('FROM society_receipts')&&q.includes('request_id'))return {first:async()=>({
     request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:now-1000
    })};
    assert.fail('Unexpected read-only query: '+q)
   }
  }};
 const app=world63CutoverRouter(world63OwnerEntry({}));
 const get=(cookie='',path=api)=>app.fetch(new Request(origin+path,{headers:{
  'X-Xile-Map-Mode':'national-63',...(cookie?{Cookie:cookie}:{})
 }}),env);
 async function read(kind){
  const response=await get('__Host-xile_session='+tokens[kind]);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  return response.json()
 }
 return {get,read,calls,a,b,tick:state.tick,setTime:time=>{worldMs=time}};
}

test('official account reads only its own actor lease; a trial label has no formal authority',async()=>{
 const f=await fixture();
 assert.equal((await f.get()).status,401);
 assert.equal((await f.get('trial_id='+tokens.alpha)).status,401,
  'the fixture token is valid in the formal session hash table; only the official session cookie is accepted');
 assert.equal(f.calls.length,0,'anonymous or trial-cookie-only reads reach no housing queries');
 const [a,b,fresh]=await Promise.all([f.read('alpha'),f.read('beta'),f.read('fresh')]);
 assert.deepEqual(a.me.lease,f.a);assert.equal(a.me.cid,'fixture-cid-alpha');
 assert.deepEqual(b.me.lease,f.b);assert.equal(b.me.cid,'fixture-cid-beta');
 assert.ok(a.occupied.includes(f.b.unit),'public occupancy may name the unit, not its actor entitlement');
 assert.ok(!JSON.stringify(a).includes('fixture-cid-beta'));
 assert.notEqual(a.visualReturnScope,b.visualReturnScope);
 assert.notEqual(apartment(a.me.lease.unit).id,apartment(b.me.lease.unit).id);
 assert.equal(fresh.me.lease,undefined);assert.equal(fresh.me.cid,undefined,'a valid signed-in new actor need not have a CID yet');
 assert.equal((await f.get('__Host-xile_session='+tokens.alpha,'/api/world/build')).status,404,
  'the old preview route is not exposed by the formal cutover router');
});

test('a read-only lease descriptor can outlive the processed tick; use canonical time for any future build authority',async()=>{
 const f=await fixture(),first=await f.read('alpha');
 assert.equal(first.tick,f.tick);assert.equal(first.me.lease.until,f.tick+1);
 f.setTime(now+shiftMs);
 const expiredView=await f.read('alpha');
 assert.equal(expiredView.tick,f.tick,'the read path does not mutate or advance the saved snapshot');
 assert.deepEqual(expiredView.me.lease,f.a,'historic descriptor alone cannot prove current residence rights');
 assert.equal(expiredView.trafficClock.worldMs,now+shiftMs);
 assert.equal(Math.floor(expiredView.trafficClock.worldMs/shiftMs),expiredView.me.lease.until);
 const other=await f.read('beta');
 assert.ok(other.me.lease.until>Math.floor(other.trafficClock.worldMs/shiftMs),'a distinct valid private lease is unchanged');
 assert.ok(f.calls.length>0&&f.calls.every(q=>/^\s*SELECT\b/i.test(q)));
});
