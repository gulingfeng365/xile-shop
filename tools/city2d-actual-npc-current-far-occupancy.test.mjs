import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {crossing,instruction} from '../site/city2d-junction.js';
const raw=process.env.XILE_ACTUAL_YX_DISTRICT?readFileSync(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(raw)assert.equal(createHash('sha256').update(raw).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),area=raw?combineRebuildDistricts([openDistrict(JSON.parse(raw))]):null,ground=area?streetGround(area,native):null,cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=ground?.lookup(i,j);cache.set(k,q?(q.changed?measuredTile(ground,area,i,j):q.tile):native.at(streetX(i),streetY(j)))}return cache.get(k)}});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});



import {parkingBays} from '../site/city2d-streets.js';
import {sampleNpcStreetMobility,isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';
const fp=v=>({...roadVehicleFootprint({...v,angle:v.heading??v.angle??0}),route:v.route,level:replayRoadLevel(world,{...v,angle:v.heading??v.angle??0}),kind:v.bus?'bus':'car',selfParked:!!v.selfParked,parked:!!v.selfParked,shape:v.shape});


import {groundPitch} from '../site/city2d-projection.js';
import {skylineReach} from '../site/city2d-towers.js';
const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),orbit=readFileSync(new URL('../site/city2d-orbit.js',import.meta.url),'utf8');
const fn=name=>{const at=host.indexOf('function '+name+'(');assert.ok(at>=0);const end=host.indexOf('\n}',at);return host.slice(at,end+2)};
const visible=Function(fn('visibleNpcRoadBody')+';return visibleNpcRoadBody;')(),
 priorBodies=Function(['sameCrossingScene','visibleNpcRoadBody','visibleNpcRoadFringeBody','previousNpcRoadBodies'].map(fn).join('\n')+';return previousNpcRoadBodies;')();
const camera=Function('groundPitch','skylineReach',orbit.slice(orbit.indexOf('export function rotate'),orbit.indexOf('export function hitFace')).replace(/export function/g,'function')+';return camera;')(groundPitch,skylineReach);

