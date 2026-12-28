import {readFileSync} from 'node:fs';
import {signalPhase} from '../site/city2d-streets.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {surveyLine,cityRunAt} from '../site/city2d-apricot-network.js';
import {apricotLines} from '../site/city2d-apricot-lines.js';
import {stationaryRoadOverlap,roadVehicleFootprint} from '../site/city2d-traffic.js';
const plans=JSON.parse(readFileSync(process.argv[2],'utf8'));
const periods=[6300,6300,6300,6300,6300,5040,6300,6300].map(n=>n*1000);
export function timetable(plan,period,reserve=0){
 let time=0;
 const data=plan.map(({stamp,rows,travel},i)=>{
  let lag=0;
  const waits=[],windows=[];
  for(const [h,c,e,axis,key] of rows){
   const at=time+h+lag;
   let ms=0;
   while(ms<4000&&(signalPhase(at+ms-60)[axis]!==2||signalPhase(at+ms+c-h+60)[axis]!==2))ms+=10;
   if(ms===4000||c-h>1400)throw Error('no safe approach');
   if(ms)waits.push([Math.floor(h),ms]);
   lag+=ms;
   windows.push([key,time+h+lag,time+e+lag])
  }
  const duration=9000+travel+lag;
  time+=duration;
  return {stamp,waits,windows,duration}
 });
 const rest=period-time;
 if(rest<9000)throw Error('too short');
 // The return starts on the same signal phase. The small remainder before
 // the next departure is absorbed at the origin.
 const turn=Math.floor(rest/4000)*4000-reserve;
 const zones=new Map();
 for(const [i,s] of data.entries())for(const [key,a,b] of s.windows){
  const shift=i>=plan.length/2?turn:0;
  if(!zones.has(key))zones.set(key,[]);
  zones.get(key).push([a+shift,b+shift])
 }
 return {period,turn,tail:rest-turn,zones,data}
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
const mod=(a,b)=>((a%b)+b)%b;
const w=region(simulate(0)),cache=new Map();
w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const dt=50;
const samples=[];
const tables=plans.map((p,i)=>{
 for(let n=0;n<=100000;n+=4000){
  const s=timetable(p,periods[i],n);
  if(s.turn<8000)break;
  let safe=true;
  for(const windows of s.zones.values())for(const [x,y] of windows)for(const [u,v] of windows){
   if(x>=u)continue;
   const shift=Math.round((u-x)/1260000)*1260000;
   if(shift&&x+shift<v+200&&y+shift>u-200)safe=false
  }
  if(!safe)continue;
 const work=surveyLine(w,apricotLines[i],cache,{offset:0,period:s.period,turn:s.turn,tail:s.tail,runs:s.data.map(({stamp,waits})=>[stamp,waits.flat()])});
 let q;do q=work.next();while(!q.done);
 if(!q.value)throw Error("invalid geometry "+i);
 const a=[];
 for(let t=dt/2;t<s.period;t+=dt){
  const b=roadVehicleFootprint(cityRunAt(q.value,t));
  b.halfLength+=12;b.halfWidth+=12;a.push(b)
 }

 for(let k=1260000/dt;k<=a.length/2;k+=1260000/dt){
  for(let j=0;j<a.length;j++){
   const u=a[j],v=a[(j+k)%a.length];
   if(Math.abs(u.x-v.x)<300&&Math.abs(u.y-v.y)<300&&stationaryRoadOverlap(u,v)){safe=false;break}
  }
 }
 if(safe){console.error('tail',i,n);samples.push(a);return s}
 }
 throw Error('no rotation '+i)
});
function offsets(a,b){
 const m=1260000,out=new Set();
 for(const [key,windows] of a.zones){
  const right=b.zones.get(key);if(!right)continue;
  for(const [x,y] of windows)for(const [u,v] of right){
   for(let d=Math.ceil((u-y-200)/4000)*4000;d<v-x+200;d+=4000)out.add(mod(d,m))
  }
 }
 return {m,out}
}
const allow=tables.map((a,i)=>tables.map((b,j)=>i!==j?offsets(a,b):null));
const policy=(s,offset)=>({offset,period:s.period,turn:s.turn,tail:s.tail,runs:s.data.map(({stamp,waits})=>[stamp,waits.flat()])});
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {xuelinBus,xuelinBusAt,certifyXuelinSchedule} from '../site/city2d-xuelin-bus.js';
import {transferSpec,transferTable} from '../site/city2d-apricot-transfer.js';
import {civicFeederAt} from '../site/city2d-apricot-civic-bus.js';
const civic=transferTable(compilePhysicalBus(w,transferSpec));
const task=certifyXuelinSchedule(compilePhysicalBus(w,xuelinBus),civic);
let result;do result=task.next();while(!result.done);
if(!result.value)throw Error('transfer conflict');
const links=[t=>civicFeederAt(t,civic),t=>xuelinBusAt(t,result.value)].map(sample=>{
 const a=[];
 for(let t=dt/2;t<civic.period;t+=dt){
  const b=roadVehicleFootprint(sample(t));
  b.halfLength+=12;b.halfWidth+=12;a.push(b)
 }
 return a
});
function bodies(i,j,shift){
 const m=j<0?civic.period:allow[i][j].m,d=mod(shift,m);
 const a=samples[i],b=j<0?links[-j-1]:samples[j],n=a.length*b.length/(m/dt);
 for(let k=0;k<n;k++){
  const u=a[k%a.length],v=b[(k+d/dt)%b.length];
  if(Math.abs(u.x-v.x)<300&&Math.abs(u.y-v.y)<300&&stationaryRoadOverlap(u,v))return false
 }
 return true
}
function solve(todo,picked){
 if(!todo.length)return picked;
 const [first,...rest]=todo.sort((a,b)=>a.list.length-b.list.length);
 for(const t of first.list){
  if(Object.entries(picked).some(([j,offset])=>!bodies(first.i,+j,t-offset)))continue;
  const next=rest.map(({i,list})=>{
   const {out,m}=allow[i][first.i];
   return {i,list:list.filter(x=>!out.has(mod(x-t,m)))}
  });
  if(next.some(q=>!q.list.length))continue;
  const ans=solve(next,{...picked,[first.i]:t});if(ans)return ans
 }
}
let todo=tables.map((s,i)=>({i,list:Array.from({length:1260000/4000},(_,k)=>mod((i*39+k)*4000,s.period))}));
for(const q of todo){
 const m=civic.period,ok=new Map();
 q.list=q.list.filter(t=>{
  const d=mod(t,m);
  if(!ok.has(d))ok.set(d,bodies(q.i,-1,d)&&bodies(q.i,-2,d));
  return ok.get(d)
 });
 console.error(q.i,q.list.length)
}
for(const [i,a] of samples.entries())for(let k=1260000/dt;k<=a.length/2;k+=1260000/dt){
 for(let j=0;j<a.length;j++){
  const u=a[j],v=a[(j+k)%a.length];
  if(Math.abs(u.x-v.x)<300&&Math.abs(u.y-v.y)<300&&stationaryRoadOverlap(u,v))throw Error('fleet conflict '+i+' '+j)
 }
}
const chosen=solve(todo,{});
if(!chosen)throw Error('no timetable');
console.error(chosen);
console.log('export const apricotTiming='+JSON.stringify(tables.map((s,i)=>policy(s,chosen[i])))+';');
