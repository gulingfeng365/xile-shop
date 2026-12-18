import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../site/city2d-'+file+'.js',import.meta.url),'utf8');
const strip=s=>s.replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const between=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const def=(s,name)=>s.match(new RegExp('export function '+name+'\\([\\s\\S]*?\\n}'))[0];
const geometry=read('geometry'),terminal=read('terminal');
const boundary=geometry.indexOf('\n',geometry.indexOf('const metroFixtures='));
const load=new Function([
 strip(read('rail-resume')),strip(read('g102-cabin')),strip(def(geometry,'inside')),
 strip(geometry.slice(geometry.indexOf('export const terminalAccessCounter'),boundary)),
 strip(def(geometry,'blocker')),
 "const ink='ink',teal='teal',cream='cream',sun='sun';let boxes=[];",
 "const box=(ctx,x,y,w,h,color)=>boxes.push([x,y,w,h,color]);",
 "const label=()=>{},dot=()=>{},cabinLabel=()=>{};const c=new Proxy({}, {get:()=>()=>{}});",
 strip(between(terminal,'function g102CabinScene','// Local aerial view')),
 "return {id:transitCabinLocation,blocker,paint:leg=>{boxes=[];cabinScene(c,leg,0);return boxes}};"
].join('\n'))();
const west='喜乐西站',lake='松泽湖站',east='云埠东站',through=load.id('普通铁路','K103',west,lake)+':1';
const W=789,H=326,N=W*H,index=(x,y)=>x-26+W*(y-199),start=index(420,402);
function map(room){
 const ok=new Uint8Array(N),seen=new Uint8Array(N),queue=new Int32Array(N);let head=0,tail=0;
 for(let i=0;i<N;i++)ok[i]=!load.blocker(room,26+i%W,199+Math.floor(i/W),null,true);
 assert.equal(ok[start],1);queue[tail++]=start;seen[start]=1;
 const push=i=>{if(ok[i]&&!seen[i]){queue[tail++]=i;seen[i]=1}};
 while(head<tail){
  const i=queue[head++],x=i%W;
  if(x>0)push(i-1);if(x<W-1)push(i+1);if(i>=W)push(i-W);if(i<N-W)push(i+W);
 }
 return {ok,seen,total:tail};
}
const baseline=map(through),seat=[188,274,58,57];
for(const [from,to,expected] of [[west,lake,'metro-ride-3687741046:1'],[lake,west,'metro-ride-1773283822:1']]){
 const line={mode:'普通铁路',name:'K102'},room=load.id(line.mode,line.name,from,to)+':1';
 assert.equal(room,expected);
 assert(load.paint({from,to,line}).some(b=>seat.every((v,i)=>v===b[i])));
 assert.equal(load.blocker(room,210,282,null,true),'metal');
 const next=map(room);let removed=0;
 for(let i=0;i<N;i++){
  if(next.ok[i])assert.equal(baseline.ok[i],1,'no new passable ground');
  if(baseline.seen[i]&&next.ok[i])assert.equal(next.seen[i],1,'must not cut off remaining interior');
  if(baseline.ok[i]&&!next.ok[i]){
   removed++;
   const x=26+i%W,y=199+Math.floor(i/W);
   assert(x>=seat[0]-7&&x<=seat[0]+seat[2]+7&&y>=seat[1]-7&&y<=seat[1]+seat[3]+7,'only the drawn seat clearance');
  }
 }
 assert(removed>0);
 for(let y=199;y<=524;y++)assert.equal(next.ok[index(420,y)],baseline.ok[index(420,y)],'same central passage');
}
for(const [mode,name,from,to] of [
 ['高铁','G101',west,east],['地铁','喜乐 2 号线','银杏路','喜乐市政厅'],['渡轮','南海航线','云埠码头','南湾港']
]){
 assert.equal(load.blocker(load.id(mode,name,from,to)+':1',210,282,null,true),undefined);
}
const g102=load.id('高铁','G102',west,lake)+':1';
assert.equal(load.blocker(g102,256,94,null,true),undefined);
assert.equal(load.blocker(g102,490,375,null,true),'metal');
