import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {linkGround} from '../links/net.mjs';
import {railSite,railSites} from '../../../../site/city2d-rebuild-link-rail.js';
import {connections,terminals} from '../../../../site/city2d-hubs.js';
import {metro2Gate,metro2Stops,metro2SampleAtMotion} from '../../../../site/city2d-corridors.js';
import {blockKey,coreX,coreY} from '../../../../site/city2d-grid.js';
import {railMotionProtocol,railwayRoleBinding} from '../../../../site/city2d-rail-resume.js';
import {railAction,metro2Action} from '../../../society/rail-life.mjs';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,folder));
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
const source=name=>railSite(original,railSites.find(s=>s.name===name).siteId).point;
const origin='https://isolated-original-rail.invalid',releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),user='isolated-native-passenger';
const check=(ok,msg)=>assert.ok(ok,msg);
async function setup(t,kind,mode){
 const {db,d1,set}=database(t),env={XILE_DB:d1};set(user);
 const start=kind==='metro'?[coreX+565,coreY+204]:source('喜乐西站');
 const district=view.districtAt(...start),anchor=(await view.district(district)).blocks().next().value.lots[0];
 const clock={protocol:railMotionProtocol,revision:3,motionMs:3200,worldMs:660000,paused:false,rate:50};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district,[null,null,null,anchor.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:anchor.id,migration:{ok:true,
  pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:start[0],y:start[1]}}}};
 const host=createOwnerScene({view,original,openActor});let scope,acks=0,reads=0,lost=false,beforeSnapshot=null,allPoseReads=0,raceArmed=false;
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=(ms-clock.motionMs)*50;clock.motionMs=ms}
 async function call(action='pose',body=null,extra={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin,...(scope?{'X-Map-Actor':scope}:{})});
  for(const [k,v] of Object.entries(extra))h.set(k,v);
  return host(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async(action='pose')=>{const r=await call(action);assert.equal(r.status,200);return r.json()};
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null;
  if(action==='pose'&&!body)allPoseReads++;
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(mode==='legacy-active-race'&&raceArmed&&action==='link'&&!body){
   raceArmed=false;const stale=await r.clone().json();assert.equal(stale.pose.stage,'outside');
   const ack=await call('link',{id:'ack',seq:stale.seq});assert.ok((await ack.json()).settled);acks++;
   const landed=(await actual()).pose,g=await linkGround(fixture)(landed.point);
   const next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>landed.point.map((x,i)=>x+d[i])).find(p=>g.clear(landed.point,p));assert.ok(next);
   advance(clock.motionMs+1000);const moved=await call('pose',{action:'move',pin,seq:landed.seq,points:[next]});
   assert.ok((await moved.clone().json()).ok);return r
  }
  if(action==='link'&&body?.id==='ack'){
   acks++;assert.equal(r.status,200);assert.ok((await r.clone().json()).settled);
   if(mode.startsWith('lost')){lost=true;return new Response(null,{status:503})}
  }
  if(action==='pose'&&!body&&lost){
   reads++;
   if(mode==='lost-auth')return new Response(null,{status:403});
   if(mode==='lost-double'&&reads<=2)return new Response(null,{status:503});
   if(mode==='lost-stale-first'&&reads===1)return Response.json(beforeSnapshot);
   if(mode==='lost-later-move'&&reads===1){
    const landed=(await r.clone().json()).pose,g=await linkGround(fixture)(landed.point);
    const next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>landed.point.map((x,i)=>x+d[i])).find(p=>g.clear(landed.point,p));assert.ok(next);
    advance(clock.motionMs+1000);const moved=await call('pose',{action:'move',pin,seq:landed.seq,points:[next]});
    assert.ok((await moved.clone().json()).ok);return await call('pose')
   }
  }
  return r
 });
 const ground=await openRebuildSession(binding);scope=ground.scope;assert.deepEqual(ground.street(),start);
 const person=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(user).body);
 // This fixture executes the real original native rail action first. The
 // same authoritative role binding and zero receipt are written in the
 // disposable SQLite actor, never to a production identity.
 const state={now:clock.worldMs};
 function persist(command,delta){
  assert.equal(delta,0);const version=db.prepare('SELECT version FROM society_world').get().version+1;
  db.exec('BEGIN');
  try{
   db.prepare("UPDATE society_entities SET body=?,revision=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(person),version,user);
   db.prepare('INSERT INTO society_receipts(actor,command,delta,request_id,version,world_ms) VALUES(?,?,?,?,?,?)').run(user,JSON.stringify(command),delta,command.request,version,state.now);
   db.prepare("UPDATE society_world SET version=?,body=json_set(body,'$.now',?)").run(version,state.now);
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 let board,end,destination;
 if(kind==='metro'){
  const train=metro2SampleAtMotion(clock.motionMs);assert.equal(train.from,metro2Stops[0]);
  board={type:'metro2',op:'board',request:'original-metro-board',service:train.id,from:train.from,to:train.to};
  const [delta]=metro2Action(state,person,board,{room:'metro-0:1',...metro2Gate},check,clock);
  Object.assign(person.metro2Journey,railwayRoleBinding(person,scope),{boardRequest:board.request,boardedWorldMs:state.now,boardedMotionMs:clock.motionMs});
  end=person.metro2Journey.until/50;destination=[7894042,8350032];persist(board,delta)
 }else{
  const line=connections.find(l=>l.mode==='高铁'&&l.path.includes('喜乐西站')&&l.path.includes('松泽湖站')),station=terminals.find(q=>q.name==='喜乐西站');
  board={type:'railLife',op:'board',request:'original-train-board',line:line.name,from:'喜乐西站',to:'松泽湖站'};
  const [delta]=railAction(state,person,board,check,{room:'metro-'+blockKey(station.i,station.j)+':1',...metro2Gate},clock);
  Object.assign(person.railJourney,railwayRoleBinding(person,scope));end=person.railJourney.arriveMotion;destination=source('松泽湖站');persist(board,delta)
 }
 let session=await openRebuildSession(binding);assert.equal(session.journey('link').actions[0].id,'resume');assert.equal(session.journey('link').model.visit.legacy.phase,'resume');
 const resumed=await session.travel('link',{id:'resume'});assert.ok(resumed?.ok,JSON.stringify(resumed));assert.ok(resumed.model.visit.legacy);
 advance(end);const due=await session.travel('link');assert.ok(due?.legacyCommand);
 const arrive={...due.legacyCommand,request:'original-'+kind+'-arrival'};state.now=clock.worldMs;
 const [delta]=kind==='metro'?metro2Action(state,person,arrive,null,check,clock):railAction(state,person,arrive,check,null,clock);
 persist(arrive,delta);
 const platform=await session.travel('link');assert.equal(platform?.pose?.stage,'platform',JSON.stringify(platform));
 const earlier=['same-legacy-stage','legacy-active-race'].includes(mode)?await openRebuildSession(binding):null;
 const exit=await session.travel('link',{id:'exit'});assert.ok(exit?.ok,JSON.stringify(exit));advance(exit.pose.stageEndsMs);
 session=await openRebuildSession(binding);const before=await actual();beforeSnapshot=before;
 assert.equal(before.link.pose.stage,'outside');assert.deepEqual(before.link.pose.point,destination);assert.deepEqual(before.pose.point,start);
 assert.ok(before.link.model.visit.legacy);assert.equal(before.link.receipt,undefined);
 return {session,before,actual,advance,clock,counts:()=>({acks,reads}),db,destination,earlier,person,state,persist,scope,allPoseReads:()=>allPoseReads,armRace:()=>{raceArmed=true}};
}
for(const kind of ['train','metro'])for(const mode of ['lost','competing','normal'])test('actual original '+kind+' legacy ground ACK '+mode,async t=>{
 const {session,before,actual,advance,clock,counts,db,destination}=await setup(t,kind,mode);
 const receipts=db.prepare('SELECT count(*) n FROM society_receipts').get().n,events=[];session.listen((...a)=>events.push(a));
 let after;
 if(mode==='competing'){
  const other=await openRebuildSession(binding);const ack=await other.travel('link',{id:'ack'});assert.ok(ack?.settled,JSON.stringify(ack));const landed=(await actual()).pose;
  assert.deepEqual(landed.point,destination);const g=other.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>landed.point.map((x,i)=>x+d[i])).find(p=>g.clear(landed.point,p));assert.ok(next);
  advance(clock.motionMs+1000);other.mark(next);assert.ok(await other.flush());after=await actual();assert.equal(after.pose.seq,before.pose.seq+2);
  assert.equal(await session.travel('link'),null);assert.equal(session.scene(),'link');assert.deepEqual(session.saved(),before.pose);assert.ok(session.fault());assert.deepEqual(events,[]);
  assert.equal(await session.travel('link',{id:'ack'}),null)
 }else{
  const result=await session.travel('link',{id:'ack'});after=await actual();
  assert.ok(result?.settled||result?.recoveredLanding===true);assert.equal(after.pose.seq,before.pose.seq+1);assert.deepEqual(after.pose.point,destination);
  assert.deepEqual(session.saved(),after.pose);assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.deepEqual(events,[['scene']]);
 }
 assert.equal(after.link.pose,null);assert.equal(after.link.seq,before.link.seq+1);assert.equal(counts().acks,1);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts)
});

