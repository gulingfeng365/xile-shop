import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {streetX,streetY,contains,overlaps} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetRow} from '../site/city2d-grid.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {flows,junctionTraffic,roadVehicleFootprint,stationaryRoadOverlap,ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {installation} from '../site/city2d-junction.js';
import {onRoad} from '../site/city2d-streets.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

// Actual retained four-lane tile at the signed 9406·11562 western seam.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const original=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,original),tiles=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),key=i+','+j,q=ground.lookup(i,j);
 if(!q.changed)return q.tile;
 if(!tiles.has(key))tiles.set(key,measuredTile(ground,area,i,j));
 return tiles.get(key)
}});
const tile=world.at(streetX(9406),streetY(11562)),node=installation(tile);
const rule=(lights,mode='清空路口')=>new Map([[tile,{node,lights,mode}]]);
const key=['v9406/11562/1','v9406/11562/-1'];
const get=t=>flows(tile,t).filter(v=>key.includes(v.route));
const body=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
const pos=v=>(v.y-node.y)*v.d;
const nose=v=>{const b=body(v);return pos(v)+Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth};
test('actual native→measured seam: switching real opposing street cars to all-red never backs their queue targets',()=>{
 assert.equal(tile.fourLane,true);assert.equal(node.signal,true);assert.equal(ground.lookup(9407,11562).changed,true);
 for(const t of [520,540,560,580,600,620]){
  const input=get(t),red=junctionTraffic()(input,rule([0,0]),t,world,()=>true);
  assert.equal(input.length,2);assert.equal(red.length,2);
  for(const a of input){const b=red.find(v=>a.route===v.route);assert.ok(nose(a)<-node.bars[1]);assert.ok(pos(b)>=pos(a)-1e-7,a.route+' moved backwards '+(pos(b)-pos(a))+' at '+t)}
 }
});
test('real old-seam cars keep correct lane, stop before the painted bar and release smoothly',()=>{
 const queue=junctionTraffic(),move=createAmbientMotion(),args={world,footprint:body,isVisible:()=>true,resumeGround:()=>true};
 const initial=get(580);let prev=new Map(initial.map(v=>[v.route,v])),released=false;
 for(let n=0;n<=80;n++){
  const now=580+n*50,green=n>=25,rules=rule(green?[0,2]:[0,0],green?'南北放行':'清空路口');
  const wanted=queue(get(now),rules,now,world,()=>true),result=move(wanted,now,{...args,canAdvance:ordinaryApproachGuard(rules)});
  for(const a of initial){const b=result.find(v=>a.route===v.route),was=prev.get(a.route);assert.ok(b,'retained route '+a.route);
   assert.ok(pos(b)>=pos(was)-1e-7,'never backs a rendered car');
   if(!green)assert.ok(nose(b)<=-node.bars[1]+1e-6,'red nose crosses the painted line');
   assert.ok(onRoad(world.at(b.x,b.y),b.x,b.y),'correct physical road');
   assert.equal(Math.sign(b.x-node.x),-b.d,'right-hand direction');
   released||=green&&pos(b)>-node.bars[1]+20;
   prev.set(a.route,b)
  }
  const [a,b]=initial.map(v=>body(prev.get(v.route)));assert.equal(stationaryRoadOverlap(a,b),false)
 }
 assert.ok(released,'real ordinary road release is not a permanent wait');
});
