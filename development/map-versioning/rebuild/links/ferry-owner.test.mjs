// Isolated only. Reads actual signed original national coast geometry.
// COAST_PIER_VERIFIED=1 is required for the positive post-map-integration
// owner journey. The unchanged baseline must refuse the original road-side
// entrance and retain the original ground. Never label that as full QA.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {linkPose} from '../../../../site/city2d-rebuild-link-visit.js';
import {prepareRebuildGame} from '../../../../site/city2d-rebuild-game.js';
import {drawLinkView} from '../../../../site/city2d-rebuild-link-view.js';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {coastFerryStops,createCoastFerry} from '../../../../site/city2d-coast-ferry.js';
import {ferryPilotAt} from '../../../../site/city2d-ferry-pilot.js';
import {ferryCall,ferryVehicle} from '../../../../site/city2d-rebuild-link-ferry.js';
import {linkWalk} from '../../../../site/city2d-rebuild-link-motion.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {world63VisualReturnScope} from '../../../society/world63-visual-return.mjs';
import {hasCoastPilot} from '../../../society/world63-coast-pilot-gate.mjs';
import {database} from '../official/isolated.mjs';
import {liveActor} from '../official/actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {linkGround} from './net.mjs';
import {ferryCatalog,ferryReceipt} from './ferry-owner.mjs';

const root=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,root));
const pin=JSON.parse(read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true});
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const originalService=createCoastFerry(original),route=originalService?.result;
const terminal=s=>[s.x,s.landY],berth=s=>[s.x,s.berthY],foot=s=>[s.x,s.endY];
const service='north-bay-ferry:coast-pilot-v1',rider='isolated-coast-owner';
const positive=process.env.COAST_PIER_VERIFIED==='1';
let createCanvas;try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
const ground={scene:'street',point:terminal(coastFerryStops[0]),district:view.districtAt(...terminal(coastFerryStops[0])),pin,seq:1,motionMs:1000};
const base={view,original,pin,ground};
const makeLeg=(i)=>{const a=coastFerryStops[i],b=coastFerryStops[1-i];return {
 mode:'ferry',route,service,from:a.name,to:b.name,direction:i,origin:{door:berth(a),platform:foot(a)},destination:{door:berth(b),platform:foot(b)},ferryTag:'verified-fixture'
}};

test('real original vessel, both directions, actual docking and crossing windows',async()=>{
 assert.ok(route?.ok);assert.equal(route.id,service);
 for(const i of [0,1]){
  const leg=makeLeg(i),run=ferryCall(leg,0);assert.ok(run);
  const depart=ferryPilotAt(run.openMs,route);assert.equal(depart.atPort,leg.from);
  assert.equal(ferryVehicle(leg,run,run.openMs).canBoard,true);
  assert.ok(run.boardUntilMs+linkWalk([leg.origin.platform,leg.origin.door]).durationMs<run.departMs);
  assert.equal(ferryVehicle(leg,run,run.departMs).canBoard,false);
  assert.notEqual(ferryCall(leg,run.boardUntilMs+1).runId,run.runId);
  assert.equal(ferryCall(leg,run.openMs,run.runId+'_fake'),null);
  const end=ferryPilotAt(run.alightMs,route);assert.equal(end.atPort,leg.to);
  assert.equal(ferryVehicle(leg,run,run.alightMs).canAlight,true);
  assert.equal(ferryVehicle(leg,run,run.alightUntilMs).canAlight,true);
  assert.equal(ferryVehicle(leg,run,run.alightUntilMs+1),null);
  const args={owner:'a'.repeat(64),pin,trip:{anchorSeq:1,start:terminal(coastFerryStops[i]),ferryTag:leg.ferryTag},
    leg,run,boardedMs:run.openMs},receipt=await ferryReceipt(args);assert.ok(receipt);assert.equal(receipt.amount,0);
  assert.deepEqual(await ferryReceipt(args),receipt);
  assert.notEqual((await ferryReceipt({...args,owner:'b'.repeat(64)})).id,receipt.id);
  assert.equal(await ferryReceipt({...args,boardedMs:run.departMs}),null);
  assert.equal(await ferryReceipt({...args,trip:{...args.trip,ferryTag:'different-route'}}),null);
 }
});

