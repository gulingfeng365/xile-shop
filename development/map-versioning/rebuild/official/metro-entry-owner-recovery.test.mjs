// Isolated lost entry and stale competing-page metro replies around the
// original SQLite/CAS owner. No production credentials, data or endpoints.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';

const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,folder));
const pin=JSON.parse(read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true});
const district=await view.district('YD-XL-XLC-YX',pin),line=district.metro.lines.find(q=>q.id==='xlu-yd-xl-xlc-main-0001-l1');
const start=line.stations[0],initial=await view.locate(start.plotId,pin);
assert.deepEqual(initial.point,start.point);
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-metro.invalid',user='isolated-metro-rider';
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
const base='/world63-map/'+pin.revision+'/';

async function setup(t,mode,kind='metro',openBrowser=openRebuildSession){
 const route=kind==='passage'?district.passages[0]:line,gate=kind==='passage'?route.ends[0]:start;
 const door=await view.locate(gate.plotId,pin);
 const {db,d1,set}=database(t);set(user);
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:72000,worldMs:12000,paused:false,rate:1.5};
 const env={XILE_DB:d1};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district.district,[null,null,null,door.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:door.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:gate.point[0],y:gate.point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 async function call(action,body=null,headers={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
  for(const [k,v] of Object.entries(headers))h.set(k,v);
  return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async(action='pose')=>{const r=await call(action);assert.equal(r.status,200);return r.json()};
 let posts=0,poseReads=0,metroReads=0,movePosts=0,lastMove=null,failed=false;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,entry=action==='metro'&&body?.id==='enter';
  if(entry){posts++;failed=true;
    if(mode==='auth')return new Response(null,{status:403});
    if(mode==='uncommitted')return new Response(null,{status:503});
    if(mode==='competing'){
      const other=await call(action,body,Object.fromEntries(new Headers(options.headers)));
      assert.equal(other.status,200);assert.ok((await other.json()).ok);
    }
  }
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(action==='pose'&&body?.action==='move'){movePosts++;lastMove=await r.clone().json()}
  if(entry){
    const raw=await r.clone().json();assert.equal(r.status,200);
    if(mode==='competing'){assert.equal(raw.ok,false);assert.equal(raw.reason,'out-of-date');return r}
    if(mode==='rejected'){assert.equal(raw.ok,false);return r}
    assert.equal(raw.ok,true);
    if(mode!=='normal')return new Response(null,{status:503});
  }
  if(failed&&action==='pose'&&!body){
    poseReads++;
    if(mode==='first-read-503'&&poseReads===1||mode==='both-reads-503')return new Response(null,{status:503});
    if(mode==='read-auth')return new Response(null,{status:403});
    if(mode==='read-scope'){const raw=await r.json();return Response.json({...raw,scope:'f'.repeat(64)})}
    if(mode==='read-seq'){const raw=await r.json();return Response.json({...raw,journey:{...raw.journey,seq:raw.journey.seq+1}})}
    if(mode==='read-foot'){const raw=await r.json();return Response.json({...raw,pose:{...raw.pose,point:[raw.pose.point[0]+1,raw.pose.point[1]]}})}
    if(mode==='read-proof'){const raw=await r.json();const proof={...raw.journey.saved.proof,exitId:'unrelated-station-door'};return Response.json({...raw,journey:{...raw.journey,saved:{...raw.journey.saved,proof},pose:{...raw.journey.pose,proof}}})}
  }
  if(failed&&action==='metro'&&!body)metroReads++;
  return r;
 });
 const session=await openBrowser(binding),before=await actual();
 assert.equal(session.scene(),'street');assert.deepEqual(session.street(),gate.point);assert.equal(before.journey.pose,null);
 const fields={lineId:route.id,stationId:gate.id,...(kind==='passage'?{exitId:gate.id}:{})};
 return {session,before,fields,actual,clock,db,counts:()=>({posts,poseReads,metroReads}),moveInfo:()=>({movePosts,lastMove})};
}
for(const [kind,mode] of [['metro','normal'],['metro','lost'],['metro','first-read-503'],['passage','lost']])
 test('real original '+kind+' entry '+mode+' retains exact accepted visit and original verified ground without repeating POST',async t=>{
 const {session,before,fields,actual,counts,db}=await setup(t,mode,kind),events=[];
 session.listen((...e)=>events.push(e));assert.ok(await session.transition('metro',fields));
 const after=await actual();assert.equal(after.journey.seq,before.journey.seq+1);assert.deepEqual(after.pose,before.pose);
 assert.equal(session.scene(),'metro');assert.equal(session.metro().pose().lineId,fields.lineId);assert.equal(session.metro().sequence(),after.journey.seq);
 assert.deepEqual(session.saved(),before.pose);assert.equal(session.fault(),null);assert.equal(session.locked(),false);assert.deepEqual(events,[['scene']]);
 assert.deepEqual(counts(),{posts:1,poseReads:mode==='normal'?0:mode==='first-read-503'?2:1,metroReads:0});
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
for(const mode of ['uncommitted','auth','read-auth','read-scope','read-seq','read-foot','read-proof','both-reads-503','competing'])
 test('real original metro entry '+mode+' does not walk or adopt an unrelated/unknown visit',async t=>{
 const {session,before,fields,actual,counts}=await setup(t,mode),events=[];
 session.listen((...e)=>events.push(e));assert.equal(await session.transition('metro',fields),false);
 assert.deepEqual(session.saved(),before.pose);assert.equal(session.scene(),'street');assert.equal(session.metro().pose(),null);
 assert.ok(session.fault());assert.equal(session.locked(),true);assert.deepEqual(events,[]);
 assert.equal(await session.transition('metro',fields),false);
 assert.deepEqual(counts(),{posts:1,poseReads:['auth','competing'].includes(mode)?0:mode==='uncommitted'||mode==='both-reads-503'?2:1,metroReads:0});
 const after=await actual();assert.equal(!!after.journey.pose,!['auth','uncommitted'].includes(mode));
});
test('actual invalid metro entrance explicit rejection leaves the unchanged original street open',async t=>{
 const {session,before,fields,actual,counts}=await setup(t,'rejected'),events=[];
 session.listen((...e)=>events.push(e));assert.equal(await session.transition('metro',{...fields,stationId:line.stations[1].id}),false);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);assert.equal(session.scene(),'street');
 assert.equal(session.fault(),null);assert.equal(session.locked(),false);assert.deepEqual(events,[]);assert.deepEqual(counts(),{posts:1,poseReads:0,metroReads:0});
});


test('old host with new module can still use its previous normal entry method',async t=>{
 const {session,before,fields,actual,counts}=await setup(t,'normal');
 assert.ok(await session.metro().enter(fields));assert.equal(session.scene(),'metro');
 assert.deepEqual((await actual()).pose,before.pose);assert.deepEqual(counts(),{posts:1,poseReads:0,metroReads:0});
});
const oldHelper=process.env.XILE_OLD_METRO_HELPER;
test('new host with actual old metro helper stays readable, refuses unsafe entry before POST', {skip:!oldHelper},async t=>{
 const folder=new URL('../../../../site/',import.meta.url);
 const absolute=(source,old)=>source.replace(/from '(\.\/[^']+)'/g,(_,id)=>'from '+JSON.stringify(old&&id.startsWith('./city2d-rebuild-metro-session.js')?old:new URL(id,folder).href));
 const data=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
 const older=data(absolute(readFileSync(oldHelper,'utf8')));
 const {openRebuildSession:openBrowser}=await import(data(absolute(readFileSync(new URL('city2d-rebuild-session.js',folder),'utf8'),older)));
 const {session,before,fields,actual,counts}=await setup(t,'normal','metro',openBrowser);
 assert.equal(await session.transition('metro',fields),false);assert.equal(session.scene(),'street');
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);
 assert.ok(session.fault().includes('刷新'));assert.equal(session.locked(),true);assert.deepEqual(counts(),{posts:0,poseReads:0,metroReads:0});
});