for(const mode of ['lost-double','lost-stale-first','lost-auth','lost-later-move'])test('actual original Metro2 native exit '+mode,async t=>{
 const {session,before,actual,counts,db,destination}=await setup(t,'metro',mode),events=[],total=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 session.listen((...a)=>events.push(a));const received=await session.travel('link',{id:'ack'});
 if(mode==='lost-stale-first')assert.ok(received?.recoveredLanding);
 else{
  assert.equal(received,null);assert.deepEqual(session.saved(),before.pose);assert.ok(session.fault());assert.equal(session.scene(),'link');assert.deepEqual(events,[]);
  assert.equal(await session.travel('link',{id:'ack'}),null);
  const retry=session.canRecoverLinkLanding();
  if(mode==='lost-double'){assert.equal(retry,true);assert.ok(await session.recoverLinkLandingFault())}
  else{assert.equal(retry,false);assert.equal(await session.recoverLinkLandingFault(),false)}
 }
 const final=await actual();assert.equal(final.link.pose,null);assert.equal(final.link.seq,before.link.seq+1);assert.equal(counts().acks,1);
 if(mode==='lost-double'||mode==='lost-stale-first'){
  assert.equal(final.pose.seq,before.pose.seq+1);assert.deepEqual(final.pose.point,destination);assert.deepEqual(session.saved(),final.pose);assert.deepEqual(events,[['scene']]);assert.equal(session.fault(),null);
 }else{assert.equal(final.pose.seq,before.pose.seq+(mode==='lost-later-move'?2:1));assert.deepEqual(session.saved(),before.pose);assert.ok(session.fault());assert.deepEqual(events,[])}
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,total)
});

