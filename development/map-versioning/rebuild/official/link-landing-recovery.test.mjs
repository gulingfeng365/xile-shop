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
import {railLeg,railSites,railOptions} from '../../../../site/city2d-rebuild-link-rail.js';
import {railConnection} from '../links/rail-plan.mjs';
import {createLinkGame} from '../../../../site/city2d-rebuild-link-game.js';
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
const railTarget='澄岭北站',railOrigin=railSites.find(s=>s.name==='喜乐西站');
const firstRail=railConnection({original,siteId:railOrigin.siteId,to:railTarget,nowMs:1000}).legs[0];
const rail=railLeg(original,firstRail),ordinaryRail=railLeg(original,railSites.flatMap(s=>railOptions(s.siteId)).find(o=>o.service==='K102'));
assert.equal(rail.mode,'hsr');assert.equal(ordinaryRail.mode,'rail');
const legs={tram,bus,ferry,rail,ordinaryRail};assert.ok(Object.values(legs).every(Boolean));
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-link.invalid',user='isolated-link-rider';

async function setup(t,kind,error){
 const leg=legs[kind],start=leg.origin.street,district=view.districtAt(...start);
 const anchor=(await view.district(district)).blocks().next().value.lots[0];
 const {db,d1,set}=database(t);set(user);
 const commerce=['bus','rail','ordinaryRail'].includes(kind),dbAdapter=commerce?fakeLedger(db):d1;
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
 let acks=0,reads=0,allPoseReads=0,movePosts=0,lastMove=null,lost=false,before=null,waitPosts=0,waitReads=0,waitLost=false,activePosts=0,activeReads=0,activeGroundReads=0,activeLost=false,passiveRaceArmed=false;
 const activeAction=error.startsWith('active-loss-')?error.split('-')[2]:null;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,ack=action==='link'&&body?.id==='ack';
  if(action==='pose'&&!body)allPoseReads++;
  const wait=action==='link'&&body?.id==='wait'&&error.startsWith('wait-loss');
  if(wait){waitPosts++;if(waitPosts===1&&error==='wait-loss-uncommitted'){waitLost=true;return new Response(null,{status:503})}}
  if(action==='link'&&!body&&waitLost){waitReads++;if(waitReads===1&&error==='wait-loss-repeat')return new Response(null,{status:503})}
  const activeWrite=action==='link'&&!!body&&body.id===activeAction;
  if(activeWrite){activePosts++;if(activePosts===1&&error.endsWith('-uncommitted')){activeLost=true;return new Response(null,{status:503})}}
  if(action==='link'&&!body&&activeLost){activeReads++;if(activeReads===1&&error.endsWith('-repeat'))return new Response(null,{status:503})}
  if(action==='pose'&&!body&&activeLost){activeGroundReads++;
   if(error.endsWith('-scope')){const q=await call(action);return Response.json({...await q.json(),scope:'f'.repeat(64)})}
   if(error.endsWith('-receipt')){const q=await call(action),x=await q.json();return Response.json({...x,link:{...x.link,receipt:{...x.link.receipt,id:'wrong-receipt'}}})}
  }
  if(action==='pose'&&!body&&waitLost&&error==='wait-loss-scope'){const actual=await call(action);return Response.json({...await actual.json(),scope:'f'.repeat(64)})}
  if(ack){acks++;if(error==='auth')return new Response(null,{status:403});
    if(error==='known-not-committed'){lost=true;return Response.json({ok:false,reason:'landing-not-committed',scope,pin,seq:body.seq},{status:409});}
    if(['uncommitted','uncommitted-double-read','uncommitted-wrong-receipt'].includes(error)){lost=true;return new Response(null,{status:503})}}
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(action==='pose'&&body?.action==='move'){movePosts++;lastMove=await r.clone().json()}
  if(action==='link'&&!body&&passiveRaceArmed){
   passiveRaceArmed=false;const stale=await r.clone().json();assert.equal(stale.pose.stage,'outside');assert.ok(stale.receipt?.id);
   const landed=await call('link',{id:'ack',seq:stale.seq});assert.ok((await landed.json()).settled);acks++;
   const confirmed=(await actual()).pose,g=await groundAt(confirmed.point);
   const next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>confirmed.point.map((n,i)=>n+d[i])).find(p=>g.clear(confirmed.point,p));assert.ok(next);
   advance(clock.motionMs+1000);const moved=await call('pose',{action:'move',pin,seq:confirmed.seq,points:[next]});
   assert.ok((await moved.json()).ok);return r
  }
  if(activeWrite&&activePosts===1){assert.equal(r.status,200);assert.ok((await r.clone().json()).ok);activeLost=true;return new Response(null,{status:503})}
  if(action==='link'&&!body&&activeLost&&activeReads===1&&error.endsWith('-race')){
   // Original owner read captured the admitted vehicle. A separate same-
   // identity page completes its real itinerary before that reply arrives.
   const stale=await r.clone().json(),run=stale.pose.run;assert.ok(stale.receipt?.id);
   advance(run.alightMs);
   const alight=await call('link',{id:'alight',seq:stale.seq});const a=await alight.json();assert.ok(a.ok,a.reason);
   advance(a.pose.stageEndsMs);
   const exit=await call('link',{id:'exit',seq:a.seq});const e=await exit.json();assert.ok(e.ok,e.reason);
   advance(e.pose.stageEndsMs);
   const ack=await call('link',{id:'ack',seq:e.seq});const done=await ack.json();assert.ok(done.settled,done.reason);
   return r
  }
  if(wait&&waitPosts===1){assert.equal(r.status,200);assert.ok((await r.clone().json()).ok);waitLost=true;return new Response(null,{status:503})}
  if(ack){assert.equal(r.status,200);assert.ok((await r.clone().json()).settled);lost=true;if(error!=='normal'&&error!=='first-read-503'&&error!=='competing-passive'&&error!=='competing-restart'&&error!=='idle-roundtrip'&&error!=='idle-dismiss')return new Response(null,{status:503})}
  if(lost&&action==='pose'&&!body){reads++;
    if(error==='first-read-503'&&reads===1||(error.startsWith('double-read')||error.endsWith('-double-read'))&&reads<=(error==='double-read-more'?4:2))return new Response(null,{status:503});
    if(error==='double-read-auth'&&reads>2)return new Response(null,{status:403});
    if(error==='double-read-malformed'&&reads>2)return Response.json({ok:true});
    if(error==='double-read-wrong'&&reads>2){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:start}})}
    if(error==='uncommitted-wrong-receipt'&&reads===2){const q=await r.json();return Response.json({...q,link:{...q.link,receipt:{...q.link.receipt,amount:q.link.receipt.amount+1}}})}
    if(error==='stale-first'&&reads===1)return Response.json(before);
    if(error==='wrong-foot'){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:start}})}
    if(error==='partial-seq'){const q=await r.json();return Response.json({...q,link:{...q.link,seq:q.link.seq-1}})}
    if(error==='wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
  }
  return r;
 });
 let session=await openRebuildSession(binding),earlier=null;scope=session.scope;
 assert.deepEqual(session.street(),start);
 const args={siteId:leg.siteId,service:leg.service,to:leg.to};
 const plan=await session.travel('link',kind==='rail'?{id:'railPlan',siteId:leg.siteId,to:railTarget}:{id:'plan',...args});assert.ok(plan?.ok,JSON.stringify(plan));assert.ok(plan.plan.canStart);assert.ok(plan.plan.fare.payable);
 if(error.startsWith('wait-loss'))return {session,db,leg,args,actual,advance,clock,waitCounts:()=>({waitPosts,waitReads})};
 if(error==='idle-other-page')return {session,db,leg,args,actual,clock,advance,counts:()=>({acks,reads}),allPoseReads:()=>allPoseReads,moveInfo:()=>({movePosts,lastMove})};
 if(error==='idle-roundtrip'){earlier=session;session=await openRebuildSession(binding)}
 const begin=await session.travel('link',kind==='rail'?{id:'waitRail',...args,destination:railTarget}:{id:'wait',...args});assert.ok(begin?.ok,JSON.stringify(begin));
 if(error==='cancel'||error==='cancel-double-read'){
  const cancel=await session.travel('link',{id:'cancel'});assert.ok(cancel?.ok);advance(cancel.pose.stageEndsMs);
  session=await openRebuildSession(binding);before=await actual();
  assert.ok(before.link.pose.cancelled);assert.equal(before.link.receipt,undefined);assert.deepEqual(before.link.pose.point,start);
  return {session,before,db,actual,counts:()=>({acks,reads}),leg};
 }
 advance(Math.max(begin.pose.readyMs,begin.pose.run.openMs));
 const menu=await session.travel('link');const choice=menu.actions.find(a=>a.id==='board');assert.ok(choice&&!choice.disabled);
 const activeBase=()=>({session,db,leg,actual,clock,advance,counts:()=>({activePosts,activeReads,activeGroundReads})});
 if(activeAction==='board')return {...activeBase(),action:{id:'board',runId:choice.runId,offer:choice.offer}};
 const onboard=await session.travel('link',{id:'board',runId:choice.runId,offer:choice.offer});assert.ok(onboard?.ok,JSON.stringify(onboard));assert.ok(onboard.receipt.id);
 const run=onboard.pose.run;advance(run.alightMs);
 assert.equal((await session.travel('link')).pose.stage,'ride');
 if(['competing-passive','competing-restart','competing-same-link','passive-same-race'].includes(error)){earlier=session;session=await openRebuildSession(binding)}
 if(activeAction==='alight')return {...activeBase(),action:{id:'alight'}};
 const alight=await session.travel('link',{id:'alight'});assert.ok(alight?.ok);advance(alight.pose.stageEndsMs);
 if(activeAction==='exit')return {...activeBase(),action:{id:'exit'}};
 const exit=await session.travel('link',{id:'exit'});assert.ok(exit?.ok);
 const projectedAck=error.startsWith('projected-ack');
 if(projectedAck){
  advance(Math.max(clock.motionMs,exit.pose.stageEndsMs-150));const edge=await session.travel('link');assert.ok(edge?.ok);assert.equal(edge.pose.stage,'exit');
 }
 if(error!=='projected-ack-lag')advance(exit.pose.stageEndsMs);
 if(!projectedAck)session=await openRebuildSession(binding);before=await actual();
 assert.equal(session.journey('link').pose.stage,projectedAck?'exit':'outside');
 if(error==='projected-ack-lag')assert.equal(before.link.pose.stage,'exit');
 else assert.deepEqual(before.link.pose.point,leg.destination.street);
 assert.deepEqual(session.saved().point,start);
 const receipts=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 const balance=commerce?db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit:null;
 return {session,earlier,before,db,actual,receipts,balance,leg,advance,clock,counts:()=>({acks,reads}),allPoseReads:()=>allPoseReads,armPassiveRace:()=>{passiveRaceArmed=true},externalAck:()=>call('link',{id:'ack',seq:before.link.seq})};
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
 assert.equal(await session.travel('link',{id:'ack'}),null);assert.ok(session.fault());assert.equal(session.locked(),true);assert.equal(session.canRecoverLinkLanding(),error==='uncommitted');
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
 assert.equal(session.canRecoverLinkLanding(),true);assert.ok(session.fault());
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


