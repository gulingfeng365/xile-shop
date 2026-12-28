// Exact R849 prestatic 9 PR + #1421 ordinary visual lake return; actual public map and resumeStreetView, synthetic role/seat/marker inputs.
// This does not operate a live account, approve movement, persist an official position or settle water exposure.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const f=JSON.parse(readFileSync(process.argv[2],'utf8')),resumeSource=f.resume,sha=s=>createHash('sha256').update(s).digest('hex');
const expectedSlices={"before":"4c1e1bc6074c3005c00468db269ba21cc2433a4c5a15e309cb2368c87dba78fe","after":"6367ba7d7f852bc6f4e0943de5536eda9824344bb27f46a7bb9c87727c3dfa71","resume":"44d16320c917ebf88f529410e89d2055f1828ba56307a5396c984219d12aa0f6","geometry":"632d3ab7a0e5f374b38fc972d2255de7a0b41b5eb1c7a02da39e84aa3eed7dff","inside":"926e63ae97bc203959ed1fb494fed0f9793cce48f82abf00e7bf094e305884d8","panel":"c0df2cf77b6a11c688f299aab7c37043f14cc52ad601249fe06f2c06d89c3289","world":"d5f706cf86157eef9ddccc8b4283d1f38e880b58b15583f247f2c484008663f4"};
for(const [p,s] of Object.entries({before:JSON.stringify(f.before),after:JSON.stringify(f.after),resume:f.resume,geometry:f.geom,inside:f.inside,panel:f.panel,world:JSON.stringify(f.world)}))assert.equal(sha(s),expectedSlices[p],p+' public slice pin');
assert.equal(sha(f.before.memory),f.proof.assets['/city2d-visual-return.js'].before);
assert.equal(sha(f.after.memory),f.proof.assets['/city2d-visual-return.js'].after);
const deep=[7844340,8347863],shallow=[7844520,8347863],dry=[7844570,8347863],scope='a'.repeat(64),foreign='b'.repeat(64),pfx='xile.world63.visual-return.v1:';
const build=(version,initial={})=>{const p=f[version];
 const source=p.memory.replace(/^import[^\n]+\n/,'').replace(/^export /gm,'');
 const geometry=(f.inside+'\n'+f.geom).replace(/^export /gm,'');
 return `const mode=${JSON.stringify(version)},tile=${JSON.stringify(f.world.tile)},coreX=0,coreY=0,national=true;
 const world={w:${f.world.w},h:${f.world.h},top:0,at(a,b){return a>=tile.x&&a<tile.x+840&&b>=tile.y&&b<tile.y+720?tile:null}};
 let x=${dry[0]},y=${dry[1]},scope='${scope}',online=true,rejected=false,modal=false,privatePilotOptIn=false;
 let data={readOnly:true,preview:false,visualReturnScope:scope,life:{generation:2},me:{cid:'fixture-own',generation:2,sceneCondition:{health:{value:1,max:100},shield:{value:0,max:30},swimTrained:false,waterRescue:'assisted-return'}}};
 let coastService=false,world63OwnerPlay=true,world63ScopedPlay=true,car=false,cycleRide=false,cab=false,passage=false,bridgeRide=false,trainRide=false,silverRide=false,coastRide=false,streetTramRide=false,roadTrip=false,bridgeApproach=false,autoTrip=null,busWait=null,waypoint=null,ruralTerrain=null,ruralInterior=null,room=null,path=[],nav='',floor=1,lastPaint='',visualChanged=true,mapEntryPainted=false,visualScope=null,lastSafeStreet={x,y};
 const society={tradeSnapshot:()=>data,visualReturnScope:()=>scope,sessionRejected:()=>rejected,live:()=>online,roadClockPaused:()=>false};
 const $=id=>document.getElementById(id),paused=()=>false,inDetention=()=>false,indoor=()=>false,inCustody=()=>false,motionModalActive=()=>modal,ruralPointReady=()=>ready;
 const clearInput=()=>{},stop=()=>{path=[];nav=''},destinations=()=>{},refresh=()=>{},tell=v=>{};
 const metro2Link=()=>false,metro2Name=()=>null;
 ${geometry}
 const walkable=(a,b)=>!blocker('street',a,b,world,true);
 ${source}
 ${p.stable}
 ${p.lake}
 ${p.pose}
 ${p.remember}
 ${p.apply}
 ${p.visual}
 const coordStreet=(a,b)=>Number.isFinite(a)&&Number.isFinite(b);
 ${p.rail}
 let ruralResumeWaiting=false,ruralViewKey='',ruralRestoreCandidate=null,ready=true,seat=false,legacyArrival=null,markerClears=0;
 const sessionStorage=localStorage,transportLines=[],readBoardedRide=()=>seat?{scope}:null,railVisualArrival=()=>legacyArrival;
 const clearPendingRailArrival=()=>{markerClears++;legacyArrival=null};
 const routeStop=()=>null,width=840,height=720,originY=()=>0;
 const ruralRegionReady=()=>ready,occupiedLanding=()=>false,roadBodies=[],residentialUnits=()=>[];
 ${resumeSource}
 const configure=cfg=>{if(cfg.scope){scope=cfg.scope;data.visualReturnScope=scope}if(cfg.mismatch) data.visualReturnScope='c'.repeat(64);if(cfg.generation!==undefined)data.life.generation=cfg.generation;if(cfg.ride)data.me.railJourney={id:'synthetic-rail'};if(cfg.terminal)data.me.deceased=true;if(cfg.modal)modal=true;if(cfg.privatePilot)privatePilotOptIn=true;if(cfg.offline)online=false;if(cfg.rejected)rejected=true;if(cfg.noRescue)data.me.sceneCondition={health:{value:83,max:100},swimTrained:true};if(cfg.blocked)tile.boxes.push([408,331,24,24]);if(cfg.changedTile)tile.key=122;if(cfg.seat)seat=true;if(cfg.pendingMap){ready=false;ruralTerrain={setScope:()=>{}}}if(cfg.arrival)legacyArrival=cfg.arrival;if(cfg.autoTrip)autoTrip={state:'approach'};if(cfg.busWait)busWait={route:'synthetic-wait'};if(cfg.roadTrip)roadTrip={state:'driving'};if(cfg.streetTramRide)streetTramRide={state:'riding'};if(cfg.formalDrive)data.me.serverDrive={id:'synthetic-drive'};if(cfg.formalBus)data.me.ride={route:'synthetic-bus'};if(cfg.formalCoast)data.me.coastRide={id:'synthetic-coast'};if(cfg.formalParking)data.me.caravan={vehicleParking:{status:'driving'}};if(cfg.incident)data.me.incident={kind:'synthetic-event'};};
 configure(${JSON.stringify(initial)});
 const restore=()=>{const ok=resumeStreetView();if(ok){mapEntryPainted=true;if(walkable(x,y))lastSafeStreet={x,y}}showLakeStatus(manualLakeFooting());return snapshot()};
 const snapshot=()=>({point:[x,y],saved:visualReturn.pose(),hidden:$('world63Lake').hidden,status:$('world63LakeStatus').textContent,assist:!!shoreAssist,ordinaryWalk:walkable(x,y),data:JSON.stringify(data),waiting:ruralResumeWaiting,markerClears,painted:mapEntryPainted,locked:visualReturn.locked()});
 const move=(p)=>{x=p[0];y=p[1];showLakeStatus(manualLakeFooting());rememberStreetView(true);return snapshot()};
 const inspect=(p)=>({foot:lakeFooting(world.at(...p),...p)?.kind??null,normal:blocker('street',...p,world,true)??null,manual:blocker('street',...p,world,true,true)??null});
 globalThis.scenario={restore,snapshot,move,inspect,configure,click:()=>{$('world63LakeAssist').click();showLakeStatus(manualLakeFooting());return snapshot()},getSaved:()=>JSON.parse(localStorage.getItem('${pfx}'+scope)),railSaved:(p,at)=>laterRailVisualPose(p,{placedAt:at},data,scope),readyMap:()=>{ready=true;return restore()},coldRole:next=>{scope=next;data.visualReturnScope=next;x=7844570;y=8347863;mapEntryPainted=false;return restore()},memoryTest:()=>visualReturnMemory({storage:()=>localStorage,walkable})};
 restore();`;};
