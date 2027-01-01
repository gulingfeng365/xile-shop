import test from 'node:test';
import assert from 'node:assert/strict';
import {Interest,Neighbours,band,countVisible,regionalView,sameView,subscriptions,validView} from '../src/interest.mjs';
import {member,isolated,testMap} from '../fixtures/connection.mjs';

const metre=testMap.metre;
const viewer=member('self',{x:6000,y:6100});
const person=(alias,m=1,patch={})=>member(alias,{x:viewer.x+m*metre,y:viewer.y,owner:1,...patch});
const visible=(v,p)=>p.allowed&&!p.occluded;
const priority=(v,p)=>!!p.critical;
const interest=(maxDetail=192)=>new Interest({metre,visible,priority,maxDetail});
const list=rows=>new Map(rows.map(p=>[p.alias,p]));
const fixture=(n,alt={})=>Array.from({length:n},(_,i)=>person('p'+i,(i%130)/4,{y:viewer.y+(i%12)*12,...alt}));
const sorted=view=>[...view.keys()].sort();
test('R849 metre bands, hysteresis, moved and unchanged deltas, no detail past 200 metres',()=>{
 const a=interest(),people=list([viewer,...[5,20,40,120,200,200.1].map((d,i)=>person('a'+i,d))]);
 const first=a.project(viewer,people,0);
 assert.deepEqual([...first.values()].map(p=>p.tier),[0,1,2,3,3]);
 assert.ok([...first.values()].every(validView));assert.equal(countVisible(first),5);
 assert.equal(band(10.3,0),0);assert.equal(band(9.8,1),1);
 assert.equal(band(80.7,2),2);assert.equal(band(200.01,3),4);
 const changed=people.get('a1');changed.x+=1;
 const waiting=a.project(viewer,people,90);
 assert.ok(sameView(first.get('a1'),waiting.get('a1')));
 assert.ok(!sameView(waiting.get('a1'),a.project(viewer,people,100).get('a1')));
 assert.ok(sameView(a.project(viewer,people,500).get('a1'),a.project(viewer,people,1000).get('a1')));
});
test('100, 300, 500 and 1000 in range, no magic 64, priority, deterministic under shuffling and exact counts',()=>{
 for(const n of [100,300,500,1000]){
  const people=fixture(n);
  people[n-1].x=viewer.x+79*metre;people[n-1].critical=true;
  const view=interest(),normal=view.project(viewer,list(people),0);
  assert.equal(countVisible(normal),n);
  assert.equal(normal.get('p'+(n-1)).tier,0);
  assert.equal([...normal.values()].filter(q=>q.kind!=='density').length,Math.min(n,193));
  const shuffled=interest().project(viewer,list(people.reverse()),0);
  assert.deepEqual(sorted(normal),sorted(shuffled));
  const busy=view.project(viewer,list(people),10,{detailBudget:20,slow:true});
  assert.equal(countVisible(busy),n);assert.equal(busy.get('p'+(n-1)).tier,0);
  for(const p of people)p.allowed=false;
  assert.equal(view.project(viewer,list(people),11).size,0);assert.equal(view.cache.size,0);
  assert.equal(view.aggregates.size,0);
 }
});
test('promote and demote with remainders, forbid cross-team, cross-floor, private and occluded projections',()=>{
 const a=interest(),q=person('q',100,{team:'private',avatar:{outfit:1,age:21},sidearm:{model:'tool',rounds:13}});
 const actors=list([q,person('house',1,{room:'house:2'}),person('blind',2,{occluded:true,critical:true}),
  person('other',1,{world:'else'}),person('denied',3,{allowed:false}),person('beyond',201,{critical:true})]);
 for(let i=0;i<200;i++){
  q.x=viewer.x+(i%2?5:100)*metre;
  const view=a.project(viewer,actors,i*10);
  assert.equal(countVisible(view),1);assert.equal(view.has('q'),!!(i%2));
  assert.doesNotMatch(JSON.stringify([...view.values()]),/private|lease-|room|blind|other|rounds|age/);
 }
 q.allowed=false;
 assert.equal(a.project(viewer,actors,2000).size,0);
});
test('neighbour scopes, exact room, delta gap, expiry, duplicate ownership and handoff watermark',()=>{
 const m=new Neighbours(testMap);
 const {open}=m.watch(viewer);
 assert.ok(open.length>1&&open.length<=9);
 const s=open.find(x=>x.key==='world63@trial|0,0'),d=open.find(x=>x.key==='world63@trial|1,0');
 const full=(p,n=1)=>({number:n,base:0,up:p?[p]:[],remove:[],full:true,expires:4000});
 const near=person('a',2),crossed=person('a',10,{owner:2});
 assert.ok(m.apply(s,full(near),0));
 assert.equal(m.apply(d,full(near),1),false);
 assert.ok(m.apply(d,full(crossed),2));assert.equal(m.read(3).get('a').owner,2);
 assert.ok(m.apply(d,full(null,2),4));assert.equal(m.read(5).size,0,'old owner cannot resurrect');
 assert.equal(m.apply(s,{...full(near,3),full:false,base:2},6),false);
 assert.equal(m.read(7).size,0);
 assert.equal(m.apply(s,full(near),8),false);
 assert.ok(m.apply(s,full(person('b',2),4),9));
 assert.equal(m.read(4000).size,0);
 const room={...viewer,room:'building:2',x:80,y:160};
 assert.equal(m.watch(room).open.length,1);
 assert.deepEqual([...subscriptions(room,testMap)],['world63@trial|building:2']);
 assert.equal(m.apply(s,full(near,5),0),false);
 m.clear();assert.equal(m.sources.size,0);assert.equal(m.watermark.size,0);
});
test('regional projection sends explicit removals with no duplicate rendering on visibility changes',()=>{
 const on=new Map(),v=member('v',{x:2000,y:3000});
 for(const p of fixture(300))on.set(p.alias,{...p,x:v.x+500,y:v.y+240});
 const opts=regionalView({bounds:testMap,visible,priority,neighbours:()=>on});
 const r=isolated(v,opts),c=r.join(v);
 assert.equal(countVisible(c.views),300);
 const n=c.number;
 r.advance(1000);r.region.broadcast();assert.equal(c.number,n);
 on.clear();r.region.broadcast();
 assert.equal(c.views.size,0);assert.ok(c.wire.frames.at(-1).remove.length>64);
});

