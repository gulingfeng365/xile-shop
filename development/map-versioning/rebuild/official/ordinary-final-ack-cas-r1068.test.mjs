// Exact owner-scene + original link/air owner and signed fixture.
// Race injection changes only disposable SQLite actor revision or simulates an
// unknown transport outcome. No live user, credentials, clock or ledger writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from '../links/fixture.mjs';
import {linkGround} from '../links/net.mjs';
import {silverGroup} from '../links/bus.mjs';
import {tramSites,tramOptions,tramLeg} from '../../../../site/city2d-rebuild-link-tram.js';
import {busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';
import {coastFerryStops} from '../../../../site/city2d-coast-ferry.js';
import {ferryCatalog} from '../links/ferry-owner.mjs';
import {airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {database} from './isolated.mjs';
import {fakeLedger} from '../mobility/offline.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const groundAt=linkGround(fixture);
const tram=await tramLeg(original,tramOptions(tramSites[0].siteId).find(q=>q.stops===1),groundAt);
const silver=await silverGroup(original,groundAt),bus=busLeg(silver,busOptions(silver,silver.stations[0].siteId)[0]);
const [coast]=coastFerryStops,ferryPoint=[coast.x,coast.landY];
const ferry=await ferryCatalog({...fixture,ground:{scene:'street',pin,point:ferryPoint,seq:1,district:view.districtAt(...ferryPoint)},coastPilot:true},groundAt).resolve({siteId:'coast-ferry:0',service:'north-bay-ferry:coast-pilot-v1',to:coastFerryStops[1].name});
const legs={tram,bus,ferry};
assert.ok(Object.values(legs).every(Boolean));
const origin='https://isolated-final-ack.invalid',releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),user='local-ordinary-final-ack';

async function setup(t,kind,race){
 const isAir=kind==='air',mode=isAir?'air':'link',leg=legs[kind],airport=airports[0],start=isAir?airport.point:leg.origin.street;
 const district=view.districtAt(...start),anchor=(await view.district(district)).blocks().next().value.lots[0];
 const {db,d1,set}=database(t);set(user);
 const commerce=isAir||kind==='bus',adapter=commerce?fakeLedger(db):d1;
 if(commerce)db.prepare('INSERT INTO bank_accounts VALUES(?,300,0)').run(user);
 const env={XILE_DB:adapter,...(kind==='ferry'?{WORLD63_COAST_PILOT:'authorized-north-coast-v1',WORLD63_COAST_PILOT_UID:user}:{})};
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const base=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district,[null,null,null,anchor.id,null,[]]]])});
 let attempts=0,ownerReads=0,ackArmed=false;
 const openActor=async(e,c)=>{
  const a=await base(e,c);
  if(ackArmed&&c.action===mode)ownerReads++;
  if(!a.record)return {...a,initialDoor:anchor.id,migration:{ok:true,pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:start[0],y:start[1]}}};
  if(!ackArmed||c.action!==mode)return a;
  const mobility=race==='pending-unproved'&&a.mobility.commerce?{...a.mobility,commerce:{...a.mobility.commerce,hasPendingPosting:undefined}}:a.mobility;
  return {...a,mobility,async finish(change){
    assert.ok(a.record[mode].trip);
    assert.equal(change.record[mode].trip,null);
    attempts++;
    if(race==='unknown-committed'){
      const accepted=await a.finish(change);assert.equal(accepted,true);throw Error('isolated lost owner completion');
    }
    if(attempts===1||race==='twice'){
      // A true original same-actor revision CAS failure: no accepted write.
      db.prepare("UPDATE society_entities SET revision=revision+1 WHERE kind='people' AND entity_id=?").run(user);
      if(race==='role-changed')db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE kind='people' AND entity_id=?").run(user);
      const accepted=await a.finish(change);assert.equal(accepted,false);return accepted;
    }
    return a.finish(change);
  }};
 };
 const scene=createOwnerScene({view,original,openActor});
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=Math.ceil((ms-clock.motionMs)*1.5);clock.motionMs=ms}
 let scope;
 async function call(action,body=null){
  const headers={'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin,...(scope?{'X-Map-Actor':scope}:{})};
  const response=await scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
  return {status:response.status,body:await response.json()};
 }
 const read=async(action=mode)=>{const r=await call(action);assert.equal(r.status,200);assert.ok(r.body.ok,JSON.stringify(r.body));return r.body};
 const initial=await read('pose');scope=initial.scope;
 assert.deepEqual(initial.pose.point,start);
 let state=await read();
 const send=async(fields)=>{const r=await call(mode,{seq:state.seq,...fields});assert.equal(r.status,200);assert.ok(r.body.ok,JSON.stringify(r.body));state=r.body;return state};
 const choose=async(id,match=()=>true)=>{const a=state.actions.find(q=>q.id===id&&!q.disabled&&match(q.fields));assert.ok(a,id+' unavailable');return send({id,...a.fields,...(a.runId?{runId:a.runId}:{}),...(a.offer?{offer:a.offer}:{})})};
 const at=async(ms)=>{advance(Math.max(clock.motionMs,ms));state=await read();return state};
 let destination;
 if(isAir){
  await choose('enter-airport');if(state.pose.remainingMs)await at(clock.motionMs+state.pose.remainingMs);
  assert.equal(state.pose.stage,'desk');await choose('flight-list');const runId=state.departures[0].run.runId;
  await choose('select-flight',q=>q.runId===runId);
  const {transfer,run}=state.connection;
  await choose('to-apron');await at(Math.max(transfer.endMs,run.boardOpenMs));
  assert.equal(state.pose.phase,'gate-open');const seat=await choose('admit');
  const plan=airJourney(seat.itinerary);
  await at(plan.returning.endMs+15000);destination=state.pose.point;
 }else{
  const args={siteId:leg.siteId,service:leg.service,to:leg.to};
  const begin=await send({id:'wait',...args});
  await at(Math.max(begin.pose.readyMs,begin.pose.run.openMs));
  const board=state.actions.find(q=>q.id==='board'&&!q.disabled);assert.ok(board);
  const aboard=await send({id:'board',runId:board.runId,offer:board.offer});
  await at(aboard.pose.run.alightMs);
  const alight=await send({id:'alight'});await at(alight.pose.stageEndsMs);
  const exit=await send({id:'exit'});await at(exit.pose.stageEndsMs);destination=leg.destination.street;
 }
 assert.equal(state.pose.stage,'outside');
 const before=await read('pose');assert.deepEqual(before.pose.point,start);assert.deepEqual(before[mode].pose.point,destination);
 const balance=()=>commerce?db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit:null;
 const receipts=()=>db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 const initialBalance=balance(),initialReceipts=receipts();
 async function ack(){
  ackArmed=true;try{return await call(mode,{id:'ack',seq:state.seq})}finally{ackArmed=false}
 }
 const unchangedMoney=()=>{assert.equal(balance(),initialBalance);assert.equal(receipts(),initialReceipts)};
 return {mode,before,destination,read,ack,db,unchangedMoney,counts:()=>({attempts,ownerReads})};
}
for(const kind of ['tram','bus','ferry','air'])test('ordinary original '+kind+' final ACK reopens only explicit failed CAS once',async t=>{
 const q=await setup(t,kind,'once'),r=await q.ack();assert.equal(r.status,200);assert.ok(r.body.settled);
 const after=await q.read('pose');assert.equal(after[q.mode].pose,null);
 assert.equal(after[q.mode].seq,q.before[q.mode].seq+1);assert.equal(after.pose.seq,q.before.pose.seq+1);
 assert.deepEqual(after.pose.point,q.destination);assert.deepEqual(q.counts(),{attempts:2,ownerReads:2});q.unchangedMoney();
});
test('two exact original CAS refusals hold the old actual journey, no third attempt',async t=>{
 const q=await setup(t,'tram','twice'),r=await q.ack();assert.equal(r.status,409);assert.equal(r.body.reason,'landing-not-committed');
 assert.deepEqual(q.counts(),{attempts:2,ownerReads:2});const after=await q.read('pose');
 assert.deepEqual(after.pose,q.before.pose);assert.equal(after.link.seq,q.before.link.seq);q.unchangedMoney();
});
test('unknown completion does not resend an original ACK, only owner read can establish actual point',async t=>{
 const q=await setup(t,'bus','unknown-committed'),r=await q.ack();assert.equal(r.status,503);
 assert.deepEqual(q.counts(),{attempts:1,ownerReads:1});
 const after=await q.read('pose');assert.equal(after.link.pose,null);assert.equal(after.pose.seq,q.before.pose.seq+1);assert.deepEqual(after.pose.point,q.destination);q.unchangedMoney();
});
test('changed role in failed CAS refuses without second finish',async t=>{
 const q=await setup(t,'tram','role-changed'),r=await q.ack();assert.equal(r.status,409);
 assert.deepEqual(q.counts(),{attempts:1,ownerReads:2});q.unchangedMoney();
});
test('unproved pending posting fails closed, no retry even on explicit CAS refusal',async t=>{
 const q=await setup(t,'bus','pending-unproved'),r=await q.ack();assert.equal(r.status,409);
 assert.deepEqual(q.counts(),{attempts:1,ownerReads:1});const after=await q.read('pose');
 assert.deepEqual(after.pose,q.before.pose);assert.equal(after.link.seq,q.before.link.seq);q.unchangedMoney();
});
