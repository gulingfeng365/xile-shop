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
 let posts=0,poseReads=0,metroReads=0,failed=false;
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
 return {session,before,fields,actual,clock,db,counts:()=>({posts,poseReads,metroReads})};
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
