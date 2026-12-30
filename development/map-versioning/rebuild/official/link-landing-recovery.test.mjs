// Actual original link/ground CAS with isolated SQLite and original signed
// map. Simulated transport loss affects the browser response only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {linkGround} from '../links/net.mjs';
import {silverGroup} from '../links/bus.mjs';
import {tramSites,tramOptions,tramLeg} from '../../../../site/city2d-rebuild-link-tram.js';
import {busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';
import {coastFerryStops} from '../../../../site/city2d-coast-ferry.js';
import {ferryCatalog} from '../links/ferry-owner.mjs';
const {openRebuildSession}=await import(process.env.XILE_LINK_LANDING_SESSION_SOURCE??'../../../../site/city2d-rebuild-session.js');
import {database} from './isolated.mjs';
import {fakeLedger} from '../mobility/offline.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,folder));
const groundAt=linkGround(fixture),tram=await tramLeg(original,tramOptions(tramSites[0].siteId).find(q=>q.stops===1),groundAt);
const silver=await silverGroup(original,groundAt),bus=busLeg(silver,busOptions(silver,silver.stations[0].siteId)[0]);
const [coast]=coastFerryStops,ferryPoint=[coast.x,coast.landY];
const ferry=await ferryCatalog({...fixture,ground:{scene:'street',pin,point:ferryPoint,seq:1,district:view.districtAt(...ferryPoint)},coastPilot:true},groundAt).resolve({siteId:'coast-ferry:0',service:'north-bay-ferry:coast-pilot-v1',to:coastFerryStops[1].name});
const legs={tram,bus,ferry};assert.ok(Object.values(legs).every(Boolean));
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-link.invalid',user='isolated-link-rider';

async function setup(t,kind,error){
 const leg=legs[kind],start=leg.origin.street,district=view.districtAt(...start);
 const anchor=(await view.district(district)).blocks().next().value.lots[0];
 const {db,d1,set}=database(t);set(user);
 const commerce=kind==='bus',dbAdapter=commerce?fakeLedger(db):d1;
 if(commerce)db.prepare('INSERT INTO bank_accounts VALUES(?,300,0)').run(user);
 const env={XILE_DB:dbAdapter,...(kind==='ferry'?{WORLD63_COAST_PILOT:'authorized-north-coast-v1',WORLD63_COAST_PILOT_UID:user}:{})};
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district,[null,null,null,anchor.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:anchor.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:start[0],y:start[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=Math.ceil((ms-clock.motionMs)*1.5);clock.motionMs=ms}
 let scope;
 async function call(action='pose',body=null,extra={}){
   const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin,...(scope?{'X-Map-Actor':scope}:{})});
   for(const [k,v] of Object.entries(extra))h.set(k,v);
   return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async(action='pose')=>{const r=await call(action);assert.equal(r.status,200);return r.json()};
 let acks=0,reads=0,lost=false,before=null;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,ack=action==='link'&&body?.id==='ack';
  if(ack){acks++;if(error==='auth')return new Response(null,{status:403});
    if(error==='uncommitted'||error==='uncommitted-double-read'){lost=true;return new Response(null,{status:503})}}
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(ack){assert.equal(r.status,200);assert.ok((await r.clone().json()).settled);lost=true;if(error!=='normal'&&error!=='first-read-503')return new Response(null,{status:503})}
  if(lost&&action==='pose'&&!body){reads++;
    if(error==='first-read-503'&&reads===1||(error.startsWith('double-read')||error.endsWith('-double-read'))&&reads<=(error==='double-read-more'?4:2))return new Response(null,{status:503});
    if(error==='double-read-auth'&&reads>2)return new Response(null,{status:403});
    if(error==='double-read-malformed'&&reads>2)return Response.json({ok:true});
    if(error==='double-read-wrong'&&reads>2){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:start}})}
    if(error==='stale-first'&&reads===1)return Response.json(before);
    if(error==='wrong-foot'){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:start}})}
    if(error==='partial-seq'){const q=await r.json();return Response.json({...q,link:{...q.link,seq:q.link.seq-1}})}
    if(error==='wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
  }
  return r;
 });
 let session=await openRebuildSession(binding);scope=session.scope;
 assert.deepEqual(session.street(),start);
 const args={siteId:leg.siteId,service:leg.service,to:leg.to};
 const plan=await session.travel('link',{id:'plan',...args});assert.ok(plan?.ok,JSON.stringify(plan));assert.ok(plan.plan.canStart);assert.ok(plan.plan.fare.payable);
 const begin=await session.travel('link',{id:'wait',...args});assert.ok(begin?.ok,JSON.stringify(begin));
 if(error==='cancel'||error==='cancel-double-read'){
  const cancel=await session.travel('link',{id:'cancel'});assert.ok(cancel?.ok);advance(cancel.pose.stageEndsMs);
  session=await openRebuildSession(binding);before=await actual();
  assert.ok(before.link.pose.cancelled);assert.equal(before.link.receipt,undefined);assert.deepEqual(before.link.pose.point,start);
  return {session,before,db,actual,counts:()=>({acks,reads}),leg};
 }
 advance(Math.max(begin.pose.readyMs,begin.pose.run.openMs));
 const menu=await session.travel('link');const choice=menu.actions.find(a=>a.id==='board');assert.ok(choice&&!choice.disabled);
 const onboard=await session.travel('link',{id:'board',runId:choice.runId,offer:choice.offer});assert.ok(onboard?.ok,JSON.stringify(onboard));assert.ok(onboard.receipt.id);
 const run=onboard.pose.run;advance(run.alightMs);
 assert.equal((await session.travel('link')).pose.stage,'ride');
 const alight=await session.travel('link',{id:'alight'});assert.ok(alight?.ok);advance(alight.pose.stageEndsMs);
 const exit=await session.travel('link',{id:'exit'});assert.ok(exit?.ok);advance(exit.pose.stageEndsMs);
 session=await openRebuildSession(binding);before=await actual();
 assert.equal(session.journey('link').pose.stage,'outside');assert.deepEqual(before.link.pose.point,leg.destination.street);
 assert.deepEqual(session.saved().point,start);
 const receipts=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 const balance=commerce?db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit:null;
 return {session,before,db,actual,receipts,balance,leg,counts:()=>({acks,reads})};
}

