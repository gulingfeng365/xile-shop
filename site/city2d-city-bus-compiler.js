// Bounded geometry compiler. Catalogue membership never marks service live.
// The validated template uses two westbound curb doors and a real turnaround
// on public streets in each direction. It never reverses a north-side stop.
import {compilePhysicalBus,compiledPhysicalBusAt} from './city2d-physical-bus.js';
import {originY,width} from './city2d-region.js';
const W=[-1,0],E=[1,0],N=[0,-1],S=[0,1];
const ok=s=>s&&typeof s.name==='string'&&Number.isSafeInteger(s.i)&&Number.isSafeInteger(s.j);
const position=s=>s.i+':'+s.j;
const templates=[
 [1,1,-1],[1,1,1],[2,1,-1],[1,2,-1],[1,2,1],[2,1,1],
 [2,2,-2],[2,2,2],[3,1,-1],[1,3,1],[2,3,-2],[3,2,2]
];
export function makeBusSpecs({line,stations},limit=8){
 const [a,b]=stations??[];
 if(line?.mode!=='公交'||stations?.length!==2||!stations.every(ok)||position(a)===position(b)||
   Math.abs(a.i-b.i)>4||Math.abs(a.j-b.j)>4)return [];
 const toTurns=(first,last,east,west,j)=>{
  const up=j<first.j,down=last.j>j;
  return [[west,first.j,W,up?N:S],[west,j,up?N:S,E],[east,j,E,down?S:N],[east,last.j,down?S:N,W]];
 };
 return templates.slice(0,limit).map(([wl,el,bend])=>{
  const west=Math.min(a.i,b.i)-wl,east=Math.max(a.i,b.i)+el;
  const j=(bend<0?Math.min(a.j,b.j):Math.max(a.j,b.j))+bend;
  return {key:'city-physical-bus:'+a.city+':'+position(a)+':'+position(b),name:line.name,
   mode:'公交',color:line.color,stops:stations,
   bounds:{west:(west-1)*width,east:(east+2)*width,north:originY(Math.min(j,a.j,b.j)-1),south:originY(Math.max(j,a.j,b.j)+2)},
   turns:[toTurns(a,b,east,west,j),toTurns(b,a,east,west,j)]};
 });
}
export function compileCityBus(world,input,{attemptLimit=8}={}){
 const cap=Math.max(1,Math.min(12,Math.floor(attemptLimit)||8)),specs=makeBusSpecs(input,cap);
 if(!specs.length)return {status:'unsupported-span',attempts:0,route:null,spec:null};
 let attempts=0;
 for(const spec of specs){
  attempts++;
  const route=compilePhysicalBus(world,spec);
  if(route)return {status:'compiled',attempts,route,spec};
 }
 return {status:'unsafe-or-unconnected',attempts,route:null,spec:null};
}
export function compileCityBusQueue(world,inputs,{lineLimit=8,attemptLimit=8}={}){
 const bounded=Math.max(0,Math.min(24,Math.floor(lineLimit)||0));
 return inputs.slice(0,bounded).map(input=>({line:input.line.name,...compileCityBus(world,input,{attemptLimit})}));
}
export const generatedCityBusAt=(phase,certified)=>certified?.status==='compiled'?compiledPhysicalBusAt(phase,certified.route):null;