for(const kind of ['ferry','bus','tram'])test('actual '+kind+' wait commits but lost receipt cannot submit another wait or leave original ground before read',async t=>{
 const {session,db,leg,args,actual,waitCounts,advance,clock}=await setup(t,kind,'wait-loss');
 const before=await actual(),receiptCount=db.prepare('SELECT count(*) n FROM society_receipts').get().n,cash=kind==='bus'?db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit:null;
 assert.equal(await session.travel('link',{id:'wait',...args}),null);
 const after=await actual();assert.equal(after.link.seq,before.link.seq+1);assert.ok(after.link.pose);assert.deepEqual(after.pose.point,before.pose.point);assert.equal(after.pose.seq,before.pose.seq);
 assert.equal(session.scene(),'link');assert.equal(session.journey('link').held,true);
 assert.equal(await session.travel('link',{id:'wait',...args}),null);
 assert.equal(await session.travel('link',{id:'cancel'}),null);
 assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:0});
 session.mark([leg.origin.street[0]+2,leg.origin.street[1]]);assert.deepEqual(session.saved().point,before.pose.point);
 const confirmed=await session.travel('link');assert.ok(confirmed?.ok&&confirmed.pose);
 assert.equal(confirmed.seq,after.link.seq);assert.equal(confirmed.model.leg.siteId,leg.siteId);assert.deepEqual(confirmed.model.leg.origin.street,leg.origin.street);
 assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:1});assert.equal(session.linkRecoveryPending(),false);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receiptCount);
 if(cash!==null)assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,cash);
});
test('actual ferry unknown wait not committed releases only original foot after explicit owner read',async t=>{
 const {session,args,actual,waitCounts}=await setup(t,'ferry','wait-loss-uncommitted'),before=await actual();
 assert.equal(await session.travel('link',{id:'wait',...args}),null);assert.equal(session.journey('link').held,true);
 assert.equal(await session.travel('link',{id:'wait',...args}),null);assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:0});
 const read=await session.travel('link');assert.ok(read?.ok);assert.equal(read.pose,null);assert.equal(session.scene(),'street');
 assert.deepEqual(session.street(),before.pose.point);assert.equal((await actual()).pose.seq,before.pose.seq);
 assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:1});
});
test('actual ferry repeat read outage retains the same held status rather than approving a duplicate wait',async t=>{
 const {session,args,actual,waitCounts}=await setup(t,'ferry','wait-loss-repeat');
 assert.equal(await session.travel('link',{id:'wait',...args}),null);assert.equal(await session.travel('link'),null);
 assert.equal(session.journey('link').held,true);assert.equal(await session.travel('link',{id:'wait',...args}),null);
 assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:1});assert.ok((await session.travel('link')).pose);
 assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:2});assert.ok((await actual()).link.pose);
});

