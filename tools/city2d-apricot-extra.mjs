// Counterfactual fleet only. No official vehicle IDs, seats or new service.
import {timetable,compatible} from './city2d-bus-slot.mjs';
import {candidate,loop} from './city2d-apricot-grid.mjs';
const offsets=new Map([[1,190000],[2,34000],[3,110000],[4,246000],[5,58000],[7,146000],[8,14000]]);
const order=[2,8,1,7,3,4,5];
const duration=n=>n===2?loop/4:loop/2;

export function extraFleet(plans,search=false){
 const byNumber=new Map(plans.map(p=>[Number(/^杏花北苑 ([1-8]) 路$/.exec(p.service.route.name)?.[1]),p]));
 if(plans.length!==8||![6,...order].every(n=>byNumber.has(n)))throw Error('missing or duplicate line');
 function assign(n,offset,index=1){
  const plan=byNumber.get(n);
  const route={...plan.service.route,key:'simulation/'+n+'/'+index};
  const q=timetable({...plan,service:{...plan.service,route}},duration(n),offset);
  return q&&q.extra>=3500?q:null
 }
 const pair=[assign(6,2000),assign(6,134000,2)];
 if(pair.some(q=>!q)||!compatible(...pair))throw Error('incompatible pair');
 const original=search?candidate(plans):[];
 const options=order.map(n=>{
  const preferred=search?original.find(q=>q.name===byNumber.get(n).service.route.name).offset:offsets.get(n);
  const list=[];
  // Search the original phase modulo one signal cycle, not every possible timetable.
  for(let shift=0;shift<(search?duration(n):1);shift+=4000){
   const q=assign(n,(preferred+shift)%duration(n));
   if(q&&pair.every(g=>compatible(q,g)))list.push(q)
  }
  return list
 });
 function solve(left,group){
  if(!left.length)return group;
  const [first,...rest]=left.sort((a,b)=>a.length-b.length);
  for(const q of first){
   const next=rest.map(a=>a.filter(v=>compatible(q,v)));
   if(next.some(a=>!a.length))continue;
   const result=solve(next,[...group,q]);
   if(result)return result
  }
 }
 const fleet=solve(options,pair);
 if(!fleet)throw Error('no nine-vehicle candidate');
 return fleet
}
