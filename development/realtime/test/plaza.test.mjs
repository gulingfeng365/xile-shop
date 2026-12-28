import test from 'node:test';
import assert from 'node:assert/strict';
import {Interest,countVisible,regionalView} from '../src/interest.mjs';
import {Plaza} from '../src/plaza.mjs';
import {member,testMap} from '../fixtures/connection.mjs';

test('local batching preserves reference views for movement, ties, slow links, hidden roles, changing floors and turnover',()=>{
 const opts={metre:24,visible:(a,b)=>!b.hidden&&a.room===b.room,activityVisible:(a,b)=>b.group===a.group,
  priority:(a,b)=>a.target===b.alias||b.protected===true,maxDetail:32};
 const sample=member('self',{x:3300,y:3300,group:3,target:'g4'});
 const a=new Interest(opts),b=new Interest(opts);
 let n=13;
 const draw=m=>(n=(Math.imul(n,1664525)+1013904223)>>>0)%m;
 const many=Array.from({length:1000},(_,i)=>({actor:member('g'+i,{
   x:900+draw(5000),y:900+draw(5000),vx:draw(3)-1,vy:draw(3)-1,
   hidden:i%7===0,protected:i%123===0,vehicle:i%12===0,seat:i%48===0?'passenger':'driver',
   group:i%5,flag:'team',room:i%23===0?'home:1':'street'})}));
 many.push({actor:sample});
 for(let i=0;i<85;i++){
  const all=new Map(many.map(c=>[c.actor.alias,c]));
  const raw=new Map(many.filter(c=>!c.closed).map(c=>[c.actor.alias,c.actor]));
  const budget={slow:i%3===1,detailBudget:[0,12,32,10,6][i%5]};
  const at=i*23;
  const expected=a.project(sample,raw,at,budget),packed=i%9?new Plaza(all,24):null;
  const observed=b.project(sample,raw,at,budget,packed);
  assert.equal(countVisible(observed),countVisible(expected));
  assert.equal(b.degraded,a.degraded);
  assert.deepEqual(observed,expected,'frame '+i);
  for(const c of many){
   const p=c.actor;
   if(i%4&&p!==sample){p.x+=draw(11)-5;p.y+=draw(11)-5}
  }
  const q=many[draw(950)];q.actor.hidden=!q.actor.hidden;
  many[draw(970)].closed=true;
  if(i%6===0)many.unshift(many.pop());
  if(i%17===2)many.splice(30,3);
  if(i===7)sample.group=4;
  if(i===34){a.reset();b.reset()}
 }
 b.reset();assert.equal(b.roster,null);assert.equal(b.bands,null);
});

test('identical slots and distance ties, priority bypass and density transitions agree for every observer',()=>{
 const actors=Array.from({length:104},(_,i)=>member('p'+i,{x:i%3*240,y:0,slot:i}));
 const members=()=>new Map(actors.map(p=>[p.alias,{actor:p}]));
 const opts={bounds:testMap,visible:()=>true,priority:(a,b)=>a.slot===(b.slot^1),maxDetail:9};
 const project=regionalView(opts).project,table=members(),normal=members();
 const plain=regionalView({...opts,batched:false}).project;
 for(const d of [0,231,239,241,1003,1620,1900,1950,2100,4900,0]){
  actors[5].x=d;
  const batch=project.prepare(table);
  for(const [id,c] of table){
   const a=project(c,table,d+5000,false,batch),b=plain(normal.get(id),normal,d+5000,false);
   assert.deepEqual(a,b);
  }
 }
 const withNeighbours=regionalView({...opts,neighbours:()=>new Map()});
 assert.equal(withNeighbours.project.prepare,undefined);
});

test('one displacement map is shared by the sweep, bands stay private and aliases never borrow a predecessor',()=>{
 const opt={metre:24,visible:()=>true,priority:(a,b)=>a.target===b.alias,maxDetail:2};
 const a=member('a',{target:'x'}),b=member('b',{target:'z'});
 const group=keys=>new Map(keys.map(k=>[k,{actor:member(k)}]));
 const first=new Plaza(group(['x','y','z']),24);
 const left=new Interest(opt),right=new Interest(opt);
 left.project(a,null,0,{},first);right.project(b,null,0,{},first);
 const changed=new Plaza(group(['z','other','x']),24);
 const mapping=changed.order(first.roster);
 assert.deepEqual([...mapping],[2,-1,0]);
 assert.equal(changed.order(first.roster),mapping);
 left.project(a,null,100,{},changed);right.project(b,null,100,{},changed);
 assert.notEqual(left.bands,right.bands);
 assert.ok(left.cache.get('x').high);assert.ok(right.cache.get('z').high);
 assert.ok(!left.cache.has('y')&&!right.cache.has('y'));
 const stable=new Plaza(group(['z','other','x']),24);
 assert.equal(stable.order(changed.roster),null);
});