test('actual ferry unknown wait does not adopt a combined ground snapshot from another scope',async t=>{
 const {session,args,waitCounts,before}=await setup(t,'ferry','wait-loss-scope');
 assert.equal(await session.travel('link',{id:'wait',...args}),null);
 const old=session.saved();assert.equal(await session.travel('link'),null);assert.equal(session.journey('link').held,true);
 assert.deepEqual(session.saved(),old);assert.equal(session.scene(),'link');assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:1});
 assert.equal(await session.travel('link',{id:'wait',...args}),null);assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:1});
});
class WaitElement{
 constructor(doc){this.ownerDocument=doc;this.children=[];this.dataset={};this.style={}}
 setAttribute(k,v){this[k]=v}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children}
}
class WaitDocument extends EventTarget{
 constructor(){super();this.hidden=false;this.defaultView=new EventTarget()}
 createElement(){return new WaitElement(this)}
}
test('actual free-pilot ferry wait with lost ACK uses only explicit old owner sync; UI cannot retry or close uncertain visit',async t=>{
 const {session,leg,clock,actual,waitCounts}=await setup(t,'ferry','wait-loss-repeat');
 const doc=new WaitDocument(),controls=doc.createElement(),readout=doc.createElement(),canvas=doc.createElement(),pending=new Set(),notices=[];
 const act=fields=>{const q=session.travel('link',fields);pending.add(q);q.finally(()=>pending.delete(q));return q};
 const game=createLinkGame({session,context:{canvas,point:()=>session.street(),walking:()=>false,tell:m=>notices.push(m)},
  act,read:()=>session.journey('link'),controls,readout,now:()=>clock.motionMs});
 const find=id=>controls.children[0]?.children.find(e=>e.dataset.mapAction==='link-'+id);
 async function click(id){const b=find(id);assert.ok(b,id+' '+canvas.dataset.linkStage);assert.ok(!b.disabled);b.onclick();for(let i=0;i<5||pending.size;i++){if(pending.size)await Promise.all([...pending]);else await Promise.resolve()}}
 assert(await game.open(leg.siteId));assert.equal(canvas.dataset.linkStage,'station');await click('plan');assert.equal(canvas.dataset.linkStage,'plan');
 await click('wait');assert.ok((await actual()).link.pose);assert.equal(canvas.dataset.linkStage,'hold');assert.ok(find('refresh'));
 assert.equal(find('wait'),undefined);assert.equal(find('close'),undefined);assert.equal(game.close(),false);
 assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:0});
 await click('refresh');assert.equal(canvas.dataset.linkStage,'hold');assert.ok(find('refresh'));assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:1});
 await click('refresh');assert.ok(['enter','wait'].includes(canvas.dataset.linkStage));assert.equal(find('wait'),undefined);
 assert.deepEqual(waitCounts(),{waitPosts:1,waitReads:2});assert.equal(game.close(),false);game.dispose();
});