for(const [kind,error] of [['tram','normal'],['tram','lost'],['tram','stale-first'],['bus','lost'],['ferry','first-read-503']])
test('actual original '+kind+' landing: '+error+' binds once before resuming original destination',async t=>{
 const {session,before,db,actual,receipts,balance,leg,counts}=await setup(t,kind,error);
 const events=[];session.listen(x=>events.push(x));
 const result=await session.travel('link',{id:'ack'});
 assert.ok(result?.settled||result?.recoveredLanding===true);assert.equal(result.receipt,undefined);
 const after=await actual();assert.equal(after.link.pose,null);assert.equal(after.link.seq,before.link.seq+1);
 assert.equal(after.pose.seq,before.pose.seq+1);assert.deepEqual(session.saved().point,leg.destination.street);
 assert.deepEqual(session.street(),leg.destination.street);assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.deepEqual(events,['scene']);
 assert.equal(counts().acks,1);assert.equal(counts().reads,['stale-first','first-read-503'].includes(error)?2:1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);
 if(balance!==null)assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
});
for(const error of ['auth','uncommitted','wrong-foot','wrong-scope','partial-seq'])
test('actual original tram refuses '+error+' without speculative street release or ack replay',async t=>{
 const {session,before,actual,counts}=await setup(t,'tram',error);
 assert.equal(await session.travel('link',{id:'ack'}),null);assert.ok(session.fault());assert.equal(session.locked(),true);assert.equal(session.canRecoverLinkLanding(),false);
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(await session.travel('link',{id:'ack'}),null);
 assert.equal(counts().acks,1);assert.equal(counts().reads,error==='auth'?0:error==='uncommitted'?2:1);
 const end=await actual();assert.equal(end.link.pose===null,!['auth','uncommitted'].includes(error));
});

test('actual cancelling a tram before boarding retains original street on lost ack without fabricating a destination',async t=>{
 const {session,before,db,actual,counts}=await setup(t,'tram','cancel');
 const result=await session.travel('link',{id:'ack'});assert.equal(result?.recoveredLanding,true);assert.equal(result.receipt,undefined);
 const end=await actual();assert.equal(end.link.pose,null);assert.equal(end.link.seq,before.link.seq+1);
 assert.equal(end.pose.seq,before.pose.seq+1);assert.deepEqual(end.pose.point,before.pose.point);assert.deepEqual(session.street(),before.pose.point);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 assert.deepEqual(counts(),{acks:1,reads:1});
});

