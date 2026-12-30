import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {contains,overlaps} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetReentryStatus} from '../site/city2d-visual-return.js';
const raw=JSON.parse(readFileSync(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const original=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,original);
const lots=blocks.flatMap(b=>b.lots),from=lots.find(q=>q.id==='road-964043736'),to=lots.find(q=>q.id==='plot-ginkgo-1761');
const route=ground.walk(from.point,to.point,{limit:6000});assert.ok(route.points.length>2);
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const societySource=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const policy=await import('../site/city2d-rebuild-scope-read.js').catch(()=>({}));
const frame=source.slice(source.indexOf('function frame(t){'),source.indexOf(' if(rebuilt){\n  if(society?.visualReturnScope()',source.indexOf('function frame(t){')));
const hold=source.slice(source.includes('let reviewedMoveRecovery=')?source.indexOf('let reviewedMoveRecovery='):source.indexOf('function holdRebuildFrame('),source.indexOf('if(rebuilt)rebuilt.bind(',source.indexOf('function holdRebuildFrame(')));
const presence=source.slice(source.indexOf('function reviewedVehiclePresenceAllowed('),source.indexOf('function reviewedNativeDriveBoot('));
const gateStart=source.indexOf('function reviewedMapIdentityReady('),gate=gateStart<0?'':source.slice(gateStart,source.indexOf('function frame(t){',gateStart));
const originalScope='a'.repeat(64),other='b'.repeat(64);
function element(){
 const attrs=new Map();
 return {dataset:{},textContent:'',hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k)??null,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),attrs};
}
function harness(){
 let [x,y]=from.point,path=route.points.slice(1).map(p=>[...p]),nav=to.name,current=originalScope,scopeRead='confirmed',rejected=false;
 let reviewedFrontageHold=null;
 let last=0,frames=0,inputClears=0,elapsed=0,updates=0,reviewedScopeWait=null,reviewedScopeDenied=false,reviewedScopeEpoch=null,lastAutoNavAdvance=null,scopeReadEpoch=0,throttle=11,yawRate=2;
 const rebuilt={session:{scope:originalScope,fault:()=>null}},mapEntryPainted=true,visualReturn=null,mapEntryStarted=0;
 const body=element(),parent=element(),loading=element(),note=element(),canvas={dataset:{},parentElement:parent};
 loading.setAttribute('hidden','');
 const document={body},$=id=>id==='world63Loading'?loading:note;
 const society={visualReturnScope:()=>current,mapScopeReadState:()=>scopeRead,mapScopeReadEpoch:()=>scopeReadEpoch,sessionRejected:()=>rejected,sceneClockReady:()=>true,visualReturnPending:()=>false};
 const reviewedScopeStatus=policy.reviewedScopeStatus;
 const resumeStreetView=()=>current===rebuilt.session.scope;
 let ruralResumeWaiting=false,reviewedDriveResumeWaiting=false,world63Phone=null,officialHomeBuild=null,officialHomeRead=null,libraryReaderPage=null;
 const benchPosture={stand(){}},preparePrivateMotion=()=>{},prepareFormalEncounter=()=>{},motionModalActive=()=>false,retireMapPickOutsideStreet=()=>{};
 const clearInput=()=>inputClears++,queueMainFrame=()=>frames++,tell=()=>{};
 const advance=(t)=>{
  elapsed=t-last;updates++;
  if(elapsed<=0||!path.length)return;
  const p=path[0],d=Math.hypot(p[0]-x,p[1]-y),m=Math.min(2,d);
  const q=[x+(p[0]-x)*m/d,y+(p[1]-y)*m/d];
  assert.ok(ground.clear([x,y],q));[x,y]=q;last=t;
 };
 return eval(hold+'\n'+gate+'\n'+presence+'\n'+frame+'\nadvance(t);\n}\n({step(t){frame(t);return {point:[x,y],path:path.map(p=>[...p]),nav,frames,inputClears,elapsed,updates,loading:body.hasAttribute("data-world63-map-loading"),note:note.textContent,read:note.dataset.waiting,throttle,yawRate}},presence(){return reviewedVehiclePresenceAllowed()},scope(p,state,auth=false){current=p;if(state!==scopeRead&&(state==="transient"||state==="rejected"))scopeReadEpoch++;scopeRead=state;rejected=auth}})');
}
test('actual valid signed street route is not erased or moved while a transient overview is unavailable, then resumes on the same role only',()=>{
 const h=harness(),before=h.step(0);assert.equal(before.path.length,route.points.length-1);
 h.scope(null,'transient');const missing=h.step(500),waiting=h.step(700);
 assert.deepEqual(missing.path,before.path);assert.equal(missing.nav,before.nav);assert.deepEqual(missing.point,before.point);
 assert.equal(missing.loading,true);assert.equal(h.presence(),false);assert.equal(missing.updates,before.updates);assert.deepEqual(waiting.point,before.point);assert.equal(waiting.updates,before.updates);
 h.scope(originalScope,'confirmed');const verified=h.step(1200);
 assert.equal(verified.loading,false);assert.equal(h.presence(),true);assert.equal(verified.elapsed,0);assert.deepEqual(verified.point,before.point);assert.deepEqual(verified.path,before.path);
 const continued=h.step(1216);assert.notDeepEqual(continued.point,before.point);assert.deepEqual(continued.path,before.path);
});
test('explicit authorization rejection, a different role, or authoritative missing role invalidates old route',()=>{
 for(const [scope,state,auth] of [[null,'rejected',true],[null,'rejected',false],[other,'confirmed',false],[null,'unavailable',false]]){
  const h=harness(),before=h.step(0);
  h.scope(scope,state,auth);const denied=h.step(500);assert.equal(denied.path.length,0);assert.equal(denied.nav,'');
  assert.deepEqual(denied.point,before.point);assert.equal(denied.updates,before.updates);assert.ok(denied.loading);assert.equal(h.presence(),false);
  h.scope(originalScope,'confirmed');const old=h.step(600);
  assert.ok(old.loading);assert.equal(old.updates,before.updates);assert.deepEqual(old.point,before.point);
 }
});
test('overview result distinguishes known authorization refusal from temporary transport or malformed response',()=>{
 const classify=policy.overviewScopeReadState;assert.equal(typeof classify,'function');
 for(const status of [undefined,408,429,502,503,504])assert.equal(classify(status,false,null,false),'transient');
 for(const status of [401,403])assert.equal(classify(status,false,null,false),'rejected');
 assert.equal(classify(200,false,null,false),'transient');
 assert.equal(classify(200,true,originalScope,true),'confirmed');
 assert.equal(classify(200,true,null,false),'unavailable');
 assert.match(societySource,/mapScopeReadState=observeMapScopeRead\(overviewStatus,true,result\.visualReturnScope,!!result\.me\)/);
 assert.match(societySource,/mapScopeReadState=observeMapScopeRead\(overviewStatus,overviewScopeOutcome==='unavailable',null,false\)/);
});