const makeStorage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const native=(phase,storage,options={})=>{const els=new Map();for(const id of ['world63Lake','world63LakeStatus','world63LakeAssist']){let cb;els.set(id,{hidden:true,textContent:'',disabled:false,addEventListener:(e,f)=>cb=f,click:()=>cb?.()})}const doc={hidden:false,getElementById:id=>els.get(id)};
 return new Function('document','localStorage','globalThis',build(phase,options)+';return globalThis.scenario;')(doc,storage,{})};
const baseline=makeStorage(),old=native('before',baseline);assert.deepEqual(old.inspect(deep),{foot:'deep',normal:'water',manual:null});assert.deepEqual(old.inspect(shallow),{foot:'shore',normal:'water',manual:null});assert.deepEqual(old.inspect(dry),{foot:null,normal:null,manual:null});old.move(deep);assert.equal(old.getSaved().scene,'street');assert.deepEqual(native('before',baseline).snapshot().point,dry);
const store=makeStorage(),fresh=native('after',store),original=fresh.snapshot().data;fresh.move(deep);assert.deepEqual(fresh.getSaved().x,deep[0]);assert.equal(fresh.getSaved().scene,'lake');assert.equal(fresh.getSaved().lakeKey,121);assert.equal(fresh.click().assist,true);
const restored=native('after',store);assert.deepEqual(restored.snapshot().point,deep);assert.equal(restored.snapshot().assist,false);assert.match(restored.snapshot().status,/请使用辅助回岸/);assert.equal(restored.snapshot().ordinaryWalk,false);assert.equal(restored.snapshot().data,original);
const saved=store.getItem(pfx+scope);const recovered=native('after',store),sp=JSON.parse(saved);assert.equal(recovered.railSaved(sp,sp.at-1),true);assert.equal(recovered.railSaved(sp,sp.at),false);
assert.equal(restored.memoryTest().observe(scope),null); // no opt-in callback, old clients remain dry-only
for(const opts of [{scope:foreign},{mismatch:true},{generation:3},{ride:true},{terminal:true},{modal:true},{privatePilot:true},{offline:true},{rejected:true},{blocked:true},{changedTile:true}]){
 store.setItem(pfx+scope,saved);const r=native('after',store,opts);assert.deepEqual(r.snapshot().point,dry,JSON.stringify(opts));assert.equal(r.snapshot().hidden,true,JSON.stringify(opts));
}
store.setItem(pfx+scope,saved);const nr=native('after',store,{noRescue:true});assert.deepEqual(nr.snapshot().point,deep);assert.match(nr.snapshot().status,/已具备游泳能力/);assert.doesNotMatch(nr.snapshot().status,/体力不支/);
for(const water of [shallow,deep]){const q=native('after',store);q.move(water);assert.deepEqual(native('after',store).snapshot().point,water);}
const q=native('after',store);q.move(dry);assert.equal(q.getSaved().scene,'street');assert.equal(native('after',store).snapshot().hidden,true);
store.setItem(pfx+scope,saved);const withSeat=native('after',store,{seat:true});assert.deepEqual(withSeat.snapshot().point,dry);assert.equal(withSeat.snapshot().markerClears,0);
store.setItem(pfx+scope,saved);const pendingMap=native('after',store,{pendingMap:true});assert.deepEqual(pendingMap.snapshot().point,dry);assert.equal(pendingMap.snapshot().waiting,true);assert.equal(pendingMap.snapshot().painted,false);assert.deepEqual(pendingMap.readyMap().point,deep);assert.equal(pendingMap.snapshot().waiting,false);
store.setItem(pfx+scope,saved);const switched=native('after',store);const switchedSnapshot=switched.coldRole(foreign);assert.deepEqual(switchedSnapshot.point,dry);assert.equal(switchedSnapshot.locked,true);assert.equal(switchedSnapshot.painted,false);
store.setItem(pfx+scope,saved);const later=native('after',store,{arrival:{placedAt:sp.at-1}});assert.deepEqual(later.snapshot().point,deep);assert.equal(later.snapshot().markerClears,1);
const additionalConflictCases=[{autoTrip:true},{busWait:true},{roadTrip:true},{streetTramRide:true},{formalDrive:true},{formalBus:true},{formalCoast:true},{formalParking:true},{incident:true}];
for(const cfg of additionalConflictCases){
 const ownStore=makeStorage();
 const before=native('after',ownStore);before.move(deep);const prior=ownStore.getItem(pfx+scope);
 const live=native('after',ownStore);live.configure(cfg);live.move(shallow);assert.equal(ownStore.getItem(pfx+scope),prior,JSON.stringify(cfg));
 const cold=native('after',ownStore,cfg);assert.deepEqual(cold.snapshot().point,dry,JSON.stringify(cfg));
}
console.log(JSON.stringify({additionalConflictCases:additionalConflictCases.length,actualResumeStreetView:true,firstAuthenticatedScope:true,boardedReaderPrecedence:true,pendingGeometryLoadThenResume:true,roleSwitchLocked:true,railMarkerSupersededOnce:true,native:true,oldDryRollback:true,actualDeepShallow:true,blockedAndAuthorityCases:11,currentRescueOnly:true,noReplayedAssist:true,ordinaryWalkStillBlocked:true,laterConfirmedRailMarkerSafe:true,productionWrites:0}));
if(process.env.CHROMIUM_PATH){
 const req=createRequire(import.meta.url),{chromium}=req('playwright');
 const server=createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),phase=u.searchParams.get('v')==='before'?'before':'after';let opts={};try{opts=JSON.parse(u.searchParams.get('opts')||'{}')}catch{}res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'+f.panel+'<script>'+build(phase,opts).replace(/<\/script/gi,'<\\/script')+'</script></html>')});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{const page=await browser.newPage({viewport:{width:390,height:844}}),base='http://127.0.0.1:'+server.address().port;
  const open=async(v,opts={})=>{await page.goto(base+'/?v='+v+'&opts='+encodeURIComponent(JSON.stringify(opts)));await page.waitForFunction(()=>!!globalThis.scenario)};
  await open('before');await page.evaluate(p=>scenario.move(p),deep);assert.equal(await page.locator('#world63Lake').isVisible(),true);await page.reload();await page.waitForFunction(()=>!!globalThis.scenario);assert.deepEqual(await page.evaluate(()=>scenario.snapshot().point),dry);assert.equal(await page.locator('#world63Lake').isVisible(),false);
  await open('after');await page.evaluate(p=>scenario.move(p),deep);await page.locator('#world63LakeAssist').click();assert.equal(await page.evaluate(()=>scenario.snapshot().assist),true);await page.reload();await page.waitForFunction(()=>!!globalThis.scenario);assert.deepEqual(await page.evaluate(()=>scenario.snapshot().point),deep);assert.equal(await page.locator('#world63Lake').isVisible(),true);assert.match(await page.locator('#world63LakeStatus').textContent(),/请使用辅助回岸/);assert.equal(await page.evaluate(()=>scenario.snapshot().assist),false);assert.equal(await page.evaluate(()=>scenario.snapshot().ordinaryWalk),false);
  await open('after',{ride:true});assert.deepEqual(await page.evaluate(()=>scenario.snapshot().point),dry);assert.equal(await page.locator('#world63Lake').isVisible(),false);
  await open('after',{noRescue:true});assert.deepEqual(await page.evaluate(()=>scenario.snapshot().point),deep);assert.match(await page.locator('#world63LakeStatus').textContent(),/已具备游泳能力/);
  await page.evaluate(p=>scenario.move(p),shallow);await page.reload();await page.waitForFunction(()=>!!globalThis.scenario);assert.deepEqual(await page.evaluate(()=>scenario.snapshot().point),shallow);
  await page.evaluate(p=>scenario.move(p),dry);await page.reload();await page.waitForFunction(()=>!!globalThis.scenario);assert.deepEqual(await page.evaluate(()=>scenario.snapshot().point),dry);assert.equal(await page.locator('#world63Lake').isVisible(),false);
  console.log(JSON.stringify({browser:browser.version(),viewport:390+'x'+844,actualReloads:4,oldDryReset:true,deepShallowRestored:true,ownRescueVisible:true,changedServerHealingRead:true,formalRideConflictDenied:true,assistNotReplayed:true,productionWrites:0}));
 }finally{await browser.close();server.close()}
}