for(const [kind,action] of [['bus','board'],['tram','board'],['ferry','board'],['ferry','alight'],['ferry','exit']])
test('actual '+kind+' lost '+action+' read validates current original owner and exact visit without duplicate charges',async t=>{
 const q=await setup(t,kind,'active-loss-'+action),{session,db,actual,counts}=q,before=await actual();
 const originalBalance=kind==='bus'?db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit:null;
 assert.equal(await session.travel('link',q.action),null);const after=await actual();assert.equal(after.link.seq,before.link.seq+1);assert.equal(after.pose.seq,before.pose.seq);assert.deepEqual(after.pose.point,before.pose.point);
 const receipt=after.link.receipt;assert.ok(receipt?.id);const currentBalance=kind==='bus'?db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit:null;
 if(kind==='bus')assert.equal(currentBalance,originalBalance-receipt.amount);
 assert.equal(await session.travel('link',q.action),null);assert.deepEqual(counts(),{activePosts:1,activeReads:0,activeGroundReads:0});
 const read=await session.travel('link');assert.ok(read?.ok);assert.equal(read.receipt.id,receipt.id);assert.equal(read.seq,after.link.seq);
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(session.linkRecoveryPending(),false);
 assert.deepEqual(counts(),{activePosts:1,activeReads:1,activeGroundReads:1});
 if(kind==='bus')assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,currentBalance);
});
test('actual bus board unknown but not committed reads unchanged visit, no assumed ticket or debit',async t=>{
 const q=await setup(t,'bus','active-loss-board-uncommitted'),{session,db,actual,counts}=q,before=await actual(),cash=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit;
 assert.equal(await session.travel('link',q.action),null);const current=await session.travel('link');assert.equal(current.seq,before.link.seq);assert.equal(current.receipt,undefined);assert.equal(session.linkRecoveryPending(),false);
 assert.deepEqual(counts(),{activePosts:1,activeReads:1,activeGroundReads:1});assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,cash);
});
test('actual original boarding unknown then wrong combined scope cannot release the unconfirmed onboard view',async t=>{
 const q=await setup(t,'bus','active-loss-board-scope'),{session,actual,counts}=q,before=await actual();
 assert.equal(await session.travel('link',q.action),null);assert.ok((await actual()).link.receipt?.id);
 assert.equal(await session.travel('link'),null);assert.equal(session.linkRecoveryPending(),true);assert.deepEqual(session.saved().point,before.pose.point);
 assert.deepEqual(counts(),{activePosts:1,activeReads:1,activeGroundReads:1});
});
test('actual original boarding reply captured before another same-role page settles cannot release stale in-car view',async t=>{
 const q=await setup(t,'bus','active-loss-board-race'),{session,leg,db,actual,counts}=q,before=await actual();
 assert.equal(await session.travel('link',q.action),null);const boarded=await actual();assert.ok(boarded.link.receipt?.id);
 const balance=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit;
 assert.equal(await session.travel('link'),null);const after=await actual();assert.equal(after.link.pose,null);assert.equal(after.pose.seq,before.pose.seq+1);assert.deepEqual(after.pose.point,leg.destination.street);
 assert.equal(session.linkRecoveryPending(),true);assert.deepEqual(session.saved().point,before.pose.point);assert.equal(session.scene(),'link');
 assert.equal(await session.travel('link',q.action),null);assert.deepEqual(counts(),{activePosts:1,activeReads:1,activeGroundReads:1});
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 assert.equal(await session.travel('link'),null);assert.ok(session.fault());assert.deepEqual(session.saved().point,before.pose.point);
});

