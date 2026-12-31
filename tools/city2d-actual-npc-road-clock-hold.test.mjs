import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
process.env.CITY_NATIONAL='1';
const {sampleNpcStreetMobility}=await import('../site/city2d-npc-street-mobility.js');
const {nativeProjection}=await import('../site/city2d-rebuild-native.js');
const {expand}=await import('../site/city2d-roam.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {streetX,streetY}=await import('../site/city2d-rebuild-block.js');
const {parkingBays}=await import('../site/city2d-streets.js');
const {streetGround}=await import('../site/city2d-rebuild-ground.js');
const {openDistrict}=await import('../site/city2d-rebuild-district.js');
const {combineRebuildDistricts}=await import('../site/city2d-rebuild-world.js');
const {createTrafficClock}=await import('../site/city2d-traffic-clock.js');
const {createWorldSceneClock}=await import('../site/city2d-world-calendar.js');
const {groundPitch}=await import('../site/city2d-projection.js');
const {skylineReach}=await import('../site/city2d-towers.js');
const orbit=await readFile(new URL('../site/city2d-orbit.js',import.meta.url),'utf8');
const camera=Function('groundPitch','skylineReach',orbit.slice(orbit.indexOf('export function rotate'),orbit.indexOf('export function hitFace')).replace(/export function/g,'function')+';return camera;')(groundPitch,skylineReach);
const {roadVehicleFootprint}=await import('../site/city2d-traffic.js');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes)assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const signed=bytes?streetGround(combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),native):null;
const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const fn=name=>{const at=host.indexOf('function '+name+'(');assert.ok(at>=0);const end=host.indexOf('\n}',at);return host.slice(at,end+2)};
const carry=Function(['sameCrossingScene','visibleNpcRoadBody','npcCarVisualCarry'].map(fn).join('\n')+';return npcCarVisualCarry;')();
const hold=Function(['sameCrossingScene','visibleNpcRoadBody','npcCarClockHold'].map(fn).join('\n')+';return npcCarClockHold;')();
const w=1280,h=720,zoom=.68,scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960));
const cases=[
 [9399,11573,241073416,7895927.5,8333086],[9399,11577,241156732,7895943.5,8335966]
];
function fixture([i,j,key,px,py]){
 const tile=native.at(streetX(i),streetY(j));
 assert.equal(tile.key,key);assert.ok(parkingBays(tile).some(p=>tile.x+p.x===px&&tile.y+p.y===py&&p.dir===1));
 if(signed){const q=signed.lookup(i,j);assert.equal(q.changed,false);assert.deepEqual(parkingBays(q.tile),parkingBays(tile))}
 const x=tile.x+670,y=tile.y+526,cam=camera(0,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true),scope='fixture-current-role',world={},at=(u,v)=>tile;
 const body=car=>({...roadVehicleFootprint({x:car.x,y:car.y,style:car.shape,angle:car.heading}),route:car.route});
 const scene=(clock,at,car)=>({world,scope,room:'street',clock,at,...(car?{bodies:[{body:body(car),tile}]}:{})});
 const sample=(ms,scope,carVisualCarry,carClock,carVisualHold)=>sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,continuityScope:scope,carVisualCarry,carClock,carVisualHold});
 const proof=(prior,current,paused=false,options={})=>carry(prior,current,options.cam??cam,x,y,w,h,options.at??at,options.stolen??new Set(),options.hijacked??null,paused);
 const pause=(prior,current,options={})=>hold(prior,current,options.cam??cam,x,y,w,h,options.at??at,options.stolen??new Set(),options.hijacked??null);
 return {tile,key,px,py,world,scope,body,scene,sample,proof,pause,cam,x,y};
}

