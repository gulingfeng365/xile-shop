import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {flows,replayRoadLevel,roadVehicleFootprint,junctionTraffic,createRoadClearance,ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
const raw=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(raw)assert.equal(createHash('sha256').update(raw).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),area=raw?combineRebuildDistricts([openDistrict(JSON.parse(raw))]):null,ground=area?streetGround(area,native):null,cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}});
const fp=v=>({...roadVehicleFootprint(v),level:replayRoadLevel(world,v),route:v.route,kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
const ordinary=v=>!!v.route&&/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/.test(v.route)&&(!v.bus||!v.vehicleId&&!v.line);
function fullBody(v,cam){
 const b=fp(v),x=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,y=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
 return v.x-x>cam.left+12&&v.x+x<cam.right-12&&v.y-y>cam.top+12&&v.y+y<cam.bottom-12;
}
function touches(v,cam){
 const b=fp(v),x=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,y=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
 return v.x+x>cam.left&&v.x-x<cam.right&&v.y+y>cam.top&&v.y-y<cam.bottom;
}
function scene(mode,d){
 const x=streetX(9407),y=streetY(11562);
 if(mode==='move')assert.ok(ground.clear([x,y],[x,y+420*d]),'actual signed legal walking path');
 const view=f=>mode==='zoom'?{left:x-250-250*f,right:x+250+250*f,top:y-225-225*f,bottom:y+225+225*f}:
  {left:x-350,right:x+350,top:y+420*d*f-300,bottom:y+420*d*f+300};
 const motion=createAmbientMotion(),queues=junctionTraffic(),clear=createRoadClearance();
 return (clock,f,wall)=>{
  const cam=view(f),tiles=[];
  for(let a=Math.floor((cam.left-240)/840);a<=Math.floor((cam.right+240)/840);a++)for(let b=streetRow(cam.top-240);b<=streetRow(cam.bottom+240);b++)tiles.push(world.at(streetX(a),streetY(b)));
  const rules=new Map(tiles.map(t=>[t,crossing(t)]).filter(([,n])=>n).map(([t,n])=>[t,{node:n,...instruction(n,Number.isFinite(clock)?clock*50:0)}]));
  const visible=v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120;
  // Same nominal/queue and no-clock caller rule as the official host.
  const nominal=Number.isFinite(clock)?tiles.flatMap(t=>flows(t,clock,null,null,world)):[];
  const queued=queues(nominal,rules,clock??wall,world,visible);
  const out=motion(clear(queued,[],clock,fp,null,world),clock,{world,viewport:cam,footprint:fp,solid:[],canAdvance:ordinaryApproachGuard(rules),resumeGround,isVisible:visible});
  return {out,cam};
 };
}
function replay(mode,d,t0,initialMissing=false,continueFrames=0){
 const frame=scene(mode,d),start=frame(initialMissing?null:t0,0,t0);let prior=start;
 for(let k=1;k<=24;k++){
  const next=frame(null,k/24,t0+k*100),before=new Map(prior.out.map(v=>[v.route,v]));
  for(const v of next.out){
   const old=before.get(v.route);
   assert.ok(old,'a missing clock cannot introduce a new identity');
   assert.deepEqual([v.x,v.y,v.angle],[old.x,old.y,old.angle]);
   assert.ok(v.stopped&&v.brake);
  }
  prior=next;
 }
 const recovery=frame(t0+2400,1,t0+2400),before=new Map(prior.out.map(v=>[v.route,v]));
 const inside=recovery.out.filter(v=>ordinary(v)&&!before.has(v.route)&&fullBody(v,recovery.cam)).map(v=>v.route);
 const stable=prior.out.filter(v=>ordinary(v)&&fullBody(v,prior.cam));
 for(const p of stable){
  const v=recovery.out.find(q=>q.route===p.route);
  assert.ok(v,'already painted full vehicle must remain through the first recovery frame');
  assert.deepEqual([v.x,v.y,v.angle],[p.x,p.y,p.angle]);
 }
 let current=recovery,spawns=0,removed=0,steps=0;const entered=new Set(),departed=new Set(),movedExisting=new Set();
 for(let k=1;k<=continueFrames;k++){
  const next=frame(t0+2400+k*100,1,t0+2400+k*100),old=new Map(current.out.map(v=>[v.route,v])),ids=new Set(next.out.map(v=>v.route));
  for(const v of next.out){
   if(!ordinary(v))continue;
   const p=old.get(v.route);
   if(!p&&fullBody(v,next.cam))spawns++;
   if(p){
    if(!touches(p,current.cam)&&touches(v,next.cam))entered.add(v.route);
    if(touches(p,current.cam)&&!touches(v,next.cam))departed.add(v.route);
    if(stable.some(q=>q.route===v.route)&&Math.hypot(v.x-p.x,v.y-p.y)>.001)movedExisting.add(v.route);
    steps++;assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=70,'bounded original movement');
   }
  }
  for(const v of current.out)if(ordinary(v)&&fullBody(v,current.cam)&&!ids.has(v.route))removed++;
  current=next;
 }
 return {start:start.out.length,frozen:prior.out.length,recovery:recovery.out.length,stable:stable.map(v=>v.route),inside,entered:[...entered],departed:[...departed],movedExisting:[...movedExisting],spawns,removed,steps};
}
for(const c of [
 ['move',-1,580,[],3,1],['move',1,580,[],1,1],
 ['move',-1,250,['v9407/11561/-1'],4,2],['move',1,250,['v9407/11563/1'],1,2],
 ['zoom',1,1750,[],3,0],['zoom',1,2000,[],3,1]
])test('already displayed signed viewport does not cold-spawn a whole car after clock return '+c.slice(0,3).join('/'),{skip:!raw},t=>{
 const [mode,d,time,stable,minEnter,minDepart]=c,q=replay(mode,d,time,false,80);
 assert.deepEqual(q.inside,[],'vehicle appeared inside the fully watched viewport on clock recovery: '+JSON.stringify(q));
 assert.deepEqual(q.stable,stable);assert.deepEqual(q.movedExisting,stable);
 assert.equal(q.spawns,0);assert.equal(q.removed,0);assert.ok(q.steps>0);assert.ok(q.entered.length>=minEnter);assert.ok(q.departed.length>=minDepart);
 t.diagnostic(JSON.stringify(q));
});
test('initial cold view with no earlier road clock still admits the original valid cars',{skip:!raw},t=>{
 const q=replay('move',-1,580,true,80);
 assert.equal(q.start,0);assert.equal(q.frozen,0);
 assert.deepEqual(q.inside,['h11561/9406/1','v9407/11561/1']);assert.ok(q.entered.length>=3);assert.ok(q.departed.length>=3);
 assert.equal(q.spawns,0);assert.equal(q.removed,0);t.diagnostic(JSON.stringify(q));
});
test('uninterrupted signed traffic and view transitions preserve the full ordinary frame trace',{skip:!raw},t=>{
 const frame=scene('move',-1),trace=createHash('sha256');let actors=0;
 for(let k=0;k<=40;k++){const out=frame(580+k*100,Math.min(k/24,1),580+k*100).out;actors+=out.length;trace.update(JSON.stringify(out)+'\n')}
 const digest=trace.digest('hex');t.diagnostic(JSON.stringify({actors,digest}));
 assert.equal(digest,'e09ecfdf0881a5ae8ddc88f414828a11dd3b878f9eb250fa98d76d18cd44ac2d');
});