test('real vessel waits and rides in distinct mobile and desktop ferry projections',{skip:!createCanvas},()=>{
 const a=coastFerryStops[0],b=coastFerryStops[1],leg=makeLeg(0);
 Object.assign(leg,{label:'渡轮',name:'晓港海岸渡轮',siteId:'coast-ferry:0'});
 for(const [s,port] of [[a,leg.origin],[b,leg.destination]]){
  port.street=terminal(s);port.access=linkWalk(originalService.portAccess?.(s.name)??[port.street,[s.x,s.y+12],foot(s)]);
 }
 const visit={enteredMs:0,start:terminal(a)},ready=port=>linkWalk([visit.start,...port.access.nodes]).durationMs;
 const run=ferryCall(leg,ready(leg.origin)),boarding=Math.max(ready(leg.origin),run.openMs);
 assert.ok(boarding<=run.boardUntilMs);
 const boarded={...visit,boardedMs:boarding,runId:run.runId};
 for(const [motion,state] of [[boarding,visit],[boarding,boarded],[run.departMs+30,boarded],[run.alightUntilMs+10000,boarded]]){
  const pose=linkPose(leg,state,motion,original);assert.ok(pose);
  for(const [width,height] of [[360,540],[760,310]]){
   const canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
   drawLinkView(ctx,{width,height,page:'visit',pose,model:{leg,visit:state},motion,
     fare:{amount:0,free:true,payable:true},appearance:{shirt:'#2468b6'}});
   assert.ok(canvas.toBuffer('image/png').length>2400);
  }
 }
});
test('same original pilot gate, no audience expansion or unconfirmed actor',async t=>{
 const {set,d1}=database(t);set(rider);
 const clock={worldMs:12000},disabled={XILE_DB:d1};
 const env={...disabled,WORLD63_COAST_PILOT:'authorized-north-coast-v1',WORLD63_COAST_PILOT_UID:rider};
 assert.equal(await hasCoastPilot(disabled,rider,clock),false);
 assert.equal(await hasCoastPilot(env,rider,clock),true);
 assert.equal(await hasCoastPilot(env,'unregistered-rider',clock),false);
 assert.equal(await hasCoastPilot(env,rider,{worldMs:11999}),false);
 const publicFree={...env,WORLD63_COAST_PILOT_AUDIENCE:'public-free-pilot-v1'};
 assert.equal(await hasCoastPilot(publicFree,rider,clock),true);
 assert.equal(await hasCoastPilot(publicFree,'unregistered-rider',clock),false);
 set('different-existing-rider');assert.equal(await hasCoastPilot(env,'different-existing-rider',clock),false);
 assert.equal(await hasCoastPilot(publicFree,'different-existing-rider',clock),true);
});
test('signed coast entrance only appears after the two actual port approaches are verified',async()=>{
 const denied=ferryCatalog({...base,coastPilot:false},linkGround(base));
 assert.deepEqual(await denied.nearby(ground.point,800),[]);
 const cat=ferryCatalog({...base,coastPilot:true},linkGround(base));
 const list=await cat.nearby(ground.point,800);
 if(!positive){assert.deepEqual(list,[]);assert.equal(await cat.station('coast-ferry:0'),null)}
 else {assert.deepEqual(list.map(x=>x.siteId).sort(),['coast-ferry:0','coast-ferry:1']);
  for(let i=0;i<2;i++)assert.ok(await cat.resolve({siteId:'coast-ferry:'+i,service,to:coastFerryStops[1-i].name}));}
});
test('full actual original gate + signed map owner + real ferry + reload + same ground CAS', {skip:!positive},async t=>{
 const {db,set,d1}=database(t);set(rider);
 const actor=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE entity_id=?").get(rider).body);
 const epoch=db.prepare("SELECT request_id,world_ms FROM society_receipts WHERE command='initial-national-world' AND actor='' AND delta=0 ORDER BY version DESC LIMIT 1").get();
 const scope=await world63VisualReturnScope(d1,rider,actor,epoch);assert.ok(scope);
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64);
 const anchor=(await view.district(ground.district)).blocks().next().value.lots[0];
 const approach=originalService.portApproach(coastFerryStops[0].name),targetApproach=originalService.portApproach(coastFerryStops[1].name),startPoint=approach[0];
 const network=await linkGround(base)(startPoint);
 assert.ok(network.walk(startPoint,ground.point));assert.ok(network.walk(terminal(coastFerryStops[1]),targetApproach[0]));
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[ground.district,[null,null,null,anchor.id,null,[]]]])});
 const env={XILE_DB:d1,WORLD63_COAST_PILOT:'authorized-north-coast-v1',WORLD63_COAST_PILOT_UID:rider};
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=Math.ceil((ms-clock.motionMs)*1.5);clock.motionMs=ms}
 const row=()=>JSON.parse(db.prepare('SELECT state_json FROM world63_map_journeys_v1').get().state_json);
 async function call(action='pose',intent=null){
  const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:anchor.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:startPoint[0],y:startPoint[1]}}}};
  const h=createOwnerScene({view,original,openActor}),origin='https://coast-fixture.invalid';
  const response=await h(new Request(origin+'/scene/'+action,{method:intent?'POST':'GET',headers:{'If-Match':'"'+pin.manifestDigest+'"','X-Map-Actor':scope,Origin:origin,'Content-Type':'application/json'},...(intent?{body:JSON.stringify(intent)}:{})}),env,{user:rider,pin,action,bundleDigest,releaseDigest});
  return {status:response.status,...await response.json()};
 }
 async function walk(points){let q=await call();assert.deepEqual(q.pose.point,points[0]);
  for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),parts=Math.max(1,Math.ceil(len/80));
   for(let k=1;k<=parts;k++){const end=[a[0]+(b[0]-a[0])*k/parts,a[1]+(b[1]-a[1])*k/parts];
    advance(clock.motionMs+Math.ceil(Math.hypot(end[0]-q.pose.point[0],end[1]-q.pose.point[1])*1000/120)+10);
    q=await call('pose',{action:'move',seq:q.pose.seq,pin,points:[end]});assert.ok(q.ok,q.reason);assert.deepEqual(q.pose.point,end);
   }
  }return q;
 }
 const initial=await walk(approach);assert.deepEqual(initial.pose.point,ground.point);
 // The actual official browser shell is approved (not managed-memory).
 // Boot both real binding variants in this isolated original owner; only
 // the latter is localhost preview. No extra gate or mocked permission.
 const originalDocument=globalThis.document,originalLocation=globalThis.location;
 globalThis.document={createElement:()=>({}),head:{append(){}}};
 globalThis.location={hostname:'127.0.0.1'};
 t.after(()=>{if(originalDocument===undefined)delete globalThis.document;else globalThis.document=originalDocument;
  if(originalLocation===undefined)delete globalThis.location;else globalThis.location=originalLocation});
 const prefix='/world63-map/'+pin.revision+'/';
 t.mock.method(globalThis,'fetch',async(path,opts={})=>{
  assert.ok(path.startsWith(prefix));const part=path.slice(prefix.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),intent=opts.body?JSON.parse(opts.body):null;
  if(action==='link')assert.equal(new Headers(opts.headers).get('X-Map-Actor'),scope);
  const q=await call(action,intent);const {status,...reply}=q;return Response.json(reply,{status});
 });
 const approvedBinding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
 const approved=await prepareRebuildGame(approvedBinding);
 assert.equal(approved.managed,false);assert.equal(approved.session.scope,scope);
 assert.deepEqual(approved.session.street(),initial.pose.point);
 const preview=await prepareRebuildGame({pin,mode:'managed-memory'});
 assert.equal(preview.managed,true);assert.equal(preview.session.scope,scope);assert.deepEqual(preview.session.street(),initial.pose.point);
 const ownerList=await approved.session.travel('link',{id:'nearby'});
 assert.ok(ownerList.ok);assert.ok(ownerList.stations.some(s=>s.kind==='ferry'));
 const stations=await call('link',{id:'nearby',seq:0});assert.ok(stations.ok,JSON.stringify(stations));
 const wanted={siteId:'coast-ferry:0',service,to:coastFerryStops[1].name};
 const plan=await call('link',{id:'plan',seq:0,...wanted});assert.equal(plan.plan.fare.amount,0);assert.ok(plan.plan.canStart);
 const waiting=await call('link',{id:'wait',seq:0,...wanted});assert.ok(waiting.ok);
 advance(waiting.pose.readyMs);
 let wait=await call('link');advance(wait.pose.run.openMs>clock.motionMs?wait.pose.run.openMs:clock.motionMs);
 wait=await call('link');const action=wait.actions.find(x=>x.id==='board');assert.ok(action&&!action.disabled);
 assert.equal((await call('link',{id:'board',seq:wait.seq,runId:action.runId+'_bad',offer:action.offer})).ok,false);
 const onboard=await call('link',{id:'board',seq:wait.seq,runId:action.runId,offer:action.offer});assert.ok(onboard.ok);
 assert.equal(onboard.receipt.amount,0);assert.equal(row().link.trip.receipt.id,onboard.receipt.id);
 assert.equal((await call('link',{id:'board',seq:wait.seq,runId:action.runId,offer:action.offer})).ok,false);
 const run=onboard.pose.run;
 advance(run.departMs+1);
 const reloaded=await call();assert.equal(reloaded.link.pose.stage,'ride');assert.equal(reloaded.link.receipt.id,onboard.receipt.id);
 assert.deepEqual(reloaded.pose.point,initial.pose.point);
 const approvedReload=await prepareRebuildGame(approvedBinding);
 assert.equal(approvedReload.managed,false);assert.equal(approvedReload.session.scope,scope);
 assert.equal(approvedReload.session.journey('link').pose.stage,'ride');
 assert.equal(approvedReload.session.journey('link').receipt.id,onboard.receipt.id);
 assert.deepEqual(approvedReload.session.street(),initial.pose.point);

 const direct=await call('pose',{action:'move',seq:initial.pose.seq,pin,points:[terminal(coastFerryStops[1])]});
 assert.equal(direct.ok,false);assert.deepEqual(direct.pose.point,initial.pose.point);
 // Revoking admission cannot enable another rider; confirmed held voyage
 // continues to its actual landing using its original receipt.
 env.WORLD63_COAST_PILOT_UID='other';
 advance(run.alightMs);const arrival=await call('link');assert.ok(arrival.pose.vehicle.canAlight);
 const alight=await call('link',{id:'alight',seq:arrival.seq});assert.ok(alight.ok);
 advance(alight.pose.stageEndsMs);const exit=await call('link',{id:'exit',seq:alight.seq});assert.ok(exit.ok);
 advance(exit.pose.stageEndsMs);const landed=await call('link',{id:'ack',seq:exit.seq});assert.ok(landed.settled);
 const fresh=await call();assert.deepEqual(fresh.pose.point,terminal(coastFerryStops[1]));
 assert.equal(fresh.pose.seq,initial.pose.seq+1);assert.equal(fresh.link.pose,null);
 const approvedLanding=await prepareRebuildGame(approvedBinding);
 assert.equal(approvedLanding.managed,false);assert.equal(approvedLanding.session.scope,scope);
 assert.equal(approvedLanding.session.saved().seq,initial.pose.seq+1);
 assert.equal(approvedLanding.session.journey('link').pose,null);
 assert.deepEqual(approvedLanding.session.street(),terminal(coastFerryStops[1]));

 assert.equal(row().link.ferryCompleted.receipt.id,onboard.receipt.id);
 assert.equal((await call('link',{id:'ack',seq:exit.seq})).ok,false);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 assert.deepEqual((await call('link',{id:'nearby',seq:landed.seq})).stations.filter(s=>s.kind==='ferry'),[]);
 const further=await walk(targetApproach.toReversed());assert.deepEqual(further.pose.point,targetApproach[0]);
 assert.deepEqual((await call()).pose.point,targetApproach[0]);
});