for(const kind of ['metro','passage'])test('actual second page '+kind+' entry cannot interrupt ordinary street planning on a previously empty mirror',async t=>{
 const {session,before,fields,actual,counts}=await setup(t,'normal',kind),events=[];
 const other=await openRebuildSession(binding);assert.ok(await other.transition('metro',fields));
 const current=await actual();assert.ok(current.journey.pose);assert.equal(current.journey.seq,before.journey.seq+1);assert.deepEqual(current.pose,before.pose);
 session.listen((...e)=>events.push(e));assert.equal(session.scene(),'street');
 // Ordinary route planning performs an independent journey GET for its
 // timetable. It is not an entry operation by this browser.
 if(kind==='metro')await session.directions(line.stations[1].plotId);
 else await session.metro().sync();
 assert.equal(session.scene(),'street');assert.deepEqual(session.saved(),before.pose);assert.equal(session.metro().pose(),null);
 assert.ok(session.fault());assert.ok(session.locked());assert.deepEqual(events,[]);assert.deepEqual(counts(),{posts:1,poseReads:0,metroReads:1});
 assert.equal(await session.transition('metro',fields),false);
});

test('actual other-page roundtrip settlement while old street mirror is empty cannot authorize walking from an old ground CAS',async t=>{
 const {session,before,fields,actual,clock,counts}=await setup(t,'normal','passage');
 const other=await openRebuildSession(binding);assert.ok(await other.transition('metro',fields));
 const visit=await actual('metro'),endMs=visit.saved.proof.readyMs;clock.worldMs+=Math.ceil((endMs-clock.motionMs)*1.5);clock.motionMs=endMs;
 assert.ok(await other.metro().sync());assert.equal(other.metro().pose().stage,'outside');assert.ok(await other.transition('landing'));
 const landed=await actual();assert.equal(landed.pose.seq,before.pose.seq+1);assert.notDeepEqual(landed.pose.point,before.pose.point);assert.equal(landed.journey.pose,null);
 assert.equal(await session.metro().sync(),false);assert.equal(session.scene(),'street');assert.deepEqual(session.saved(),before.pose);
 assert.ok(session.fault());assert.ok(session.locked());assert.equal(session.metro().pose(),null);
});


