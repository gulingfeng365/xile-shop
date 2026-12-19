// R137 on a different real road: prove existing temperament and distinguish audible from painted cues.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,layout,streetZebraOffset} from '../../site/city2d-streets.js';
import {flows,createRoadClearance,junctionTraffic,responseTraffic,ordinaryApproachGuard,drawTraffic,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';
import {installation,instruction} from '../../site/city2d-junction.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const tile=world.at(7894200,8347204),{cx}=layout(tile),y=8347204;
const tiles=[-2,-1,0,1,2].map(d=>world.at(tile.x+420+d*840,y)),nodes=tiles.map(installation);
const footP=u=>({kind:'pedestrian',x:tile.x+u,y,c:1,s:0,halfLength:7,halfWidth:7,level:'surface',roadPlace:pedestrianRoadPlace(tile,tile.x+u,y)});
const zebra=footP(cx+streetZebraOffset),road=footP(cx+streetZebraOffset-30);
const footprint=v=>({...roadVehicleFootprint(v),level:'surface'});
function drawWords(a){const noop=()=>{},ctx=new Proxy({words:[],orbit:0,fillText(s){this.words.push(s)},createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop});drawTraffic(ctx,[a],0);return ctx.words;}
function replay(start,foot,wanted){
 const solid=foot?[foot]:[],anchor=foot??zebra;
 const clear=createRoadClearance(),queue=junctionTraffic(),motion=createAmbientMotion(),e=[];
 for(let p=start;p<=start+22000;p+=100){
  const rules=new Map(nodes.flatMap((node,i)=>node?.signal?[[tiles[i],{node,...instruction(node,p*50)}]]:[]));
  const flowsNow=tiles.flatMap(t=>flows(t,p,undefined));
  const schedule=responseTraffic(queue(flowsNow,rules,p,world),[],[]);
  const selected=clear(schedule,solid,p,footprint,null,world);
  const actors=motion(selected,p,{world,footprint,solid,canAdvance:ordinaryApproachGuard(rules),isVisible:v=>Math.abs(v.x-anchor.x)<500&&Math.abs(v.y-anchor.y)<350});
  for(const a of actors.filter(a=>a.route===wanted&&!a.bus&&a.axis===0&&a.d===-1&&Math.abs(a.x-anchor.x)<155)){
   const words=drawWords(a).filter(s=>s==='您先过'||s==='请让一下');
   e.push([a.route,p,a.x,a.y,a.brake,words,!!foot&&stationaryRoadOverlap(foot,footprint(a)),selected.find(b=>b.route===a.route)?.yieldPrompt]);
  }
 }
 return e;
}


const impatient='h11593/9427/-1',quiet='h11593/9429/-1';
const words=f=>f.filter(v=>v[5].length);
test('two real drivers stay different on the same road, and both give priority to the real crosswalk',()=>{
 assert.equal(tile.key,241489994);
 assert.deepEqual([zebra.x,road.x,zebra.y,zebra.roadPlace,road.roadPlace],[7893994,7893964,8347204,'zebra','road']);
 const i=replay(290000,road,impatient),q=replay(310000,road,quiet);
 assert.equal(i.find(f=>f[4])[1],298100);
 assert.deepEqual(words(i)[0].slice(0,2),[impatient,304100]);
 assert.deepEqual([...new Set(words(i).flatMap(f=>f[5]))],['请让一下']);
 assert.equal(words(i).at(-1)[1],306000);
 assert.deepEqual(words(q),[]);
 assert.equal(q.find(f=>f[4])[1],316200);assert.equal(q.at(-1)[1],332000);
 const iz=replay(290000,zebra,impatient),qz=replay(310000,zebra,quiet);
 assert.deepEqual(words(iz)[0].slice(1,2),[297800]);assert.deepEqual(words(qz)[0].slice(1,2),[317800]);
 for(const f of [iz,qz])assert.deepEqual([...new Set(words(f).flatMap(f=>f[5]))],['您先过']);
 assert.ok([...i,...q,...iz,...qz].every(f=>!f[6]));
 assert.ok([...words(i),...words(iz),...words(qz)].every(f=>f[4]));
});
test('ordinary driver cue dispatch is visual only; the only linked horn requires player driving',()=>{
 const t=readFileSync(new URL('../../site/city2d-traffic.js',import.meta.url),'utf8');
 const m=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 assert.match(t,/fillText\(a\.yieldPrompt/);
 assert.doesNotMatch(t,/AudioContext|\bhonk\s*\(/);
 assert.match(m,/function honk\(\)\{\s*if\(!car\|\|performance\.now\(\)<honkUntil\)return;/);
 assert.match(m,/if\(e\.code==='KeyH'\)honk\(\)/);
 assert.match(m,/\$\('horn'\)\.onclick=honk/);
});
