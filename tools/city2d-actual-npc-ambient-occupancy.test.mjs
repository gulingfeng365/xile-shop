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
import {sampleNpcStreetMobility} from '../site/city2d-npc-street-mobility.js';
const fp=v=>({...roadVehicleFootprint({...v,angle:v.heading??v.angle??0}),route:v.route,level:replayRoadLevel(world,{...v,angle:v.heading??v.angle??0}),kind:v.bus?'bus':'car',selfParked:!!v.selfParked,parked:!!v.selfParked,shape:v.shape});


import {groundPitch} from '../site/city2d-projection.js';
import {skylineReach} from '../site/city2d-towers.js';
const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),orbit=readFileSync(new URL('../site/city2d-orbit.js',import.meta.url),'utf8');
const fn=name=>{const at=host.indexOf('function '+name+'(');assert.ok(at>=0);const end=host.indexOf('\n}',at);return host.slice(at,end+2)};
const visible=Function(fn('visibleNpcRoadBody')+';return visibleNpcRoadBody;')(),
 priorBodies=Function(['sameCrossingScene','visibleNpcRoadBody','visibleNpcRoadFringeBody','previousNpcRoadBodies'].map(fn).join('\n')+';return previousNpcRoadBodies;')();
const camera=Function('groundPitch','skylineReach',orbit.slice(orbit.indexOf('export function rotate'),orbit.indexOf('export function hitFace')).replace(/export function/g,'function')+';return camera;')(groundPitch,skylineReach);
const i=9431,j=11564,x=7922460,w=1280,h=720,zoom=.68,scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960));
const tiles=[];for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
const legacy=tiles.filter(t=>!t.rebuild&&!t.lake&&!t.avenue),nodes=tiles.map(t=>[t,crossing(t)]).filter(([,n])=>n);
const fp2=v=>{const {owner,...b}=fp(v);return {...b,route:v.route,selfParked:!!v.selfParked,parked:!!v.selfParked}};
const scope={},scene=(clock,extra={})=>({world,scope,room:'street',clock,at:clock,...extra});
const npcId='npc-car-240906816',ambientId='h11565/9437/-1';
const camAt=(y,a)=>camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,!a);
const parkedTile=legacy.find(v=>v.key===240906816);
assert.ok(parkedTile&&parkingBays(parkedTile).some(q=>parkedTile.x+q.x===7922700&&parkedTile.y+q.y===8327154&&q.dir===-1));
if(ground)assert.equal(ground.lookup(9431,11565).changed,false);
const selected=sampleNpcStreetMobility({tiles:[parkedTile],crowd:[],ms:0,continuityScope:{}}).cars[0];
assert.equal(selected.route,npcId);assert.deepEqual([selected.x,selected.y],[7922700,8327154]);
const body=fp2(selected);
const view=[[8326850,0],[8326650,Math.PI/2]];
test('one original presented anonymous civilian hull is the only new ambient input, and not a player interaction body',()=>{
 assert.equal(host.split('npcTrafficFrame').length-1,4);
 assert.ok(/const priorNpcTrafficFrame=npcTrafficFrame; npcTrafficFrame=null;/.test(host));
 assert.ok(/const solid=\[\.\.\.obstacles,\.\.\.crossers,\.\.\.priorNpcBodies,\.\.\.combatSolids/.test(host));
 assert.ok(/const body=localRoadBody\(\{x:npcCar.x,y:npcCar.y,style:npcCar.shape/.test(host));
 assert.ok(/if\(tile&&!tile.rebuild\)\(painted\?nextNpcBodies:nextNpcFringeBodies\).push/.test(host));
 assert.ok(/if\(npcVisualScene\)npcTrafficFrame=\{\.\.\.npcVisualScene,bodies:nextNpcBodies,fringeBodies:nextNpcFringeBodies\}/.test(host));
 assert.ok(/const npcVisualScene=npcRoadScene\?\?/.test(host));
});
test('scene, clock, current exact tile, current viewport, and stolen-route fences do not leave a stale previous body',()=>{
 const camera=camAt(...view[1]),[y]=view[1],p={...scene(100),bodies:[{body,tile:parkedTile}]},get=(u,v)=>world.at(u,v),call=(q=p,r=scene(200),c=camera,at=get,stolen=new Set(),hijacked=null)=>priorBodies(q,r,c,x,y,w,h,at,stolen,hijacked);
 assert.equal(call().length,1);assert.equal(call()[0].route,npcId);
 assert.deepEqual(call(null),[]);assert.deepEqual(call(p,null),[]);
 assert.deepEqual(call(p,scene(50)),[]);assert.deepEqual(call(p,scene(30200)),[]);
 assert.deepEqual(call(p,scene(200,{room:'different-room'})),[]);
 assert.deepEqual(call(p,scene(200,{scope:{}})),[]);assert.deepEqual(call(p,scene(200,{world:{}})),[]);
 assert.deepEqual(call(p,scene(200),camera,()=>({...parkedTile})),[]);
 assert.deepEqual(call(p,scene(200),{...camera,sx:-10000}),[]);
 assert.deepEqual(call(p,scene(200),camera,get,new Set([npcId])),[]);
 assert.deepEqual(call(p,scene(200),camera,get,new Set(),npcId),[]);
});
function replay(y,a,enabled,includeNpc=true){
 const cam=camAt(y,a),cos=Math.cos(cam.a),sin=Math.sin(cam.a),vis=v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120;
 const inPaint=v=>{const dx=v.x-x,dy=v.y-y,sx=cam.sx+(dx*cos-dy*sin)*scale,sy=cam.sy+(dx*sin+dy*cos)*cam.pitch*scale,r=v.bus?155:106;return sx>= -r*scale&&sx<=w+r*scale&&sy>=-r*scale&&sy<=h+(r+55)*scale};
 const move=createAmbientMotion(),queue=junctionTraffic(),clear=createRoadClearance(),localScope={};
 let lastFrame=null,contacts=0,allContacts=0,same=0,oldCar=null,newCar=null,other=0,held=0,signature=[];
 for(let ms=0;ms<=32000;ms+=100){
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,ms*50)}])),current=scene(ms);
  const solid=enabled?priorBodies(lastFrame,current,cam,x,y,w,h,(u,v)=>world.at(u,v),new Set(),null):[];
  const out=move(clear(queue(tiles.flatMap(q=>flows(q,ms,null,null,world)),rules,ms,world,vis),solid,ms,fp2,null,world),ms,{world,footprint:fp2,solid,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:cam,isVisible:vis});
  const occupied=out.filter(v=>inPaint(v)&&Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410).map(fp2);
  const mobility=includeNpc?sampleNpcStreetMobility({tiles:legacy,crowd:[],ms,occupied,continuityScope:localScope}):{cars:[]};
  lastFrame={...current,bodies:mobility.cars.map(v=>({body:fp2(v),tile:world.at(v.x,v.y)})).filter(q=>visible(q.body,cam,x,y,w,h))};
  const c=mobility.cars.find(v=>v.route===npcId);
  if(c){if(oldCar){assert.deepEqual([c.x,c.y],[oldCar.x,oldCar.y]);same++}oldCar=c}
  for(const n of mobility.cars){if(!inPaint(n))continue;for(const v of out){if(!inPaint(v)||!stationaryRoadOverlap(fp2(n),fp2(v)))continue;allContacts++;if(n.route===npcId)contacts++}}
  const bus=out.find(v=>v.route===ambientId);
  if(bus?.brake)held++;if(bus)newCar=bus;
  if(out.some(v=>v.route!==ambientId&&!v.brake&&!v.stopped))other++;
  if(!includeNpc)signature.push(out);
 }
 return {contacts,allContacts,same,held,other,signature,oldCar,newCar}
}
for(const [y,a] of view)test('actual same-level retained coach cannot overlap real stationary NPC bay at camera yaw '+a,t=>{
 const cam=camAt(y,a);assert.equal(visible(body,cam,x,y,w,h),true);
 if(a)assert.ok(Math.abs(body.y-y)>410);else assert.ok(Math.abs(body.y-y)<=410);
 const old=replay(y,a,false),next=replay(y,a,true);
 assert.ok(old.contacts>0);assert.equal(next.contacts,0);assert.equal(next.allContacts,0);assert.equal(next.same,320);
 assert.ok(next.held>old.held);assert.equal(next.other,321);assert.equal(next.oldCar.route,npcId);assert.equal(next.newCar.route,ambientId);
 t.diagnostic(JSON.stringify({yaw:a,old:old.contacts,new:next.contacts,frames:next.same,held:[old.held,next.held],other:next.other,screen:[cam.sx+((body.x-x)*Math.cos(cam.a)-(body.y-y)*Math.sin(cam.a))*scale,cam.sy+((body.x-x)*Math.sin(cam.a)+(body.y-y)*Math.cos(cam.a))*scale*cam.pitch]}))
});
test('actual map with no presented NPC bodies retains every original ordinary output field',()=>{
 const [y,a]=view[0],old=replay(y,a,false,false),next=replay(y,a,true,false);
 assert.deepEqual(next.signature,old.signature)
});