function recoveryButton(session){
 const source=readFileSync(new URL('../../../../site/city2d.js',import.meta.url),'utf8');
 const exact=source.slice(source.indexOf('let reviewedMoveRecovery=null;'),source.indexOf('if(rebuilt)rebuilt.bind('));
 const state={overlay:false,control:null,notice:{dataset:{}},messages:[]};
 const run=new Function('session','v',`
 const rebuilt={session},note=v.notice;
 const document={hidden:false,body:{setAttribute(){v.overlay=true},removeAttribute(){v.overlay=false}}};
 const canvas={parentElement:{setAttribute(){},removeAttribute(){}}};
 note.after=control=>{v.control=control};
 const $=id=>id==='world63LoadingText'?note:id==='world63Loading'?{setAttribute(){v.overlay=false},removeAttribute(){v.overlay=true}}:null;
 const button=(label,click)=>({label,click,disabled:false,remove(){v.control=null}});
 const reviewedMapIdentityReady=()=>true,clearInput=()=>{},tell=message=>v.messages.push(message);
 let path=[],nav='',last=0,lastAutoNavAdvance=null;
 ${exact}
 holdRebuildFrame(session.fault());
 return ()=>v;
 `)(session,state);
 return run();
}
for(const kind of ['tram','bus'])test('actual original '+kind+' committed ACK plus two 503: explicit read-only recovery',async t=>{
 const {session,before,db,actual,receipts,balance,leg,counts}=await setup(t,kind,'double-read-503');
 const events=[];session.listen(x=>events.push(x));
 assert.equal(await session.travel('link',{id:'ack'}),null);
 const sealed=await actual();assert.equal(sealed.link.pose,null);assert.equal(sealed.link.seq,before.link.seq+1);
 assert.equal(sealed.pose.seq,before.pose.seq+1);assert.deepEqual(sealed.pose.point,leg.destination.street);
 assert.deepEqual(session.saved().point,before.pose.point);
 assert.ok(session.fault());assert.equal(session.locked(),true);assert.deepEqual(counts(),{acks:1,reads:2});
 assert.equal(session.canRecoverLinkLanding(),true);
 assert.equal(await session.recoverLinkLandingFault(()=>false),false);assert.deepEqual(counts(),{acks:1,reads:2});
 assert.equal(await session.travel('link',{id:'ack'}),null);
 if(kind==='bus'){
  let checks=0;
  assert.equal(await session.recoverLinkLandingFault(()=>++checks===1),false);
  assert.ok(session.fault());assert.deepEqual(session.saved().point,before.pose.point);
 }
 if(kind==='tram'){
  const ui=recoveryButton(session);assert.equal(ui.overlay,true);assert.equal(ui.control.label,'重新核对下车位置');
  await ui.control.click();assert.equal(ui.overlay,false);assert.equal(ui.control,null);
  assert.ok(ui.messages.some(s=>s.includes('原下车位置')));
 }else assert.equal(await session.recoverLinkLandingFault(()=>true),true);
 assert.equal(session.fault(),null);assert.equal(session.locked(),false);assert.equal(session.scene(),'street');
 assert.deepEqual(session.saved().point,leg.destination.street);assert.deepEqual(session.street(),leg.destination.street);
 assert.equal(session.journey('link').recoveredLanding,true);
 assert.equal(session.journey('link').receipt,undefined);
 assert.deepEqual(counts(),{acks:1,reads:kind==='bus'?4:3});assert.deepEqual(events,['scene']);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);
 if(balance!==null)assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
});
for(const error of ['double-read-auth','double-read-wrong','double-read-malformed'])test('actual held tram '+error+' retires explicit recovery without speculative location',async t=>{
 const {session,before,counts}=await setup(t,'tram',error);
 assert.equal(await session.travel('link',{id:'ack'}),null);assert.equal(session.canRecoverLinkLanding(),true);
 assert.equal(await session.recoverLinkLandingFault(()=>true),false);
 assert.ok(session.fault());assert.equal(session.canRecoverLinkLanding(),false);
 assert.equal(session.locked(),true);assert.deepEqual(session.saved().point,before.pose.point);
 assert.equal(await session.travel('link',{id:'ack'}),null);assert.deepEqual(counts(),{acks:1,reads:3});
});

test('actual tram repeated temporary read outage retains only one original ACK for a later explicit check',async t=>{
 const {session,leg,counts}=await setup(t,'tram','double-read-more');
 assert.equal(await session.travel('link',{id:'ack'}),null);
 assert.equal(session.canRecoverLinkLanding(),true);
 assert.equal(await session.recoverLinkLandingFault(()=>true),false);
 assert.equal(session.canRecoverLinkLanding(),true);assert.deepEqual(counts(),{acks:1,reads:4});
 assert.equal(await session.recoverLinkLandingFault(()=>true),true);
 assert.deepEqual(session.street(),leg.destination.street);assert.deepEqual(counts(),{acks:1,reads:5});
});

test('actual uncommitted tram ACK plus read outage does not create an arrival on explicit recovery',async t=>{
 const {session,before,actual,counts}=await setup(t,'tram','uncommitted-double-read');
 assert.equal(await session.travel('link',{id:'ack'}),null);assert.equal(session.canRecoverLinkLanding(),true);
 assert.equal(await session.recoverLinkLandingFault(()=>true),false);
 assert.equal(session.canRecoverLinkLanding(),false);assert.ok(session.fault());
 const after=await actual();assert.equal(after.link.seq,before.link.seq);assert.deepEqual(after.pose,before.pose);
 assert.deepEqual(session.saved().point,before.pose.point);assert.deepEqual(counts(),{acks:1,reads:4});
});
test('actual cancelled tram with double read outage restores only the original entrance foot',async t=>{
 const {session,before,actual,counts,db}=await setup(t,'tram','cancel-double-read');
 assert.equal(await session.travel('link',{id:'ack'}),null);assert.equal(session.canRecoverLinkLanding(),true);
 assert.equal(await session.recoverLinkLandingFault(()=>true),true);
 const after=await actual();assert.equal(after.link.pose,null);assert.equal(after.link.seq,before.link.seq+1);
 assert.deepEqual(after.pose.point,before.pose.point);assert.equal(after.pose.seq,before.pose.seq+1);
 assert.deepEqual(session.street(),before.pose.point);assert.equal(session.journey('link').receipt,undefined);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 assert.deepEqual(counts(),{acks:1,reads:3});
});
