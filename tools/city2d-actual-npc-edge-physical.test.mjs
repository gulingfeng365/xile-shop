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
import {catalog} from '../site/city2d-catalog.js';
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

const fringe=Function([fn('visibleNpcRoadBody'),fn('visibleNpcRoadFringeBody')].join('\n')+';return visibleNpcRoadFringeBody;')();
const vfar=Function('isSpecialStreetShape','catalog',[fn('visibleNpcRoadBody'),fn('visibleFarNpcOccupied')].join('\n')+';return visibleFarNpcOccupied;')(isSpecialStreetShape,catalog);
const carry=Function(['sameCrossingScene','visibleNpcRoadBody','npcCarVisualCarry'].map(fn).join('\n')+';return npcCarVisualCarry;')(),hold=Function(['sameCrossingScene','visibleNpcRoadBody','npcCarClockHold'].map(fn).join('\n')+';return npcCarClockHold;')();
test('the existing 120-unit physical fringe remains separate from actual rendered identity, clock carry and hold',()=>{
 const y=8326700,cam=camAt(y,0);
 assert.equal(visible(body,cam,x,y,w,h),false);assert.equal(fringe(body,cam,x,y,w,h),true);
 assert.equal(fringe(body,camAt(y-300,0),x,y-300,w,h),false);
 const prior={...scene(100),bodies:[],fringeBodies:[{body,tile:parkedTile}]},current=scene(200),tileAt=(u,v)=>world.at(u,v),call=(p=prior,c=current,v=cam,at=tileAt,stolen=new Set(),hijacked=null)=>priorBodies(p,c,v,x,y,w,h,at,stolen,hijacked);
 assert.deepEqual(call().map(v=>v.route),[npcId]);
 assert.deepEqual(call({...prior,scope:null},{...current,scope:null}),[]);
 assert.deepEqual(call(prior,{...current,clock:null}),[]);assert.deepEqual(call(prior,{...current,clock:99}),[]);
 assert.deepEqual(call(prior,{...current,clock:40000}),[]);
 assert.deepEqual(call(prior,{...current,room:'new'}),[]);assert.deepEqual(call(prior,{...current,scope:{}}),[]);
 assert.deepEqual(call(prior,current,{...cam,sy:-99999}),[]);
 assert.deepEqual(call(prior,current,cam,()=>({...parkedTile})),[]);
 assert.deepEqual(call(prior,current,cam,tileAt,new Set([npcId])),[]);assert.deepEqual(call(prior,current,cam,tileAt,new Set(),npcId),[]);
 assert.equal(carry(prior,{...current,clock:30200},cam,x,y,w,h,tileAt,new Set(),null,false),null);
 assert.equal(hold(prior,{...current,clock:null},cam,x,y,w,h,tileAt,new Set(),null),null);
 assert.ok(/npcTrafficFrame=\{\.\.\.npcVisualScene,bodies:nextNpcBodies,fringeBodies:nextNpcFringeBodies\}/.test(host));
 assert.ok(/const fringe=!painted&&!!npcRoadScene\?\.scope&&visibleNpcRoadFringeBody/.test(host));
 assert.ok(/\(painted\?nextNpcBodies:nextNpcFringeBodies\).push\(\{body,tile\}\)/.test(host));
});
function run(enterAt,newFringe,includeNpc=true,fullSignature=false){
 const move=createAmbientMotion(),queue=junctionTraffic(),clear=createRoadClearance(),localScope={};let lastFrame=null,contacts=0,visibleContacts=0,first=null,firstSeen=null,other=0,signature=[],priorNpc=null;
 for(let t=0;t<=32000;t+=100){
  const y=8326700+Math.max(0,Math.min(1000,t-enterAt))*.2,a=0,cam=camAt(y,a),vis=v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120;
  const inPaint=v=>{const sx=cam.sx+(v.x-x)*scale,sy=cam.sy+(v.y-y)*cam.pitch*scale,r=v.bus?155:106;return sx>= -r*scale&&sx<=w+r*scale&&sy>=-r*scale&&sy<=h+(r+55)*scale};
  // Null opaque scope here selects the pre-change exact visible-only
  // collision predicate, with the same short actual wall frames.
  const curr=scene(t,{scope:newFringe?scope:null}),visibleTiles=tiles.filter(q=>q.x<=cam.right&&q.x+840>=cam.left&&q.y<=cam.bottom&&q.y+560+q.dy>=cam.top);
  const myLegacy=visibleTiles.filter(q=>!q.rebuild&&!q.lake&&!q.avenue);
  const myNodes=visibleTiles.map(q=>[q,crossing(q)]).filter(([,n])=>n),rules=new Map(myNodes.map(([tile,node])=>[tile,{node,...instruction(node,t*50)}]));
  const solid=priorBodies(lastFrame,curr,cam,x,y,w,h,(u,v)=>world.at(u,v),new Set(),null);
  const out=move(clear(queue(visibleTiles.flatMap(q=>flows(q,t,null,null,world)),rules,t,world,vis),solid,t,fp2,null,world),t,{world,footprint:fp2,solid,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:cam,isVisible:vis});
  const painted=out.filter(inPaint),occupied=painted.filter(v=>Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410).map(fp2);
  occupied.push(...painted.map(v=>vfar(v,cam,x,y,w,h,fp2)).filter(Boolean));
  const mob=sampleNpcStreetMobility({tiles:includeNpc?myLegacy:[],crowd:[],ms:t,carClock:t,occupied,continuityScope:localScope});
  const n=mob.cars.find(q=>q.route===npcId),coach=out.find(q=>q.route===ambientId);
  if(n){if(priorNpc)assert.deepEqual([n.x,n.y],[priorNpc.x,priorNpc.y]);priorNpc=n;if(visible(fp2(n),cam,x,y,w,h))firstSeen??=t}
  if(n&&coach&&stationaryRoadOverlap(fp2(n),fp2(coach))){
   contacts++;if(visible(fp2(n),cam,x,y,w,h)&&visible(fp2(coach),cam,x,y,w,h)){visibleContacts++;first??={t,y,n:{x:n.x,y:n.y},v:{x:coach.x,y:coach.y},solid:solid.length}}
  }
  const bodies=[],fringeBodies=[];
  for(const v of mob.cars){
   const body=fp2(v),tile=world.at(v.x,v.y);
   if(visible(body,cam,x,y,w,h))bodies.push({body,tile});
   else if(newFringe&&fringe(body,cam,x,y,w,h))fringeBodies.push({body,tile});
  }
  lastFrame={...curr,bodies,fringeBodies};
  if(out.some(v=>v.route!==ambientId&&!v.stopped&&!v.brake))other++;
  if(fullSignature)signature.push(out);
 }
 return {contacts,visibleContacts,first,firstSeen,other,signature}
}
for(const enterAt of [27400,27700,28000])test('actual signed west-side bay, ordinary coach and walking-speed camera entry at '+enterAt+' cannot reveal an already intersecting pair',t=>{
 const old=run(enterAt,false),now=run(enterAt,true);
 assert.ok(old.visibleContacts>=34);assert.equal(now.contacts,0);assert.equal(now.visibleContacts,0);assert.equal(now.firstSeen,old.firstSeen);
 assert.equal(now.other,321);t.diagnostic(JSON.stringify({enterAt,old:old.visibleContacts,new:now.visibleContacts,first:old.first,firstSeen:now.firstSeen,other:now.other}));
});
test('without any actual local NPC body the complete ordinary traffic output is unchanged, despite moving camera and physical fringe',()=>{
 const a=run(27400,false,false,true),b=run(27400,true,false,true);assert.deepEqual(b.signature,a.signature)
});