test('actual original ferry boarding unknown refuses a different real-visit receipt identifier before unlocking',async t=>{
 const q=await setup(t,'ferry','active-loss-board-receipt'),{session,actual,counts}=q,before=await actual();
 assert.equal(await session.travel('link',q.action),null);assert.ok((await actual()).link.receipt?.id);
 assert.equal(await session.travel('link'),null);assert.equal(session.linkRecoveryPending(),true);assert.deepEqual(session.saved().point,before.pose.point);
 assert.deepEqual(counts(),{activePosts:1,activeReads:1,activeGroundReads:1});
});
test('actual free-pilot ferry boarding repeat outage holds the original and a valid later read/reload keeps exactly the same real vessel receipt',async t=>{
 const q=await setup(t,'ferry','active-loss-board-repeat'),{session,actual,counts}=q,before=await actual();
 assert.equal(await session.travel('link',q.action),null);const current=await actual();assert.ok(current.link.receipt?.id);
 assert.equal(await session.travel('link'),null);assert.equal(session.linkRecoveryPending(),true);
 assert.deepEqual(counts(),{activePosts:1,activeReads:1,activeGroundReads:0});
 const read=await session.travel('link');assert.equal(read.receipt.id,current.link.receipt.id);assert.equal(session.linkRecoveryPending(),false);
 assert.deepEqual(counts(),{activePosts:1,activeReads:2,activeGroundReads:1});
 const reload=await openRebuildSession(binding);assert.equal(reload.scene(),'link');assert.equal(reload.journey('link').receipt.id,current.link.receipt.id);
 assert.deepEqual(reload.street(),before.pose.point);assert.equal((await actual()).pose.seq,before.pose.seq);assert.equal(counts().activePosts,1);
});


for(const kind of ['bus','tram','ferry','rail','ordinaryRail'])test('actual other-page '+kind+' settlement and lawful subsequent walk cannot replace the old active ride via passive GET',async t=>{
 const {session,earlier,before,db,actual,receipts,balance,leg,advance,clock,counts}=await setup(t,kind,'competing-passive');
 const old=earlier.journey('link'),events=[];earlier.listen((...e)=>events.push(e));assert.equal(old.pose.stage,'ride');
 assert.ok((await session.travel('link',{id:'ack'}))?.settled);const arrival=(await actual()).pose;
 assert.deepEqual(arrival.point,leg.destination.street);assert.equal(arrival.seq,before.pose.seq+1);
 const ground=session.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>arrival.point.map((n,i)=>n+d[i])).find(p=>ground.clear(arrival.point,p));
 assert.ok(next);advance(clock.motionMs+1000);session.mark(next);assert.ok(await session.flush());
 const after=await actual();assert.equal(after.pose.seq,arrival.seq+1);assert.deepEqual(after.pose.point,next);
 assert.notDeepEqual(after.pose.point,before.pose.point);assert.equal(after.link.pose,null);
 const result=await earlier.travel('link');assert.equal(earlier.scene(),'link');assert.equal(result,null);
 assert.deepEqual(earlier.journey('link'),old);assert.deepEqual(earlier.saved(),before.pose);assert.ok(earlier.fault());assert.ok(earlier.locked());
 assert.deepEqual(events,[]);assert.equal(await earlier.travel('link'),null);assert.equal(await earlier.travel('link',{id:'ack'}),null);
 assert.deepEqual(counts(),{acks:1,reads:1});assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);
 if(balance!==null)assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 const rebound=await openRebuildSession(binding);assert.equal(rebound.scene(),'street');assert.deepEqual(rebound.street(),after.pose.point);
 assert.equal((await actual()).pose.seq,after.pose.seq);
});


for(const kind of ['bus','tram','ferry'])test('actual other-page '+kind+' next legitimate return trip cannot replace a different active visit from the former route',async t=>{
 const {session,earlier,before,db,actual,balance,leg,counts}=await setup(t,kind,'competing-restart');
 const old=earlier.journey('link');assert.equal(old.pose.stage,'ride');assert.ok((await session.travel('link',{id:'ack'}))?.settled);
 const returned=(await actual()).pose;assert.deepEqual(returned.point,leg.destination.street);
 const option=kind==='bus'?busOptions(silver,leg.destination.siteId).find(o=>o.to===leg.from):
   kind==='tram'?tramOptions(leg.destination.siteId).find(o=>o.to===leg.from):{service:leg.service};
 assert.ok(option);const args={siteId:leg.destination.siteId,service:option.service,to:leg.from};
 const plan=await session.travel('link',{id:'plan',...args});assert.ok(plan?.ok&&plan.plan.canStart,JSON.stringify(plan));
 const waited=await session.travel('link',{id:'wait',...args});assert.ok(waited?.ok);const real=await actual();
 assert.equal(real.link.model.leg.siteId,args.siteId);assert.notEqual(real.link.model.leg.siteId,old.model.leg.siteId);
 assert.equal(real.pose.seq,before.pose.seq+1);assert.deepEqual(real.pose.point,returned.point);
 const result=await earlier.travel('link');assert.deepEqual(earlier.journey('link'),old);assert.equal(result,null);assert.equal(earlier.scene(),'link');
 assert.deepEqual(earlier.saved(),before.pose);assert.ok(earlier.fault());assert.ok(earlier.locked());assert.equal(await earlier.travel('link'),null);
 assert.deepEqual(counts(),{acks:1,reads:1});
 if(balance!==null)assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 const rebound=await openRebuildSession(binding);assert.deepEqual(rebound.street(),returned.point);assert.equal(rebound.journey('link').seq,real.link.seq);
});