const worldBase=1802479753842;
const anchor=(phase,paused=false,revision=1)=>({worldMs:worldBase+phase*50,motionMs:phase,rate:paused?0:50,paused,revision,protocol:'world63-dual-phase-v1'});
function clocks(){
 const road=createTrafficClock(),scene=createWorldSceneClock();
 const observe=(phase,wall,paused=false,revision=1)=>{const a=anchor(phase,paused,revision);assert.equal(road.observe(a,wall,wall),true);assert.equal(scene.observe(a,null,wall),true)};
 const art=wall=>scene.worldMs(wall)/50;
 observe(0,0);
 return {road,scene,observe,art}
}
const pos=c=>[c.x,c.y,c.heading,c.selfParked];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const presented=(f,clock,at,car,proof)=>({...f.scene(clock,at,car),...(proof?{holdClock:proof.clock,holdSince:proof.since}:{})});
function parkedBefore(q){
 const f=fixture(q),c=clocks(),a={},b={};let old=null,good=null;
 for(let wall=0;wall<=84000;wall+=100){const phase=c.road.phase(wall);
  old=f.sample(phase,a,null).cars[0];good=f.sample(phase,b,null,phase,null).cars[0]}
 assert.deepEqual(pos(old),pos(good));assert.deepEqual([good.x,good.y],[f.px,f.py]);assert.equal(good.selfParked,true);
 c.observe(84000,84000);return {f,c,a,b,old,good}
}
for(const q of cases)test('actual parked same-ID '+q[2]+' no longer jumps when the original transient overview loses road phase then recovers',t=>{
 const {f,c,a,b,old,good}=parkedBefore(q),prior=f.scene(84000,84000,good);
 // Existing 503/failed GET path clears the road sample only; the existing
 // world scene clock is still published and is a different absolute axis.
 c.road.observe(null,0);const missing=c.road.phase(84100),art=c.art(84100);
 assert.equal(missing,null);assert.ok(art>1e10);
 const gone=f.scene(missing,84100),proof=f.pause(prior,gone);assert.equal(proof.clock,84000);
 const red=f.sample(art,a,null).cars[0],green=f.sample(art,b,null,null,proof).cars[0];
 assert.deepEqual(pos(green),pos(good));assert.equal(green.route,good.route);
 const last=presented(f,null,84100,green,proof);
 c.observe(84200,84200);const phase=c.road.phase(84200),recover=f.proof(last,f.scene(phase,84200),c.road.paused());
 assert.equal(recover.restoring,true);assert.equal(recover.fromClock,84000);assert.equal(recover.toClock,84200);assert.equal(recover.advance,100);
 const red2=f.sample(phase,a,null).cars[0],green2=f.sample(phase,b,recover,phase,null).cars[0];
 assert.ok(dist(red2,red)>100,'old car cold-reseeds when returning from the art epoch');
 assert.deepEqual(pos(green2),pos(good));assert.equal(green2.route,good.route);
 t.diagnostic(JSON.stringify({id:good.route,art,roadRestored:phase,oldMissing:dist(old,red),oldRecovery:dist(red,red2),newMissing:dist(good,green),newRecovery:dist(green,green2)}))
});
test('real moving legal car freezes across the original 6-second recovery interval, then advances on restored exact road anchor at old bounded speed',t=>{
 const f=fixture(cases[0]),c=clocks(),scope={};let car=null,at=null;
 for(let wall=0;wall<=40000;wall+=100){const phase=c.road.phase(wall),v=f.sample(phase,scope,null,phase).cars[0];if(!v.selfParked&&car&&!car.selfParked&&v.x-car.x>.1){car=v;at=wall;break}car=v}
 assert.ok(at!==null&&!car.selfParked);
 c.observe(at,at);let frame=f.scene(at,at,car),frozen=null,frames=0;
 c.road.observe(null,0);
 for(let wall=at+100;wall<=at+6000;wall+=100){
  assert.equal(c.road.phase(wall),null);
  const proof=f.pause(frame,f.scene(null,wall));assert.equal(proof.clock,at);
  const model=f.sample(c.art(wall),scope,null,null,proof);assert.equal(model.cars.length,1);
  frozen=model.cars[0];assert.equal(frozen.route,car.route);assert.deepEqual(pos(frozen),pos(car));assert.equal(model.stats.carDrive,0);
  frame=presented(f,null,wall,frozen,proof);frames++;
 }
 const restoredAt=at+6100;c.observe(restoredAt,restoredAt);
 const phase=c.road.phase(restoredAt),proof=f.proof(frame,f.scene(phase,restoredAt),false);assert.equal(proof.advance,100);assert.equal(proof.restoring,true);
 let now=f.sample(phase,scope,proof,phase,null).cars[0],max=dist(now,frozen),total=max;
 assert.ok(max<=14.0001);
 for(let wall=restoredAt+100;wall<=restoredAt+1500;wall+=100){const phase=c.road.phase(wall),v=f.sample(phase,scope,null,phase,null).cars[0];
  assert.equal(v.route,car.route);max=Math.max(max,dist(now,v));total+=dist(now,v);now=v}
 assert.ok(total>3&&max<=14.0001,'not frozen forever or teleported');t.diagnostic(JSON.stringify({id:car.route,freezeFrames:frames,firstKnown:at,restoredAt,max,total}))
});
test('expired or unconfirmed visual clock cannot refresh, seed, move, or reuse another scene/hidden old body',()=>{
 const {f,c,b,good}=parkedBefore(cases[0]);c.road.observe(null,0);
 const last=f.scene(84000,84000,good),current=f.scene(null,84100),proof=f.pause(last,current);
 assert.ok(proof);assert.equal(f.pause(last,null),null);assert.equal(f.pause(null,current),null);
 assert.equal(f.pause(last,{...current,scope:null}),null);assert.equal(f.pause(last,{...current,scope:'different'}),null);
 assert.equal(f.pause(last,{...current,room:'other'}),null);assert.equal(f.pause(last,{...current,world:{}}),null);
 assert.equal(f.pause(last,{...current,at:84300}),null);assert.equal(f.pause(last,{...current,at:83900}),null);
 assert.equal(f.pause(last,current,{at:()=>({...f.tile})}),null);assert.equal(f.pause(last,current,{cam:{...f.cam,sx:-10000}}),null);
 assert.equal(f.pause(last,current,{stolen:new Set([good.route])}),null);assert.equal(f.pause(last,current,{hijacked:good.route}),null);
 assert.equal(f.pause({...last,bodies:[]},current),null);
 const a=f.sample(c.art(84100),{},null,null,proof);assert.equal(a.cars.length,0,'no old memory is not authority to cold seed');
 assert.equal(f.sample(c.art(84100),b,null,null,null).cars.length,0);
 let frame=last;
 for(let wall=84100;wall<=92000;wall+=100){
  const proof=f.pause(frame,f.scene(null,wall));assert.ok(proof);
  const model=f.sample(c.art(wall),b,null,null,proof);assert.equal(model.cars.length,1);
  frame=presented(f,null,wall,model.cars[0],proof);
 }
 const expired=f.pause(frame,f.scene(null,92100));assert.equal(expired,null);
 const model=f.sample(c.art(92100),b,null,null,expired);assert.equal(model.cars.length,0);assert.equal(model.stats.carDrive,0);
 // No old held body or valid visual proof survives a backwards or expired anchor.
 assert.equal(f.proof(frame,f.scene(83900,92100),false),null);
 assert.equal(f.proof(frame,f.scene(93000,92100),false),null);
});
test('original public rider/transit sample axis is untouched and the user sees bounded hold/expiry states',()=>{
 assert.ok(/ms:roadTime\?\?npcArtTime,/.test(host));
 assert.ok(/buses,busPhase:roadTime,waitingStops,metroDoors:0\.8/.test(host));
 assert.ok(/continuityScope:world,carVisualCarry,carClock:roadTime,carVisualHold/.test(host));
 assert.ok(/const status=carVisualHold\?'held':'unavailable'/.test(host));
 assert.ok(/canvas.dataset.npcCarClockStatus!==status\)tell/.test(host));
 assert.ok(/道路时钟暂未同步，当前本地街车已暂停/.test(host));assert.ok(/本地街车暂不显示/.test(host));
 assert.ok(/if\(npcVisualScene\)npcTrafficFrame=\{\.\.\.npcVisualScene,bodies:nextNpcBodies,fringeBodies:nextNpcFringeBodies\}/.test(host));
});
