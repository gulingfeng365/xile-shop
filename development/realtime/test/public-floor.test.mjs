import test from 'node:test';
import assert from 'node:assert/strict';
import {member,testMap as bounds} from '../fixtures/connection.mjs';
import {regionalView,validView,countVisible} from '../src/interest.mjs';

function plaza(n=1000){
 const pool=new Map();
 for(let i=0;i<n;i++){
  const p=member('a'+i,{x:1500+(i%40)*31,y:1300+Math.floor(i/40)*35,vx:i%3-1,vy:i%5===0?-1:1,
   contacts:[],privateData:'hidden',flag:'private'});
  pool.set(p.alias,{actor:p,number:3,seen:1});
 }
 const self=pool.get('a0');
 self.actor.contacts=['a0','a999','a900','a900','absent'];
 const publicStreet={admit:p=>p.allowed===true,contacts:p=>p.contacts};
 const v=regionalView({bounds,publicStreet,maxDetail:6});
 return {pool,self,v,publicStreet};
}

test('one thousand public peers subtract self and direct interactions exactly from every density cell',t=>{
 const {pool,self,v}=plaza();
 const batch=v.project.prepare(pool);
 assert.equal(batch.public,true);
 const start=performance.now();
 let exact=0;
 for(const c of pool.values()){
  const view=v.project(c,pool,10,false,batch);
  if(countVisible(view)===999)exact++;
  assert.ok(!view.has(c.actor.alias));
  if(c!==self)continue;
  assert.ok(view.has('a999')&&view.has('a900')&&view.has('a1'));
  assert.ok([...view.values()].every(validView));
  assert.doesNotMatch(JSON.stringify([...view.values()]),/private|hidden/);
  const expected=new Map();
  for(const [alias,{actor:p}] of pool)if(c.actor.alias!==alias&&!view.has(alias)){
   const id='rt-density.'+Math.floor(p.x/240)+'.'+Math.floor(p.y/240);
   const q=expected.get(id)||{count:0,vx:0,vy:0};
   q.vx+=p.vx;q.vy+=p.vy;q.count++;expected.set(id,q);
  }
  assert.equal(expected.size+8,view.size);
  for(const [id,q] of expected){
   const p=view.get(id);
   assert.deepEqual([p.count,p.vx,p.vy],[q.count,Math.sign(q.vx),Math.sign(q.vy)]);
  }
 }
 assert.equal(exact,1000);t.diagnostic('1000 projections '+(performance.now()-start).toFixed(1)+'ms');
 const dropped=pool.get('a999');dropped.closed=true;pool.delete('a999');
 const after=v.project(self,pool,11,false,batch);
 assert.equal(countVisible(after),998);assert.equal(after.has('a999'),false);
});
test('personal rules, private venues, same-trip riders, distant or hidden actors cannot use public sums',()=>{
 const {publicStreet}=plaza(200);
 for(const opts of [{visible:()=>false},{priority:()=>true},{publicStreet:{}}])
  assert.throws(()=>regionalView({bounds,publicStreet,...opts}),/audience/);
 for(const bad of [{allowed:false},{epoch:'new'},{world:'elsewhere'},{room:'house:2'},
    {vehicle:true,seat:'passenger'},{x:10000}]){
  const {pool,self,v}=plaza();
  Object.assign(pool.get('a900').actor,bad);
  const batch=v.project.prepare(pool);
  assert.equal(batch.public,false);
  const after=v.project(self,pool,45,false,batch);
  assert.equal(countVisible(after),998);assert.ok(!after.has('a900'));
 }
 const {pool,self,v}=plaza();
 for(const id of ['a0','a900'])Object.assign(pool.get(id).actor,{vehicle:true,seat:'driver',trip:'one'});
 const batch=v.project.prepare(pool);
 assert.equal(batch.public,false);
 assert.equal(countVisible(v.project(self,pool,1,true,batch)),998);
});
test('contacts bypass decorative limits even when hundreds compete for the same spot',()=>{
 const {pool,self,publicStreet}=plaza();
 for(const c of pool.values())Object.assign(c.actor,{x:2000,y:2000});
 self.actor.contacts=[...pool.keys()].slice(1,101);
 const v=regionalView({bounds,publicStreet,maxDetail:0});
 const frame=v.project(self,pool,10,true,v.project.prepare(pool));
 assert.equal(countVisible(frame),999);
 assert.equal(frame.size,101);assert.equal(frame.get('rt-density.8.8').count,899);
 for(const id of self.actor.contacts)assert.equal(frame.get(id).tier,0);
});