for(const kind of ['bus','rail','ordinaryRail'])test('actual another page advances a legitimate same original '+kind+' visit, verifying a sequence advance once and avoiding steady extra lookup',async t=>{
 const {earlier,before,actual,counts,allPoseReads}=await setup(t,kind,'competing-same-link');
 const old=earlier.journey('link');assert.equal(old.pose.stage,'ride');const count=allPoseReads(),out=await earlier.travel('link');assert.ok(out?.ok);assert.equal(allPoseReads(),count+1);
 assert.equal(out.pose.stage,'outside');assert.equal(out.receipt.id,old.receipt.id);
 assert.equal(out.model.visit.enteredMs,old.model.visit.enteredMs);assert.deepEqual(out.model.visit.start,old.model.visit.start);
 assert.deepEqual(earlier.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);
 assert.equal(earlier.scene(),'link');assert.equal(earlier.fault(),null);assert.deepEqual(counts(),{acks:0,reads:0});
 const steady=await earlier.travel('link');assert.ok(steady?.ok);assert.equal(steady.seq,out.seq);assert.equal(allPoseReads(),count+1);
});


for(const kind of ['bus','tram','ferry','rail','ordinaryRail'])test('actual other-page '+kind+' new wait cannot enter a street browser whose original mirror was idle',async t=>{
 const {session,db,args,actual,counts,allPoseReads}=await setup(t,kind,'idle-other-page'),before=await actual(),events=[];
 const other=await openRebuildSession(binding),wait=await other.travel('link',kind==='rail'?{id:'waitRail',...args,destination:railTarget}:{id:'wait',...args});assert.ok(wait?.ok);assert.ok(wait.pose);
 const current=await actual();assert.ok(current.link.pose);assert.equal(current.link.seq,before.link.seq+1);assert.deepEqual(current.pose,before.pose);
 const old=session.journey('link'),reads=allPoseReads();session.listen((...e)=>events.push(e));const result=await session.travel('link');
 assert.equal(session.scene(),'street');assert.equal(result,null);assert.deepEqual(session.journey('link'),old);
 assert.deepEqual(session.saved(),before.pose);assert.ok(session.fault());assert.ok(session.locked());
 assert.deepEqual(events,[]);assert.equal(allPoseReads(),reads);assert.deepEqual(counts(),{acks:0,reads:0});
 assert.equal(await session.travel('link',{id:'wait',...args}),null);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
test('actual other-page ferry roundtrip settlement cannot leave an old idle link mirror authorized to walk from old ground',async t=>{
 const {session,earlier,before,actual,leg,counts,allPoseReads}=await setup(t,'ferry','idle-roundtrip');
 assert.ok((await session.travel('link',{id:'ack'}))?.settled);const after=await actual();assert.equal(after.link.pose,null);
 assert.deepEqual(after.pose.point,leg.destination.street);assert.equal(after.pose.seq,before.pose.seq+1);
 const old=earlier.journey('link'),reads=allPoseReads();assert.equal(await earlier.travel('link'),null);
 assert.deepEqual(earlier.journey('link'),old);assert.deepEqual(earlier.saved(),before.pose);assert.equal(earlier.scene(),'street');assert.ok(earlier.fault());assert.ok(earlier.locked());
 assert.equal(allPoseReads(),reads+1);assert.deepEqual(counts(),{acks:1,reads:2});
});


test('actual legacy rail connection dismissal in another page is a legal empty sequence advance with unchanged original ground',async t=>{
 const {session,db,actual,counts,balance,allPoseReads}=await setup(t,'rail','idle-dismiss');
 const finished=await session.travel('link',{id:'ack'});assert.ok(finished?.settled);assert.equal(finished.nextRail.to,railTarget);
 const before=await actual(),other=await openRebuildSession(binding);
 const dismissed=await other.travel('link',{id:'dismissRail'});assert.ok(dismissed?.dismissed);
 const current=await actual();assert.equal(current.link.seq,before.link.seq+1);assert.deepEqual(current.pose,before.pose);
 const reads=allPoseReads(),observed=await session.travel('link');assert.ok(observed?.ok);assert.equal(observed.seq,current.link.seq);
 assert.equal(allPoseReads(),reads+1);assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.deepEqual(session.saved(),before.pose);
 assert.ok((await session.travel('link'))?.ok);assert.equal(allPoseReads(),reads+1);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);assert.equal(counts().acks,1);
});


for(const kind of ['bus','tram','ferry'])test('actual direct walking owner journey-active '+kind+' rejection must not repeatedly rewind and re-enable the old street',async t=>{
 const {session,args,actual,clock,advance,moveInfo}=await setup(t,kind,'idle-other-page'),before=await actual(),events=[];
 const other=await openRebuildSession(binding);assert.ok((await other.travel('link',{id:'wait',...args}))?.ok);
 const ground=session.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>before.pose.point.map((n,i)=>n+d[i])).find(p=>ground.clear(before.pose.point,p));assert.ok(next);
 advance(clock.motionMs+1000);session.listen((...e)=>events.push(e));session.mark(next);assert.equal(await session.flush(),false);
 const {movePosts,lastMove}=moveInfo();assert.equal(movePosts,1);assert.equal(lastMove.reason,'journey-active');
 assert.equal(lastMove.pose.seq,before.pose.seq);assert.deepEqual(lastMove.pose.point,before.pose.point);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual(session.street(),before.pose.point);
 assert.ok(session.fault());assert.ok(session.locked());assert.deepEqual(events,[]);
 session.mark(before.pose.point);assert.equal(await session.flush(),false);assert.equal(moveInfo().movePosts,1);
 const actualOwner=await actual();assert.deepEqual(actualOwner.pose,before.pose);assert.ok(actualOwner.link.pose);
});

