import test from 'node:test';
import assert from 'node:assert/strict';
import {throughCandidates,rideGroups} from '../site/city2d-through-service.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {metre} from '../site/city2d-grid.js';

const line={city:0,number:1,hub:'测试站',name:'测试1路'};
const network=crosstown({list:[line]},new Map());
const {stops,legs}=network.book.list[0];
const half=legs.length/2,limit=3000*metre;
const point=i=>network.point(stops[i]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

for(const [direction,offset] of [['outbound',0],['return',half+1]]){
 test(direction+': a blocked nearest curb has another same-direction option',()=>{
  const p=point(offset),q=point(offset+1),to=point(offset+6);
  const from={x:p.x+.49*(q.x-p.x),y:p.y};
  const list=throughCandidates(network,from,to,limit);
  assert.equal(list[0].from,stops[offset].name);
  assert.ok(list.length<=16);
  const alt=list.find(c=>c.from===stops[offset+1].name&&c.to===stops[offset+6].name);
  assert.ok(alt);
  assert.equal(alt.lower,distance(from,q));
  assert.equal(alt.legs.length,5);
  assert.equal(rideGroups(network.book,alt.legs).length,1);
  assert.equal(network.journey(alt.line.route,alt.to).count,5);
  assert.ok(list.every((c,i)=>!i||list[i-1].lower<=c.lower));
  assert.equal(new Set(list.map(c=>c.from+'>'+c.to)).size,list.length);
  const tight=throughCandidates(network,from,to,distance(from,q)-1);
  assert.ok(tight.every(c=>c.from!==alt.from));
 });
}
test('a missing service cannot be crossed, but downstream boarding is independent',()=>{
 const from=point(0),to=point(6);
 const gap={...network,service:key=>key===legs[1].key?null:network.service(key)};
 const list=throughCandidates(gap,from,to,limit);
 assert.ok(!list.some(c=>c.from===stops[0].name&&c.to===stops[6].name));
 assert.ok(list.some(c=>c.from===stops[2].name&&c.to===stops[6].name));
});
test('no cross-terminal legs or shortcuts from a standstill',()=>{
 assert.deepEqual(throughCandidates(network,point(0),point(0),limit),[]);
 const list=throughCandidates(network,point(half-3),point(half),limit);
 assert.ok(list.length>0);
 for(const c of list){
  assert.equal(network.journey(c.line.route,c.to).count,c.legs.length);
  assert.ok(c.legs.every(l=>network.owns(l.line.route)));
 }
});

test('parallel lines sharing exact curb pairs cannot exhaust the fallback shortlist',()=>{
 const entries=Array.from({length:18},(_,i)=>{
  const p={name:'A'+i,x:i===17?300:0,y:0};
  const q={name:'B'+i,x:10000,y:0};
  const r={name:'R'+i,x:10000,y:100};
  const s={name:'S'+i,x:0,y:100};
  return {stops:[p,q,r,s],legs:[{key:'out'+i,from:p.name,to:q.name},{key:'back'+i,from:r.name,to:s.name}]};
 });
 const byName=new Map(entries.flatMap(e=>e.stops.map(s=>[s.name,e])));
 const byKey=new Map(entries.flatMap(e=>e.legs.map(l=>[l.key,l])));
 const network={point:p=>p,lookup:n=>byName.get(n),boardingStops:()=>entries.map(e=>({station:e.stops[0],distance:e.stops[0].x})),
  service:key=>{const l=byKey.get(key);return l&&{...l,line:{mode:'公交',route:key}}}};
 const result=throughCandidates(network,{x:0,y:0},{x:10000,y:0},1000);
 assert.ok(result.some(p=>p.from==='A17'),'the distinct boarding curb must survive');
 assert.equal(result.length,2);
 assert.equal(result[0].from,'A0');
 // An invalid run at the shared curb cannot suppress a valid one.
 const broken={...network,service:k=>k==='out0'?null:network.service(k)};
 const other=throughCandidates(broken,{x:0,y:0},{x:10000,y:0},1000);
 assert.equal(other[0].from,'A1');
 assert.equal(other[1].from,'A17');
});