test('transient 503 followed by the same original scope restores, but a genuine role/auth change cannot disappear between paints',()=>{
 const observe=policy.createOverviewScopeGuard();
 assert.equal(observe(200,true,originalScope,true),'confirmed');
 assert.equal(observe(503,false,null,false),'transient');
 assert.equal(observe(200,true,originalScope,true),'confirmed');
 assert.equal(observe(200,true,other,true),'rejected');
 assert.equal(observe(200,true,originalScope,true),'rejected');
 const denied=policy.createOverviewScopeGuard();
 assert.equal(denied(200,true,originalScope,true),'confirmed');
 assert.equal(denied(403,false,null,false),'rejected');
 assert.equal(denied(503,false,null,false),'rejected');
 assert.equal(denied(200,true,originalScope,true),'rejected');
 const missing=policy.createOverviewScopeGuard();
 assert.equal(missing(200,true,null,false),'unavailable');
 assert.equal(missing(200,true,originalScope,true),'confirmed');
 assert.equal(missing(200,true,null,false),'rejected');
});

test('same verified role after an outage occurring wholly between frames does not replay elapsed movement',()=>{
 const h=harness(),before=h.step(0);
 h.scope(null,'transient');h.scope(originalScope,'confirmed');
 const ready=h.step(30000);assert.equal(ready.elapsed,0);assert.deepEqual(ready.path,before.path);assert.deepEqual(ready.point,before.point);
 const next=h.step(30016);assert.notDeepEqual(next.point,before.point);
 assert.match(source,/function reviewedVehiclePresenceAllowed\(\)\{\s*if\(!rebuilt\)return true;\s*if\(!reviewedMapIdentityReady\(\)\)return false/);
 assert.match(source,/visualReturnPending\(\)===false&&!visualReturn\?\.locked\(\)&&reviewedMapIdentityReady\(\)/);
});