for(const kind of ['bus','tram','ferry'])test('actual '+kind+' passive same-visit stale exit reply after another page completes and legally walks must retain original ride',async t=>{
 const {earlier,before,db,actual,receipts,balance,counts,allPoseReads,armPassiveRace}=await setup(t,kind,'passive-same-race');
 const old=earlier.journey('link'),reads=allPoseReads(),events=[];assert.equal(old.pose.stage,'ride');earlier.listen((...e)=>events.push(e));
 armPassiveRace();assert.equal(await earlier.travel('link'),null);
 const current=await actual();assert.equal(current.pose.seq,before.pose.seq+2);assert.equal(current.link.pose,null);assert.equal(current.link.seq,before.link.seq+1);
 assert.deepEqual(earlier.saved(),before.pose);assert.deepEqual(earlier.journey('link'),old);assert.equal(earlier.scene(),'link');assert.ok(earlier.fault());assert.equal(earlier.locked(),true);
 assert.deepEqual(events,[]);assert.equal(allPoseReads(),reads+1);assert.equal(await earlier.travel('link',{id:'ack'}),null);
 assert.equal(counts().acks,1);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);
 if(balance!==null)assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance)
});

for(const kind of ['tram','ferry','rail','ordinaryRail'])test('actual '+kind+' projected-only exit waits for authoritative outside before the once-only automatic ACK',async t=>{
 const {session,before,actual,clock,db,receipts,balance,counts,leg}=await setup(t,kind,'projected-ack-loss');
 assert.equal(session.journey('link').pose.stage,'exit');assert.equal(before.link.pose.stage,'outside');
 const doc=new WaitDocument(),controls=doc.createElement(),readout=doc.createElement(),canvas=doc.createElement(),pending=new Set(),requests=[],notices=[];
 let local=session.journey('link').nowMs;
 const act=fields=>{requests.push(fields);const q=session.travel('link',fields);pending.add(q);q.finally(()=>pending.delete(q));return q};
 const game=createLinkGame({session,context:{canvas,point:()=>session.street(),walking:()=>false,tell:m=>notices.push(m)},
  act,read:()=>session.journey('link'),controls,readout,now:()=>local});
 t.after(()=>game.dispose());
 async function drain(){for(let i=0;i<6||pending.size;i++){if(pending.size)await Promise.all([...pending]);else await Promise.resolve()}}
 local=clock.motionMs;game.step(local);await drain();
 assert.equal(requests[0],null,'the first projected-only exit action must be owner read, not ACK');
 assert.deepEqual(counts(),{acks:0,reads:0});assert.equal(session.journey('link').pose.stage,'outside');
 game.step(local);await drain();const landed=await actual();
 assert.equal(landed.pose.seq,before.pose.seq+1);assert.deepEqual(landed.pose.point,leg.destination.street);assert.equal(landed.link.pose,null);
 assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.deepEqual(session.saved(),landed.pose);
 assert.deepEqual(counts(),{acks:1,reads:1});assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);
 if(balance!==null)assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance)
});

test('actual previous cached link host cannot submit owner ACK from an unconfirmed projected exit',async t=>{
 const {session,before,actual,counts,leg}=await setup(t,'tram','projected-ack-loss');
 assert.equal(session.journey('link').pose.stage,'exit');const original=await session.travel('link',{id:'ack'});
 assert.equal(original?.ok,false);assert.equal(counts().acks,0);assert.deepEqual((await actual()).pose,before.pose);assert.equal(session.scene(),'link');
 const fresh=await session.travel('link');assert.ok(fresh?.ok);assert.equal(fresh.pose.stage,'outside');
 const completed=await session.travel('link',{id:'ack'});assert.ok(completed?.recoveredLanding);const landed=await actual();
 assert.equal(landed.pose.seq,before.pose.seq+1);assert.deepEqual(landed.pose.point,leg.destination.street);assert.deepEqual(session.saved(),landed.pose);
 assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.deepEqual(counts(),{acks:1,reads:1})
});