test('actual signed timetable on the original unchanged street permits an ordinary route plan and read without entering',async t=>{
 const {session,before,actual,counts}=await setup(t,'normal'),events=[];session.listen((...e)=>events.push(e));
 assert.ok(await session.metro().sync());const route=await session.directions(line.stations[1].plotId);assert.ok(route&&route.to);assert.equal(session.scene(),'street');
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);assert.equal(session.fault(),null);assert.equal(session.locked(),false);assert.deepEqual(events,[]);assert.equal(counts().posts,0);
});
test('actual signed changed-area line roster cannot bypass the original empty mirror with a fresh independent active journey',async t=>{
 const {session,before,fields,actual,counts}=await setup(t,'normal');const other=await openRebuildSession(binding);assert.ok(await other.transition('metro',fields));
 const neighbour=await view.district('YD-XL-XLC-NW',pin),remote=neighbour.metro.lines[0].stations[0];
 assert.ok(await session.world.ensure(...remote.point));assert.ok(session.world.districtIds().includes(neighbour.district));
 assert.equal(await session.directions(remote.plotId),null);assert.equal(session.scene(),'street');assert.equal(session.metro().pose(),null);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);assert.ok(session.fault());assert.ok(session.locked());assert.deepEqual(counts(),{posts:1,poseReads:0,metroReads:1});
});
const previousGroundGuard=process.env.XILE_PREVIOUS_EMPTY_METRO_HELPER;
test('new host with the real previous empty-mirror helper keeps ordinary street readable and avoids a stale planner GET', {skip:!previousGroundGuard},async t=>{
 const folder=new URL('../../../../site/',import.meta.url);
 const absolute=(source,old)=>source.replace(/from '(\.\/[^']+)'/g,(_,id)=>'from '+JSON.stringify(old&&id.startsWith('./city2d-rebuild-metro-session.js')?old:new URL(id,folder).href));
 const data=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
 const cached=data(absolute(readFileSync(previousGroundGuard,'utf8')));
 const {openRebuildSession:openBrowser}=await import(data(absolute(readFileSync(new URL('city2d-rebuild-session.js',folder),'utf8'),cached)));
 const {session,before,fields,actual,counts}=await setup(t,'normal','metro',openBrowser);const other=await openRebuildSession(binding);
 assert.ok(await other.transition('metro',fields));assert.equal(await session.metro().sync(),false);assert.equal(await session.metro().enter(fields),false);
 await session.directions(line.stations[1].plotId);assert.equal(session.scene(),'street');assert.equal(session.metro().pose(),null);assert.equal(session.fault(),null);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);assert.deepEqual(counts(),{posts:1,poseReads:0,metroReads:0});
 assert.equal(await session.transition('metro',fields),false);assert.ok(session.fault().includes('刷新'));assert.equal(counts().posts,1);
});


for(const kind of ['metro','passage'])test('actual direct walking owner transit-active rejection must not repeatedly rewind and re-enable the old street',async t=>{
 const {session,before,fields,actual,clock,moveInfo}=await setup(t,'normal',kind),events=[];
 const other=await openRebuildSession(binding);assert.ok(await other.transition('metro',fields));
 const ground=session.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>before.pose.point.map((n,i)=>n+d[i])).find(p=>ground.clear(before.pose.point,p));assert.ok(next);
 clock.worldMs+=1500;clock.motionMs+=1000;session.listen((...e)=>events.push(e));session.mark(next);assert.equal(await session.flush(),false);
 const {movePosts,lastMove}=moveInfo();assert.equal(movePosts,1);assert.equal(lastMove.reason,'transit-active');
 assert.equal(lastMove.pose.seq,before.pose.seq);assert.deepEqual(lastMove.pose.point,before.pose.point);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual(session.street(),before.pose.point);
 assert.ok(session.fault());assert.ok(session.locked());assert.deepEqual(events,[]);
 session.mark(before.pose.point);assert.equal(await session.flush(),false);assert.equal(moveInfo().movePosts,1);
 const actualOwner=await actual();assert.deepEqual(actualOwner.pose,before.pose);assert.ok(actualOwner.journey.pose);
});
