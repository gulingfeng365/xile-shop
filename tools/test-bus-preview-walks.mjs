// Exercise the actual page generators with an isolated local street.
// No account, DOM, Worker or network is involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {throughCandidates} from '../site/city2d-through-service.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=source.indexOf('function* surveyBoardingWalk('),end=source.indexOf('function previewBusServices(',begin);
assert.ok(begin>=0&&end>begin);
const survey=runInNewContext(source.slice(begin,end)+'\nsurveyBusWalks',{findFootPath});
const from={x:96,y:96},to={x:10080,y:96};
const leg=(from,to)=>({from,to,line:{mode:'公交',route:from+'>'+to}});
function finish(iterator){
 for(let i=0;i<10000;i++){
  const step=iterator.next();
  if(step.done)return step.value;
 }
 assert.fail('survey did not finish');
}
function preview(services,points,passable){
 return finish(survey(from,to,services,k=>points[k],
  {width:12000,passable,roadway:()=>0,sliceMs:5}));
}
test('four nearby drop-offs at one blocked entrance do not hide a usable stop',()=>{
 const points={A:{x:144,y:97},B:{x:432,y:96}};
 const services=[];
 for(let i=0;i<4;i++){
  points[i]={x:to.x-i*48,y:96};
  services.push(leg('A',String(i)));
 }
 services.push(leg('B','0'));
 let rejected=0;
 const best=preview(services,points,(x,y)=>{
  if(x===144&&y===97){rejected++;return false}
  return x>=0&&y>=0;
 });
 assert.equal(best?.from,'B');
 assert.equal(best.to,'0');
 assert.equal(best.accessProof.points.at(-1)[0],432);
 assert.equal(rejected,1);
});
test('a closed exit is checked once, then a different exit may win',()=>{
 const points={X:{x:10032,y:97},Y:{x:9504,y:96}};
 const services=[];
 for(let i=0;i<4;i++){
  points[i]={x:from.x+i*48,y:96};
  services.push(leg(String(i),'X'));
 }
 services.push(leg('0','Y'));
 let rejected=0;
 const best=preview(services,points,(x,y)=>{
  if(x===10032&&y===97){rejected++;return false}
  return x>=0&&y>=0;
 });
 assert.equal(best?.to,'Y');
 assert.equal(rejected,1);
});
test('bounded work and no recycling a previous preview after the map changes',()=>{
 const services=[],points={D:to};
 for(let i=1;i<=20;i++){
  points[i]={x:96+i*48,y:96};
  services.push(leg(String(i),'D'));
 }
 let checks=0;
 assert.equal(preview(services,points,(x,y)=>{
  if(x===from.x&&y===from.y)return true;
  checks++;return false
 }),null);
 assert.ok(checks<=8);
 assert.equal(preview(services,points,()=>true)?.from,'1');
});
test('catalogue alternative survives a real walking search and keeps its legs',()=>{
 const stops=new Map();
 const n=crosstown({list:[{city:0,number:1,name:'测试',hub:'测试站'}]},stops);
 const e=n.book.list[0],p=n.point(e.stops[0]),q=n.point(e.stops[1]),z=n.point(e.stops[6]);
 const origin={x:p.x+(q.x-p.x)*.49,y:p.y};
 const candidates=throughCandidates(n,origin,z,72000);
 const best=finish(survey(origin,z,candidates,k=>n.point(stops.get(k)),{
  width:18000000,passable:(x,y)=>x>p.x+40&&y>0,roadway:()=>0
 }));
 assert.equal(best?.from,e.stops[1].name);
 assert.equal(best.to,e.stops[6].name);
 assert.equal(best.legs.length,5);
 assert.equal(best.lastWalkDistance,0);
});

test('shared-curb parallel bus lines preserve the alternative through the actual preview survey',()=>{
 const entries=Array.from({length:18},(_,i)=>{
  const a={name:'A'+i,x:i===17?432:144,y:i===17?96:97};
  const b={name:'B'+i,x:to.x,y:to.y};
  const c={name:'C'+i,x:to.x,y:200},d={name:'D'+i,x:96,y:200};
  return {stops:[a,b,c,d],legs:[{key:'out'+i,from:a.name,to:b.name},{key:'back'+i,from:c.name,to:d.name}]};
 });
 const names=new Map(entries.flatMap(e=>e.stops.map(s=>[s.name,e])));
 const keys=new Map(entries.flatMap(e=>e.legs.map(l=>[l.key,l])));
 const points=Object.fromEntries(entries.flatMap(e=>e.stops.map(s=>[s.name,s])));
 const network={point:p=>p,lookup:n=>names.get(n),boardingStops:()=>entries.map(e=>({station:e.stops[0],distance:Math.hypot(e.stops[0].x-from.x,e.stops[0].y-from.y)})),
  service:k=>{const l=keys.get(k);return l&&{...l,line:{mode:'公交',route:k}}}};
 const options=throughCandidates(network,from,to,3000);
 const best=preview(options,points,(x,y)=>x>=0&&y>=0&&!(x===144&&y===97));
 assert.equal(best?.from,'A17');
 assert.equal(best.to,'B17');
 assert.equal(best.accessProof.points.at(-1)[0],432);
 assert.equal(best.legs.length,1);
});