test('actual original bus already at authoritative outside still automatically settles once without a projected-exit check',async t=>{
 const {session,before,actual,clock,counts,leg}=await setup(t,'bus','normal');
 assert.equal(session.journey('link').pose.stage,'outside');
 const doc=new WaitDocument(),controls=doc.createElement(),readout=doc.createElement(),canvas=doc.createElement(),pending=new Set(),requests=[];
 const act=fields=>{requests.push(fields);const q=session.travel('link',fields);pending.add(q);q.finally(()=>pending.delete(q));return q};
 const game=createLinkGame({session,context:{canvas,point:()=>session.street(),walking:()=>false,tell(){}},act,read:()=>session.journey('link'),controls,readout,now:()=>clock.motionMs});
 t.after(()=>game.dispose());game.step(clock.motionMs);
 for(let i=0;i<5||pending.size;i++){if(pending.size)await Promise.all([...pending]);else await Promise.resolve()}
 assert.deepEqual(requests,[{id:'ack'}]);const landed=await actual();assert.equal(landed.pose.seq,before.pose.seq+1);assert.deepEqual(landed.pose.point,leg.destination.street);assert.deepEqual(session.saved(),landed.pose);assert.equal(session.scene(),'street');assert.deepEqual(counts(),{acks:1,reads:1})
});

test('actual tram projection slightly ahead of owner reads once immediately, waits the old gap, then settles once',async t=>{
 const {session,before,actual,clock,advance,counts,leg}=await setup(t,'tram','projected-ack-lag');
 const doc=new WaitDocument(),controls=doc.createElement(),readout=doc.createElement(),canvas=doc.createElement(),pending=new Set(),requests=[];
 let local=session.journey('link').nowMs;const end=session.journey('link').pose.stageEndsMs;
 const act=fields=>{requests.push(fields);const q=session.travel('link',fields);pending.add(q);q.finally(()=>pending.delete(q));return q};
 const game=createLinkGame({session,context:{canvas,point:()=>session.street(),walking:()=>false,tell(){}},act,read:()=>session.journey('link'),controls,readout,now:()=>local});
 t.after(()=>game.dispose());async function drain(){for(let i=0;i<5||pending.size;i++){if(pending.size)await Promise.all([...pending]);else await Promise.resolve()}}
 local=end;game.step(local);await drain();assert.deepEqual(requests,[null]);assert.equal(session.journey('link').pose.stage,'exit');assert.equal(counts().acks,0);
 for(const dt of [10,50,100,300,600]){local=end+dt;game.step(local);await drain()}
 assert.deepEqual(requests,[null]);assert.equal(counts().acks,0);
 advance(end);local=end+651;game.step(local);await drain();assert.deepEqual(requests,[null,null]);assert.equal(session.journey('link').pose.stage,'outside');
 game.step(local);await drain();const landed=await actual();assert.deepEqual(requests,[null,null,{id:'ack'}]);assert.equal(landed.pose.seq,before.pose.seq+1);assert.deepEqual(landed.pose.point,leg.destination.street);assert.deepEqual(session.saved(),landed.pose);assert.equal(session.fault(),null);assert.deepEqual(counts(),{acks:1,reads:1})
});

for(const error of ['uncommitted','known-not-committed'])test('actual same original tram outside remains read-only and may confirm a later legitimate owner landing '+error,async t=>{
 const q=await setup(t,'tram',error),{session,before,leg,counts}=q;
 assert.equal(await session.travel('link',{id:'ack'}),null);
 assert.equal(session.canRecoverLinkLanding(),true);
 if(error==='known-not-committed')assert.match(session.fault(),/尚未提交/);
 assert.deepEqual(session.saved().point,before.pose.point);
 assert.deepEqual(counts(),{acks:1,reads:2});
 assert.equal(await session.recoverLinkLandingFault(),false);
 assert.equal(session.canRecoverLinkLanding(),true);
 assert.deepEqual(counts(),{acks:1,reads:4});
 assert.equal(await session.travel('link',{id:'ack'}),null);
 // A separate original same-scope page can later legally finalize its
 // actual trip; this tab's recovery does not call the ACK again.
 const separate=await q.externalAck();assert.equal(separate.status,200);assert.equal((await separate.json()).settled,true);
 assert.equal(await session.recoverLinkLandingFault(),true);
 assert.deepEqual(session.saved().point,leg.destination.street);
 assert.equal(session.canRecoverLinkLanding(),false);assert.deepEqual(counts(),{acks:1,reads:5});
});
test('old outside with changed receipt amount is not a pending ordinary proof',async t=>{
 const {session,before,counts}=await setup(t,'tram','uncommitted-wrong-receipt');
 assert.equal(await session.travel('link',{id:'ack'}),null);
 assert.equal(session.canRecoverLinkLanding(),false);
 assert.deepEqual(session.saved().point,before.pose.point);assert.deepEqual(counts(),{acks:1,reads:2});
});
