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
const w=1280,h=720,zoom=.68,scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960));
const cases=[
 [9399,11573,241073416,7895927.5,8333086],[9399,11577,241156732,7895943.5,8335966]
];
function fixture([i,j,key,px,py]){
 const tile=native.at(streetX(i),streetY(j));
 assert.equal(tile.key,key);assert.ok(parkingBays(tile).some(p=>tile.x+p.x===px&&tile.y+p.y===py&&p.dir===1));
 if(signed){const q=signed.lookup(i,j);assert.equal(q.changed,false);assert.deepEqual(parkingBays(q.tile),parkingBays(tile))}
 const x=tile.x+670,y=tile.y+526,cam=camera(0,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true),scope={},world={},at=(u,v)=>tile;
 const body=car=>({...roadVehicleFootprint({x:car.x,y:car.y,style:car.shape,angle:car.heading}),route:car.route});
 const scene=(clock,at,car)=>({world,scope,room:'street',clock,at,...(car?{bodies:[{body:body(car),tile}]}:{})});
 const sample=(ms,scope,carVisualCarry)=>sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,continuityScope:scope,carVisualCarry}).cars[0];
 const proof=(prior,current,paused=false,options={})=>carry(prior,current,options.cam??cam,x,y,w,h,options.at??at,options.stolen??new Set(),options.hijacked??null,paused);
 return {tile,key,px,py,world,scope,body,scene,sample,proof,cam,x,y};
}
const anchor=(phase,paused=false,revision=1)=>({worldMs:phase*50,motionMs:phase,rate:paused?0:50,paused,revision,protocol:'world63-dual-phase-v1'});
const clockAt=()=>{const c=createTrafficClock();assert.equal(c.observe(anchor(0),0,0),true);return c};
const pos=c=>[c.x,c.y,c.heading,c.selfParked];
function parkedBefore(q){
 const f=fixture(q),clock=clockAt(),a={},b={};let old=null,good=null;
 for(let wall=0;wall<=84000;wall+=100){old=f.sample(clock.phase(wall),a,null);good=f.sample(clock.phase(wall),b,null)}
 assert.deepEqual(pos(old),pos(good));assert.deepEqual([good.x,good.y],[f.px,f.py]);assert.equal(good.selfParked,true);
 assert.equal(clock.observe(anchor(84000),84000,83900),true);assert.equal(clock.phase(84000),84000);
 return {f,clock,a,b,old,good}
}
for(const q of cases)test('actual legal parked car '+q[2]+' does not cold-rebirth in another visible bay when an accepted forward anchor catches up',t=>{
 const {f,clock,a,b,old,good}=parkedBefore(q);
 const last=f.scene(clock.phase(84000),84000,good);
 assert.equal(clock.observe(anchor(114100),84100,84000),true);
 const strict=clock.phase(84100),visual=clock.visualPhase(84100);
 assert.equal(strict,114100);assert.equal(visual,84100);
 const current=f.scene(strict,84100),proof=f.proof(last,current,clock.paused());
 assert.equal(proof.fromClock,84000);assert.equal(proof.toClock,114100);assert.equal(proof.advance,100);
 assert.ok(proof.routes.has(good.route));
 const red=f.sample(strict,a,null),green=f.sample(strict,b,proof);
 const oldJump=Math.hypot(red.x-old.x,red.y-old.y);
 assert.ok(oldJump>100);assert.deepEqual(pos(green),pos(good));assert.equal(green.route,good.route);
 let prior=green;
 for(let t=84200;t<=86100;t+=100){const c=f.sample(clock.phase(t),b,null);assert.equal(c.route,good.route);assert.ok(Math.hypot(c.x-prior.x,c.y-prior.y)<=14.0001);prior=c}
 assert.equal(clock.phase(86100),116100);assert.deepEqual(pos(prior),pos(green));
 t.diagnostic(JSON.stringify({id:good.route,strict,visual,oldJump,newJump:Math.hypot(green.x-good.x,green.y-good.y),actualWall:100}));
});
test('an actually moving legitimate forward car retains its body at accepted anchor and subsequently still advances at the original cap',t=>{
 const f=fixture(cases[0]),clock=clockAt(),scope={};let car=null,wall=null;
 for(let ms=0;ms<=40000;ms+=100){const q=f.sample(clock.phase(ms),scope,null);
  if(!q.selfParked&&car&&!car.selfParked&&q.x-car.x>.1){car=q;wall=ms;break}car=q}
 assert.ok(wall!==null&&car&&!car.selfParked);
 const prior=f.scene(clock.phase(wall),wall,car),nextAt=wall+100;
 assert.equal(clock.observe(anchor(wall+30100),nextAt,wall),true);
 const phase=clock.phase(nextAt),proof=f.proof(prior,f.scene(phase,nextAt),false);
 let current=f.sample(phase,scope,proof),max=Math.hypot(current.x-car.x,current.y-car.y),distance=max;
 assert.equal(current.route,car.route);assert.ok(max<=14.0001);
 for(let t=nextAt+100;t<=nextAt+1500;t+=100){const next=f.sample(clock.phase(t),scope,null),d=Math.hypot(next.x-current.x,next.y-current.y);assert.equal(next.route,car.route);max=Math.max(max,d);distance+=d;current=next}
 assert.ok(distance>3&&max<=14.0001,'not frozen or teleported');t.diagnostic(JSON.stringify({id:car.route,wall,firstPhase:phase,maxStep:max,distance}))
});
test('no visibility, another scene, hidden/long wall gap, other map, backward clock or unknown pause never reuses the visual cache',()=>{
 const {f,clock,b,good}=parkedBefore(cases[0]),last=f.scene(84000,84000,good),q=f.scene(114100,84100);
 assert.equal(f.proof(last,q,null),null);
 assert.equal(f.proof(null,q),null);assert.equal(f.proof(last,null),null);
 assert.equal(f.proof({...last,bodies:[]},q),null);assert.equal(f.proof(last,{...q,at:84300}),null);
 assert.equal(f.proof(last,{...q,room:'new'}),null);assert.equal(f.proof(last,{...q,scope:{}}),null);assert.equal(f.proof(last,{...q,world:{}}),null);
 assert.equal(f.proof(last,{...q,clock:83000}),null);assert.equal(f.proof(last,{...q,clock:84100}),null);
 assert.equal(f.proof(last,q,false,{at:()=>({...f.tile})}),null);assert.equal(f.proof(last,q,false,{cam:{...f.cam,sx:-10000}}),null);
 assert.equal(f.proof(last,q,false,{stolen:new Set([good.route])}),null);assert.equal(f.proof(last,q,false,{hijacked:good.route}),null);
 assert.equal(clock.observe(anchor(83900),84100,84000),false);
 // Even a well-shaped continuation must match the exact, already stored
 // car's old anchor. Different source anchor is not a cache grant.
 const wrong={routes:new Set([good.route]),fromClock:83999,toClock:114100,advance:100};
 const c=f.sample(114100,b,wrong);
 assert.ok(Math.hypot(c.x-good.x,c.y-good.y)>100);
});
test('accepted pause anchor keeps the previously visible model at its real pose and advances no local car time',()=>{
 const f=fixture(cases[0]),clock=clockAt(),scope={};let car=null,wall=null;
 for(let ms=0;ms<=40000;ms+=100){const q=f.sample(clock.phase(ms),scope,null);if(!q.selfParked&&car&&!car.selfParked&&q.x-car.x>.1){car=q;wall=ms;break}car=q}
 assert.ok(wall!==null&&car&&!car.selfParked);
 const prior=f.scene(clock.phase(wall),wall,car),nextAt=wall+100;
 assert.equal(clock.observe(anchor(wall+30100,true,2),nextAt,wall),true);
 const phase=clock.phase(nextAt),proof=f.proof(prior,f.scene(phase,nextAt),clock.paused());assert.equal(proof.advance,0);
 const c=f.sample(phase,scope,proof);assert.deepEqual(pos(c),pos(car));
 for(let t=nextAt+100;t<=nextAt+500;t+=100){assert.equal(clock.phase(t),phase);assert.deepEqual(pos(f.sample(phase,scope,null)),pos(car))}
});
test('original transit phase and existing frame source remain separate from private legacy visual carry',()=>{
 assert.ok(/const carVisualCarry=npcCarVisualCarry\(priorNpcTrafficFrame,npcRoadScene/.test(host));
 assert.ok(/ms:roadTime\?\?npcArtTime,/.test(host));
 assert.ok(/buses,busPhase:roadTime,waitingStops,metroDoors:0\.8/.test(host));
 assert.ok(/occupied:occupiedCars,stolen:stolenNpcCars,continuityScope:world,carVisualCarry/.test(host));
});
