// R136 ordinary countercheck; do not change traffic or courtesy logic.
import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,layout,streetZebraOffset} from '../../site/city2d-streets.js';
import {flows,createRoadClearance,junctionTraffic,responseTraffic,ordinaryApproachGuard,drawTraffic,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';
import {installation,instruction} from '../../site/city2d-junction.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const tile=world.at(7845070,8346716),{cx}=layout(tile),y=8346716;
const tiles=[-2,-1,0,1,2].map(d=>world.at(tile.x+420+d*840,y)),nodes=tiles.map(installation);
const footP=u=>({kind:'pedestrian',x:tile.x+u,y,c:1,s:0,halfLength:7,halfWidth:7,level:'surface',roadPlace:pedestrianRoadPlace(tile,tile.x+u,y)});
const zebra=footP(cx-streetZebraOffset),road=footP(cx-streetZebraOffset+30);
const footprint=v=>({...roadVehicleFootprint(v),level:'surface'});
function drawWords(a){const noop=()=>{},ctx=new Proxy({words:[],orbit:0,fillText(s){this.words.push(s)},createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop});drawTraffic(ctx,[a],0);return ctx.words;}
function replay(start,foot,wanted){
 const solid=foot?[foot]:[],anchor=foot??zebra;
 const clear=createRoadClearance(),queue=junctionTraffic(),motion=createAmbientMotion(),e=[];
 for(let p=start;p<=start+12500;p+=100){
  const rules=new Map(nodes.flatMap((node,i)=>node?.signal?[[tiles[i],{node,...instruction(node,p*50)}]]:[]));
  const flowsNow=tiles.flatMap(t=>flows(t,p,undefined));
  const schedule=responseTraffic(queue(flowsNow,rules,p,world),[],[]);
  const selected=clear(schedule,solid,p,footprint,null,world);
  const actors=motion(selected,p,{world,footprint,solid,canAdvance:ordinaryApproachGuard(rules),isVisible:v=>Math.abs(v.x-anchor.x)<500&&Math.abs(v.y-anchor.y)<350});
  for(const a of actors.filter(a=>a.route===wanted)){
   const words=drawWords(a);
   e.push([p,a.x,a.y,a.brake,words,!!foot&&stationaryRoadOverlap(foot,footprint(a)),selected.find(b=>b.route===a.route)?.yieldPrompt]);
  }
 }
 return e;
}
const start=4000,id='h11592/9338/1';
test('same real street sedan brakes at both feet placements, with different painted reactions',t=>{
 assert.equal(tile.key,241469107);
 assert.deepEqual([zebra.x,zebra.y,zebra.roadPlace],[7845074,8346716,'zebra']);
 assert.deepEqual([road.x,road.y,road.roadPlace],[7845104,8346716,'road']);
 assert.equal(flows(world.at(7844696,8346716),start,undefined).find(a=>a.route===id)?.bus,false);
 const zz=replay(start,zebra,id),rr=replay(start,road,id);
 const painted=trace=>trace.filter(f=>f[4].length);
 assert.deepEqual([...new Set(painted(zz).flatMap(f=>f[4]))],['您先过']);
 assert.deepEqual([...new Set(painted(rr).flatMap(f=>f[4]))],['请让一下']);
 const [yieldAt,yieldX,_,yieldBrake,___,yieldOverlap]=painted(zz)[0];
 const [askAt,askX,__,askBrake,____,askOverlap]=painted(rr)[0];
 assert.equal(yieldAt,7700);
 assert.equal(askAt,14000);
 assert.ok(yieldBrake&&askBrake&&!yieldOverlap&&!askOverlap);
 assert.ok(zz.concat(rr).every(f=>f[2]===zebra.y&&!f[5]));
 assert.ok(yieldX<zebra.x&&askX<road.x);
 t.diagnostic(JSON.stringify({tile:tile.key,id,zebra:{at:yieldAt,x:yieldX},road:{at:askAt,x:askX}}));
});
test('same signal and no local feet do not produce a courtesy or unblock request',()=>{
 const zz=replay(start,null,id);
 assert.ok(zz.length>80);
 assert.ok(zz.every(f=>!f[4].length));
});