test('actual old native railway visit cannot passively adopt a later legitimate captured return train',async t=>{
 const {session,before,actual,clock,person,state,persist,scope,counts,db}=await setup(t,'train','new-visit');
 const old=session.journey('link'),events=[];session.listen((...a)=>events.push(a));
 const other=await openRebuildSession(binding);assert.ok((await other.travel('link',{id:'ack'}))?.settled);
 const arrived=await actual();assert.equal(arrived.pose.seq,before.pose.seq+1);
 const from=old.model.leg.to,to=old.model.leg.from,station=terminals.find(q=>q.name===from);
 const command={type:'railLife',op:'board',request:'original-native-return-board',line:old.model.leg.service,from,to};
 state.now=clock.worldMs;const [delta]=railAction(state,person,command,check,{room:'metro-'+blockKey(station.i,station.j)+':1',...metro2Gate},clock);
 Object.assign(person.railJourney,railwayRoleBinding(person,scope));persist(command,delta);
 const fresh=await openRebuildSession(binding);assert.equal(fresh.journey('link').actions[0].id,'resume');
 const resumed=await fresh.travel('link',{id:'resume'});assert.ok(resumed?.ok);assert.equal(resumed.model.leg.from,from);
 const current=await actual();assert.equal(current.link.model.leg.to,to);assert.notEqual(current.link.model.leg.to,old.model.leg.to);
 assert.deepEqual(current.pose,arrived.pose);const count=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 assert.equal(await session.travel('link'),null);assert.ok(session.fault());assert.equal(session.scene(),'link');assert.deepEqual(session.journey('link'),old);assert.deepEqual(session.saved(),before.pose);assert.deepEqual(events,[]);
 assert.equal(await session.travel('link',{id:'ack'}),null);assert.equal(counts().acks,1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,count);
 assert.deepEqual(await actual(),current)
});

test('actual captured native Metro2 same real visit may advance a lawful exit before settling',async t=>{
 const {earlier,before,actual,allPoseReads}=await setup(t,'metro','same-legacy-stage');
 const old=earlier.journey('link'),events=[];earlier.listen((...e)=>events.push(e));assert.equal(old.pose.stage,'platform');assert.equal(old.model.visit.legacy.phase,'arrived');
 const reads=allPoseReads(),observed=await earlier.travel('link');assert.ok(observed?.ok);
 assert.equal(observed.pose.stage,'outside');assert.equal(observed.seq,old.seq+1);assert.equal(allPoseReads(),reads+1);
 assert.deepEqual(earlier.saved(),before.pose);assert.equal(earlier.fault(),null);assert.deepEqual(events,[]);assert.deepEqual(await actual(),before)
});

test('actual captured Metro2 delayed same-visit outside response cannot release an exit that another page already finished and walked',async t=>{
 const {earlier,before,actual,armRace,counts,allPoseReads,db}=await setup(t,'metro','legacy-active-race');
 const old=earlier.journey('link'),events=[],reads=allPoseReads(),total=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 earlier.listen((...e)=>events.push(e));armRace();assert.equal(await earlier.travel('link'),null);
 const after=await actual();assert.equal(after.pose.seq,before.pose.seq+2);assert.equal(after.link.pose,null);assert.equal(after.link.seq,before.link.seq+1);
 assert.deepEqual(earlier.saved(),before.pose);assert.deepEqual(earlier.journey('link'),old);assert.equal(earlier.scene(),'link');assert.ok(earlier.fault());
 assert.deepEqual(events,[]);assert.equal(allPoseReads(),reads+1);assert.equal(await earlier.travel('link',{id:'ack'}),null);assert.equal(counts().acks,1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,total)
});