import {catalog} from '../site/city2d-catalog.js';
const far=Function('isSpecialStreetShape','catalog',[fn('visibleNpcRoadBody'),fn('visibleFarNpcOccupied')].join('\n')+';return visibleFarNpcOccupied;')(isSpecialStreetShape,catalog);
const i=9399,j=11573,w=1280,h=720,zoom=.68,scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960));
const tiles=[];for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
const legacy=tiles.filter(t=>!t.rebuild&&!t.lake&&!t.avenue),nodes=tiles.map(t=>[t,crossing(t)]).filter(([,n])=>n);
const target=legacy.find(q=>q.key===241073416),npcId='npc-car-241073416';
assert.ok(target&&parkingBays(target).some(b=>b.dir===1&&target.x+b.x===7895806&&target.y+b.y===8333086));
if(ground)assert.equal(ground.lookup(i,j).changed,false);
const fp2=v=>{const {owner,...b}=fp(v);return {...b,route:v.route,selfParked:!!v.selfParked,parked:!!v.selfParked}};
const views=[[7895300,8333036,0],[7895300,8333036,Math.PI/2],[7895620,8333000,0]];
const cameraAt=(x,y,a)=>camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,!a);
const scope={},scene=clock=>({world,scope,room:'street',clock,at:clock});
const bodyFixture={route:'h11573/9398/1',x:7895807.696502748,y:8333036,angle:0,shape:'sedan',owner:{unneeded:'private'},driverId:'unneeded'};
test('actual physically on screen far ordinary car only; player near, offscreen, historical, scheduled/special, or another level have no new occupancy authority',()=>{
 const [x,y,a]=views[0],cam=cameraAt(x,y,a);
 let reads=0;
 const body=v=>{reads++;assert.deepEqual(Object.keys(v).sort(),['angle','route','style','x','y']);return fp2(v)};
 assert.ok(far(bodyFixture,cam,x,y,w,h,body));assert.equal(reads,1);
 assert.equal(catalog['v-news'].kit,'news');assert.ok(far({...bodyFixture,shape:'v-news'},cam,x,y,w,h,body));assert.equal(reads,2);
 assert.equal(far(bodyFixture,cam,x+100,y,w,h,body),null);assert.equal(reads,2,'near original list is not duplicated');
 for(const mod of [{bus:true},{route:'crosstown:1'},{special:true},{npcOwned:true},{depotKey:'id'},{parked:true},{selfParked:true},{angle:NaN},{shape:'tank'}])
  assert.equal(far({...bodyFixture,...mod},cam,x,y,w,h,body),null);
 assert.equal(far(bodyFixture,{...cam,sx:-10000},x,y,w,h,body),null);
 assert.equal(far(bodyFixture,cam,x,y,w,h,v=>({...fp2(v),level:'underpass'})),null);
 assert.ok(/if\(!visualOnly\)\{[\s\S]*?addRoadBody\(v,true\);\s*if\(npcRoadScene\)\{\s*const body=visibleFarNpcOccupied/.test(host));
 assert.ok(/const occupiedCars=\[\s*\.\.\.visibleRoadScenes,\.\.\.farNpcOccupiedBodies/.test(host));
 assert.equal(host.split('farNpcOccupiedBodies').length-1,3);
});
function run([x,y,a],enabled,npcTiles=legacy,collectSignature=false){
 const cam=cameraAt(x,y,a),co=Math.cos(cam.a),sn=Math.sin(cam.a);
 const vis=v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120;
 const inPaint=v=>{const dx=v.x-x,dy=v.y-y,sx=cam.sx+(dx*co-dy*sn)*scale,sy=cam.sy+(dx*sn+dy*co)*cam.pitch*scale,r=v.bus?155:106;return sx>= -r*scale&&sx<=w+r*scale&&sy>=-r*scale&&sy<=h+(r+55)*scale};
 const move=createAmbientMotion(),queue=junctionTraffic(),clear=createRoadClearance(),localScope={};
 let lastFrame=null,contacts=0,allContacts=0,first=null,n=0,moved=0,prev=null,other=0,trace=[],farCount=0;
 for(let t=0;t<=36000;t+=100){
  const current=scene(t),solid=priorBodies(lastFrame,current,cam,x,y,w,h,(u,v)=>world.at(u,v),new Set(),null);
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,t*50)}]));
  const out=move(clear(queue(tiles.flatMap(q=>flows(q,t,null,null,world)),rules,t,world,vis),solid,t,fp2,null,world),t,{world,footprint:fp2,solid,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:cam,isVisible:vis});
  const rendered=out.filter(inPaint),occupied=rendered.filter(v=>Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410).map(fp2);
  if(enabled){const extra=rendered.map(v=>far(v,cam,x,y,w,h,fp2)).filter(Boolean);farCount+=extra.length;occupied.push(...extra)}
  const mob=sampleNpcStreetMobility({tiles:npcTiles,crowd:[],ms:t,occupied,continuityScope:localScope});
  const c=mob.cars.find(q=>q.route===npcId);
  if(c){n++;assert.equal(c.route,npcId);if(prev){
   const delta=Math.hypot(c.x-prev.x,c.y-prev.y);assert.ok(delta<=14.0001);if(delta>.01)moved++}
   prev=c;
  }
  for(const n of mob.cars)for(const v of out)if(visible(fp2(n),cam,x,y,w,h)&&inPaint(v)&&stationaryRoadOverlap(fp2(n),fp2(v))){
   allContacts++;if(n.route===npcId){contacts++;first??={t,c:{x:n.x,y:n.y,parked:n.selfParked},v:{route:v.route,x:v.x,y:v.y},occupied:occupied.some(q=>q.route===v.route),
    screen:[cam.sx+((n.x-x)*co-(n.y-y)*sn)*scale,cam.sy+((n.x-x)*sn+(n.y-y)*co)*scale*cam.pitch]}}
  }
  lastFrame={...current,bodies:mob.cars.map(v=>({body:fp2(v),tile:world.at(v.x,v.y)})).filter(q=>visible(q.body,cam,x,y,w,h))};
  if(out.some(v=>!v.stopped&&!v.brake))other++;
  if(collectSignature)trace.push({out,car:c&&{...c}})
 }
 return {contacts,allContacts,first,n,moved,other,trace,farCount}
}
for(const q of views.slice(0,2))test('actual near-right/rotated edge ordinary car at x506 distant still protects the moving NPC, yaw '+q[2],t=>{
 const before=run(q,false),after=run(q,true);
 assert.ok(before.contacts>0,'actual original occupancy misses a currently rendered physical ordinary car');
 assert.equal(after.contacts,0);assert.equal(after.allContacts,0);assert.ok(after.n===361&&after.moved>90&&after.other===361&&after.farCount>0);
 t.diagnostic(JSON.stringify({yaw:q[2],old:before.contacts,new:after.contacts,first:before.first,moved:[before.moved,after.moved],other:after.other,far:after.farCount}));
});
test('near ordinary vehicle input remains original, and a scene without any local NPC has identical complete ordinary fields',()=>{
 const q=views[2],old=run(q,false,[target],true),now=run(q,true,[target],true);
 assert.equal(now.contacts,0);
 assert.deepEqual(now.trace,old.trace,'the existing near selected local NPC route and ordinary traffic are not altered');
 const a=run(views[0],false,[],true),b=run(views[0],true,[],true);
 assert.deepEqual(a.trace,b.trace,'zero currently local NPC cars preserves every ordinary output field');
});
