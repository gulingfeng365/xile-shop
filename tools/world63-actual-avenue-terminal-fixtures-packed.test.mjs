import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,junctionTraffic,ordinaryApproachGuard,createRoadClearance,
 stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {instruction,crossing} from '../site/city2d-junction.js';
import {sweptDriveGround,clearDriveHull} from '../site/city2d-drive-ground.js';

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9468-native-avenue-lane-seams.json',import.meta.url)));
const signedFootways=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9555-terminal-turns.json',import.meta.url)));
assert.equal(signedFootways.sourceDigest,fixture.sourceDigest);
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);assert.deepEqual(raw.footways,signedFootways.footways);
 for(const p of fixture.places){const matching=raw.places.find(q=>q.id===p.id);for(const b of p.blocks)
  assert.deepEqual(matching.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);}
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)
  assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links??[],gates:new Map()},footways:signedFootways.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),
 ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=world.at(x,y);return tile&&!tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});

import {rail,express,section} from '../site/city2d-corridors.js';
import {models} from '../site/city2d-vehicles.js';
import {onRoad,parkingBays,layout,roadSignalGround,installStreetLights} from '../site/city2d-streets.js';
import {cameraAt,cameraFoot,cameraGroundFixtures,installation} from '../site/city2d-junction.js';
import {streetDriveBoxes,driveWater} from '../site/city2d-drive-ground.js';
import {curvedQueuePose} from '../site/city2d-traffic.js';

const manifest=JSON.parse(await readFile(new URL('./fixtures/world63-actual-avenue-terminal-fixtures-packed.json',import.meta.url)));
const expected=[[9397,11583,7],[9397,11596,4],[9468,11583,6],[9468,11596,4]];
const plate=(t,[x,y,w,h])=>({x:t.x+x+w/2,y:t.y+y+h/2,c:1,s:0,halfLength:w/2,halfWidth:h/2});
const clone=t=>({...t,boxes:t.boxes.map(b=>b.slice()),streetLights:undefined});
function build(module,a,candidate){
 const relevant=module.patches.filter(p=>[a.lamp,a.installation,a.camera].includes(p.function));
 const binding={};binding[a.rail]=rail;binding[a.express]=express;binding[a.road]=onRoad;
 const lane=a.sectionFunction.match(/half:([\w$]+)\+/)[1];binding[lane]=72;
 const lamp=relevant.find(p=>p.kind==='lamp'),install=relevant.find(p=>p.kind==='installation');
 if(lamp)binding[lamp.old.match(/rural:[\w$]+}=([\w$]+)\(/)[1]]=layout;
 if(install){binding[install.old.match(/let [\w$]+=([\w$]+)\(/)[1]]=layout;
  binding[install.old.match(/\.\.\.([\w$]+)\(/)[1]]=roadSignalGround;
 }
 const code=[a.sectionFunction,...relevant.map(p=>candidate?p.replacement:p.old)].join('\n');
 return Function(...Object.keys(binding),code+'\nreturn {section:'+a.section+',lamp:'+(a.lamp??'null')+',installation:'+(a.installation??'null')+',camera:'+(a.camera??'null')+'}')( ...Object.values(binding));
}
function compareCam(old,next,a,b,t){
 const before=old.installation(a),after=next.installation(b),{cameraMounts,...stable}=after;
 assert.deepEqual(stable,before,'all original junction signals, bars, lane order, road and stable key are unchanged');
 const intended=installation({...t,streetLights:b.streetLights,boxes:b.boxes});
 for(let d=0;d<4;d++){
  const p=old.camera(before,d),q=next.camera(after,d),e=cameraAt(intended,d);
  assert.equal(p.id,q.id);assert.equal(q.dir,p.dir);assert.deepEqual(q,e,'actual original packed aliases use same canonical mount on signed tile');
  assert.equal(onRoad(t,q.x,q.y-1),false);assert.equal(driveWater(t,q.x,q.y-1),false);
  assert.deepEqual(next.camera(before,d),p,'historical camera node without a new mount keeps exact position/direction');
 }
}
for(const m of manifest.modules)test(`${m.name}: actual old and new packed native fixture functions`,()=>{
 assert.ok(m.exact&&m.old===m.reverse&&m.old!==m.next&&m.checks.every(c=>c.count===1&&c.prior===0));
 for(const a of m.aliases){const old=build(m,a,false),next=build(m,a,true);
  for(const [i,j,count] of expected){
   const t=world.at(streetX(i),streetY(j)),a0=clone(t),b0=clone(t);
   assert.ok(t.avenue.edge);assert.equal(ground.lookup(i,j).changed,false);
   for(const x of [0,67,123,253,360,480,592,840])assert.deepEqual(next.section(t.avenue,x),section(t.avenue,x),'actual packed section alias matches signed original lane geometry');
   if(old.lamp){const before=old.lamp(a0),after=next.lamp(b0);assert.equal(after.length,before.length,'same exact signed tile input retains every existing lamp');
    assert.deepEqual(after,installStreetLights(clone(t)),'actual packed lamp result matches source on the identical regenerated physical tile');
    assert.equal(next.lamp(b0),after,'same tile instance never emits duplicate lamps');
    assert.deepEqual(a0.boxes,b0.boxes,'existing buildings and fixture reservations unchanged');
   }else{a0.streetLights=t.streetLights;b0.streetLights=t.streetLights}
   if(old.camera)compareCam(old,next,a0,b0,t);
  }
  // A full-width avenue without clipping has exactly its original lamp
  // and camera results. Its existing lane/signal and road data are untouched.
  const t=world.at(streetX(9400),streetY(11596));assert.ok(t.avenue&&!t.avenue.edge);
  const a0=clone(t),b0=clone(t);
  if(old.lamp)assert.deepEqual(next.lamp(b0),old.lamp(a0));
  if(old.camera){const n=old.installation(a0),q=next.installation(b0);assert.deepEqual(q,n);for(let d=0;d<4;d++)assert.deepEqual(next.camera(q,d),old.camera(n,d))}
 }
});
