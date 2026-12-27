import test from 'node:test';
import assert from 'node:assert/strict';
import {flows} from '../site/city2d-traffic.js';
import {streetTop,national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {wards} from '../site/city2d-atlas.js';
const options={skip:!national};
function world(){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 return expand(w,0,()=>{})
}
function sample(w,i,j){return w.at(i*840+420,streetTop(j)+280)}
function pair(w,axis,city=0){
 const anchor=wards[city*30];
 for(let j=anchor.j-6;j<anchor.j+54;j++)for(let i=anchor.i-6;i<anchor.i+66;i++){
  const a=sample(w,i,j),b=sample(w,i+1-axis,j+axis);
  if([a,b].some(t=>!t?.key||t.dy!==160||t.lake||t.avenue||t.rural||t.network||t.busCourt||t.water||t.place?.promenade))continue;
  if(!!a.fourLane!==!!b.fourLane)return [a,b]
 }
 throw Error('missing transition '+city+'/'+axis)
}
function checkPair(tiles,axis,dt=25){
 const u=axis?'y':'x',v=axis?'x':'y',border=tiles[1][u],widths=new Set(tiles.filter(t=>t.fourLane).map(t=>t.key));
 let prev=new Map(),cross=[0,0],lost=0,born=0,dupes=0,jumps=0;
 for(let ms=0;ms<=32000;ms+=dt){
  const now=new Map();
  for(const t of tiles)for(const c of flows(t,ms,null,widths)){
   if(c.axis!==axis)continue;
   if(now.has(c.route))dupes++;
   now.set(c.route,c);
   const p=prev.get(c.route);
   if(p){
    if((c[u]>=border)!==(p[u]>=border))cross[Number(c.d>0)]++;
    if(Math.abs(c[u]-border)<110&&(Math.abs(c[v]-p[v])>dt*.62+1||Math.abs(c[u]-p[u])>dt*.85+1))jumps++;
   }else if(ms&&Math.abs(c[u]-border)<100)born++
  }
  for(const p of prev.values())if(!now.has(p.route)&&Math.abs(p[u]-border)<100)lost++;
  prev=now
 }
 return {cross,lost,born,dupes,jumps}
}
for(const axis of [0,1])test('mixed road continuity axis '+axis,options,()=>{
 const t=pair(world(),axis),r=checkPair(t,axis);
 assert.deepEqual(r,{cross:axis?[4,4]:[7,7],lost:0,born:0,dupes:0,jumps:0});
});
test('lane choice does not depend on viewport',options,()=>{
 const w=world(),a=wards[0];
 let found=0;
 for(let j=a.j-6;j<a.j+6;j++)for(let i=a.i-6;i<a.i+6;i++){
  const t=sample(w,i,j);
  if(!t.fourLane||!sample(w,i+1,j)?.fourLane)continue;
  const set=new Set([t.key,t.key+1]);
  for(let ms=0;ms<32000;ms+=120){
   const cars=s=>flows(t,ms,null,s).filter(c=>c.axis===0&&c.x-t.x>760);
   assert.deepEqual(cars(new Set()),cars(set));
  }
  found++;if(found>=4)return
 }
 assert.fail('not enough wide roads')
});

import {laneMotion} from '../site/city2d-boulevard.js';
test('no backwards creep during short coach approaches',()=>{
 for(const d of [-1,1])for(const stop of [159,330,381.5,400,418,420]){
  let last=-420;
  for(let n=0;n<1000;n++){
   const m=laneMotion(-5+n/100,0,d,false,stop);
   assert.ok(m.x>=last-1e-8);
   if(m.stopped)assert.equal(m.x,-stop);
   last=m.x
  }
 }
});
