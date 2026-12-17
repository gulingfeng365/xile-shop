import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {region,simulate,originY,width,column,row} from '../site/city2d-region.js';
import {streetStops} from '../site/city2d-geometry.js';
import {roadCenter,onRoad} from '../site/city2d-streets.js';
import {expand} from '../site/city2d-roam.js';
import {stops,lines} from '../site/city2d-transit.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const W=[-1,0],E=[1,0],N=[0,-1],S=[0,1];
const line=lines.find(q=>q.name==='杏花北苑社区接驳'),[a,b]=line.path.map(n=>stops.get(n));
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const now=performance.now();
const loI=Math.min(a.i,b.i)-4,hiI=Math.max(a.i,b.i)+4;
const loJ=Math.min(a.j,b.j)-5,hiJ=Math.max(a.j,b.j)+5;
const ti=(i,j)=>world.at(i*width,originY(j));
const cy=j=>{const t=ti(loI,j);return t&&t.y+t.dy+280};
const cx=(i,y)=>{const t=world.at(i*width+420,y);return t&&i*width+roadCenter(t,y-t.y)};
const loc=(i,j)=>{const y=cy(j);return [cx(i,y),y]};
const edge=(i,j,k,l)=>{
 const [a,b]=loc(i,j),[c,d]=loc(k,l);
 if(![a,b,c,d].every(Number.isFinite))return false;
 const count=Math.ceil(Math.hypot(c-a,d-b)/36);
 for(let t=0;t<=count;t++){
  const f=t/count,y=b+(d-b)*f,x=i===k?cx(i,y):a+(c-a)*f;
  const tile=world.at(x,y);
  if(!tile||!onRoad(tile,x,y))return false;
 }
 return true;
};
const visited=new Set([a.i+':'+a.j]),q=[[a.i,a.j,0]];
let topologicalDistance=null,numEdges=0;
for(let p=0;p<q.length;p++){
 const [i,j,n]=q[p];
 if(i===b.i&&j===b.j){topologicalDistance=n;break}
 for(const [x,y] of [E,W,N,S]){
  const k=i+x,l=j+y,key=k+':'+l;
  if(k<loI||k>hiI||l<loJ||l>hiJ||visited.has(key)||!edge(i,j,k,l))continue;
  visited.add(key);q.push([k,l,n+1]);numEdges++;
 }
}
const topoMs=Math.round(performance.now()-now),runs=[];
let qualified=null;
const variants=[[-1,1,-1],[-1,1,1],[-2,2,-2],[-2,2,2],[-3,2,-2],[-2,3,2],
 [-3,3,-3],[-3,3,3],[-4,3,-4],[-3,4,4],[-1,1,0],[-2,2,0]];
for(const [back,over,offset] of variants){
 const west=Math.min(a.i,b.i)+back,east=Math.max(a.i,b.i)+over;
 const j=offset<0?Math.min(a.j,b.j)+offset:offset>0?Math.max(a.j,b.j)+offset:Math.floor((a.j+b.j)/2);
 const turns=(p,t)=>[[west,p.j,W,j<p.j?N:S],[west,j,j<p.j?N:S,E],[east,j,E,t.j>j?S:N],[east,t.j,t.j>j?S:N,W]];
 const spec={key:'city-physical-bus:apricot-civic-feeder',name:line.name,mode:line.mode,color:line.color,stops:[a,b],
  bounds:{west:(west-1)*width,east:(east+2)*width,north:originY(Math.min(j,a.j,b.j)-1),south:originY(Math.max(j,a.j,b.j)+2)},
  turns:[turns(a,b),turns(b,a)]};
 const start=performance.now(),route=compilePhysicalBus(world,spec);
 runs.push({west,east,j,ms:Math.round(performance.now()-start),ok:!!route});
 if(route){
  const segments=route.legs.map(l=>{
   let before=null,tiles=[];
   for(const xy of l.poses){
    const now=[column(xy.x),row(xy.y)];
    if(!before||now[0]!==before[0]||now[1]!==before[1]){
     if(before)assert.ok(Math.abs(now[0]-before[0])+Math.abs(now[1]-before[1])<=2);
     tiles.push(now);before=now;
    }
   }
   return {tiles,positions:l.poses.length,length:Math.round(l.length),travelMs:Math.round(l.travel)}
  });
  qualified={spec,segments};break;
 }
}
console.log(JSON.stringify({topology:{grid:[hiI-loI+1,hiJ-loJ+1],topologicalDistance,visited:visited.size,numEdges,ms:topoMs},runs,qualified,
 totalMs:Math.round(performance.now()-now)}));
