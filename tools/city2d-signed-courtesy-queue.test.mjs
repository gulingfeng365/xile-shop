// CITY_NATIONAL=1 XILE_REAL_WINDOW_MAP=<signed rail-map> node --test this
// Actual signed map, route fleet and authority signal policy, isolated.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {flows,createRoadClearance,roadVehicleFootprint,responseTrafficGuard} from '../site/city2d-traffic.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {onRoad,pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const dir=process.env.XILE_REAL_WINDOW_MAP??fileURLToPath(new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url));
const read=p=>fs.readFileSync(path.join(dir,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const pin=JSON.parse(read('pin.json')),manifest=JSON.parse(read('manifest.json')),bytes=read('districts/YD-XL-XLC-YX.json');
assert.equal(hash(bytes),manifest.districts.find(x=>x.id==='YD-XL-XLC-YX').digest);
const snapshot=await openMapSnapshot({pin,read,acceptCandidate:true});
const area=combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),base=nativeProjection(snapshot).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,base),cache=new Map();
const world=Object.assign(Object.create(base),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);if(!q.changed)return q.tile;
 const k=i+','+j;if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j));return cache.get(k)}});
const body=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
const progress=(v,n)=>v.d*(v[v.axis?'y':'x']-n[v.axis?'y':'x']);
const front=v=>{const b=body(v);return v.axis?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth};

function actualCrossings(){
 const found=[];
 for(let j=11556;j<=11569;j++)for(let i=9399;i<=9410;i++){
  const tile=world.at(streetX(i),streetY(j));if(!tile||tile.network?.tunnel||tile.avenue||tile.lake||tile.rural)continue;
  for(let t=2000;t<4000;t+=100){
   const car=flows(tile,t,undefined,new Set([tile.key]),world).find(q=>!q.bus&&q.axis===0&&q.d===1&&!q.brake&&!q.stopped&&Math.abs(q.angle)<.05);
   if(!car)continue;
   const hull=body(car);if(!hull)continue;
   let match=false;
   for(let x=tile.x+100;x<tile.x+740;x+=2){
    const place=pedestrianRoadPlace(tile,x,car.y),roadX=x-55;
    if(place!=='zebra'||pedestrianRoadPlace(tile,roadX,car.y)!=='road')continue;
    const origin=x-hull.halfLength-8.25-30-3;
    if(origin<tile.x+35||!onRoad(world.at(origin,car.y),origin,car.y))continue;
    const foot={x,y:car.y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:place};
    found.push({tile,i,j,t,car:{...car,x:origin},foot,roadX});match=true;break;
   }
   if(match)break;
  }
  if(found.length===3)return found;
 }
 throw Error('two actual signed street crossings not found');
}
const picked=actualCrossings(),moveCar=(car,x,brake=false)=>({...car,x,brake,stopped:brake});
function doEpisode(f,retainFoot=false){
 const C=createRoadClearance(),M=createAmbientMotion();
 const capture=(car,foot,t,closure=[])=>{
  const q=C([car],foot,t,body,null,world)[0];
  const r=M([q],t,{world,footprint:body,solid:foot?[foot]:[],isVisible:()=>true,resumeGround:()=>true,closurePermit:responseTrafficGuard([],closure,world)}).find(v=>v.route===car.route);
  return {q,r};
 };
 const a=capture(f.car,null,1000),b=capture(moveCar(f.car,a.q.x+30),f.foot,1200);
 assert.equal(b.q.yieldPrompt,'您先过','real measured zebra priority');
 const L=b.q.x+body(b.q).halfLength+4,closure=[{l:L,r:L+50,t:b.q.y-70,b:b.q.y+70}];
 assert.equal(responseTrafficGuard([],closure,world)(b.q,body(b.q),{...body(b.q),x:b.q.x+10}),false);
 const target=moveCar(f.car,b.q.x-15,true),foot=retainFoot===true?f.foot:retainFoot==='far'?{...f.foot,x:f.foot.x+1000}:null;
 const c=capture(target,foot,1400,closure),d=capture(target,foot,5200,closure);
 return {a,b,c,d};
}
for(const f of picked)test('actual signed '+f.i+'/'+f.j+' '+f.car.route+' leaves zebra and now holds for actual red without stale courtesy',()=>{
 const {a,b,c,d}=doEpisode(f);
 assert.ok(a.q&&c.q&&d.q);assert.equal(c.q.x,b.q.x);assert.equal(d.q.x,b.q.x);
 assert.equal(c.q.route,b.q.route);assert.ok(d.q.brake);assert.equal(c.q.yieldPrompt,undefined);assert.equal(d.q.yieldPrompt,undefined);
 console.log(JSON.stringify({tile:[f.i,f.j],route:b.q.route,clearanceHeld:b.q.x,quiet:true,renderedCueBefore:b.r?.yieldPrompt,renderedCueAfter:d.r?.yieldPrompt}));
});
for(const f of picked)test('actual accepted ambient body must not keep stale cue when its upstream contact ended '+f.car.route,()=>{
 const {b,c,d}=doEpisode(f);assert.ok(b.r&&c.r&&d.r,'same accepted rendered identity');
 assert.equal(c.r.yieldPrompt,undefined);assert.equal(d.r.yieldPrompt,undefined);
 assert.equal(c.r.x,b.r.x);assert.equal(d.r.x,c.r.x);assert.ok(d.r.brake);
});
test('same signed ordinary road blockage does not claim zebra priority or penetrate the foot',()=>{
 const f=picked[0],foot={...f.foot,x:f.roadX,roadPlace:pedestrianRoadPlace(f.tile,f.roadX,f.foot.y)};
 const hull=body(f.car),car={...f.car,x:foot.x-hull.halfLength-8.25-30-3},C=createRoadClearance();
 const a=C([car],null,1000,body,null,world)[0];let b;
 for(let i=1;i<=40;i++){b=C([moveCar(car,a.x+30+i)],foot,1000+i*200,body,null,world)[0];assert.notEqual(b.yieldPrompt,'您先过');assert.ok(b.x+hull.halfLength+foot.halfLength<=foot.x+.2)}
});

for(const f of picked)test('same active original zebra foot still yields during nominal red retraction '+f.car.route,()=>{
 const {b,c,d}=doEpisode(f,true);assert.equal(c.q.yieldPrompt,'您先过');assert.equal(c.r.yieldPrompt,'您先过');
 assert.equal(c.q.x,b.q.x);assert.equal(c.r.x,b.r.x);assert.equal(d.q.x,c.q.x);assert.equal(d.r.x,c.r.x);
 assert.equal(d.q.yieldPrompt,undefined,'original 2.2 second courtesy naturally expires');assert.equal(d.r.yieldPrompt,undefined);
});
test('unrelated same-category pedestrian far away cannot keep a stale prior cue',()=>{const f=picked[2],{c,d}=doEpisode(f,'far');assert.equal(c.q.yieldPrompt,undefined);assert.equal(d.q.yieldPrompt,undefined);assert.equal(c.r.yieldPrompt,undefined)});