// Regression definitions for the original source; not official game acceptance.
// A retained display must never keep the pre-handoff alias pose/vehicle.
test('same alias owner or vehicle transition invalidates cosmetic detail cadence immediately',()=>{
 const a=interest(),old=person('q',5,{avatar:{outfit:1}}),rows=list([old]);
 const first=a.project(viewer,rows,0);assert.equal(first.get('q').vehicle,false);
 const next={...old,owner:2,life:2,handle:'new-lease',vehicle:true,canRide:true,x:old.x+12,angle:0,style:'compact',avatar:{outfit:2}};
 rows.set('q',next);const changed=a.project(viewer,rows,1).get('q');
 assert.equal(changed.x,next.x);assert.equal(changed.vehicle,true);assert.equal(changed.outfit,2);
 assert.equal(Object.hasOwn(changed,'handle'),false);assert.equal(Object.hasOwn(changed,'owner'),false);
 const foot={...next,vehicle:false,x:next.x+5};rows.set('q',foot);
 const walked=a.project(viewer,rows,2).get('q');assert.equal(walked.vehicle,false);assert.equal(walked.x,foot.x);
});

// PublicFloor must be active here, not Plaza's live detail reads.
// All actors are within its common 200 m audience; the target alone owns
// its old 10 m density cell and crosses into another while sending.
function denseSweep(){
 const v=member('dense-v',{x:2000,y:3000});
 const opts=regionalView({bounds:testMap,publicStreet:{admit:p=>p.allowed===true,contacts:()=>[]},maxDetail:0});
 const prepare=opts.project.prepare;
 let prepares=0;
 opts.project.prepare=members=>{
  const batch=prepare(members);prepares++;
  assert.equal(batch.public,true,'must exercise shared public density');
  return batch;
 };
 const r=isolated(v,opts),first=r.join(v),next=r.join(member('dense-next',{x:2010,y:3000}));
 const target=r.join(member('dense-target',{x:2390,y:3000}));
 for(let n=0;n<190;n++)r.join(member('dense-'+n,{x:2020,y:3010}));
 return {r,first,next,target,prepares:()=>prepares};
}
function onFirstSend(first,update){
 const captured=first.wire.send;
 let changed=false;
 first.wire.send=data=>{
  captured(data);
  if(!changed){changed=true;update()}
 };
 return ()=>changed;
}
function checkMoved(next){
 assert.equal(countVisible(next.views),192);
 assert.equal(next.views.has('rt-density.9.12'),false,'old cell must not retain the target');
 assert.equal(next.views.get('rt-density.10.12')?.count,1,'new cell must count the target once');
 assert.equal(next.views.get('rt-density.8.12')?.count,191);
}
test('synchronous owner update crossing a public density cell rebuilds shared geometry once',()=>{
 const {r,first,next,target,prepares}=denseSweep();
 let confirmed=false;
 const changed=onFirstSend(first,()=>{
  confirmed=r.region.confirm(target,{...target.actor,version:target.actor.version+1,x:2410});
 });
 r.region.broadcast();
 assert.ok(changed()&&confirmed);
 checkMoved(next);
 assert.equal(prepares(),2,'only rebuild on actual projection mutation');
});
test('same-size replacement during a public density sweep removes the old occupant and counts only the successor',()=>{
 const {r,first,next,target,prepares}=denseSweep();
 const oldSize=r.region.members.size;
 let successor;
 const changed=onFirstSend(first,()=>{
  successor=r.join({...target.actor,owner:2,life:2,handle:'dense-new-lease',x:2410});
 });
 r.region.broadcast();
 assert.ok(changed()&&target.closed&&successor?.ready);
 assert.equal(r.region.members.size,oldSize);
 assert.equal(r.region.members.get(target.actor.alias),successor);
 checkMoved(next);
 assert.equal(prepares(),2);
});
test('direct owner pose hook invalidates public density without a grant replacement',()=>{
 const {r,first,next,target,prepares}=denseSweep();
 const changed=onFirstSend(first,()=>{
  target.actor={...target.actor,x:2410,vx:1,vy:0};
  target.invalidateProjection();
 });
 r.region.broadcast();
 assert.ok(changed());
 checkMoved(next);
 assert.equal(next.views.get('rt-density.10.12').vx,1);
 assert.equal(prepares(),2);
});
