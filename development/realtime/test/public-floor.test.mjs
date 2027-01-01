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

test('rank pruning agrees with an exhaustive ten-metre scan across movement, ties and changing interactions',()=>{
 const {pool,publicStreet}=plaza();
 let limit=0;
 const v=regionalView({bounds,publicStreet,maxDetail:24,budget:()=>({detailBudget:limit})});
 const subjects=[...pool.values()];
 const m=bounds.metre;
 for(let tick=0;tick<18;tick++){
  limit=[0,1,2,6,10,24][tick%6];
  for(let j=0;j<subjects.length;j++){
   const p=subjects[j].actor;
   p.x+=((j+tick*13)%7)-3;p.y+=((j*11+tick)%9)-4;
   p.contacts=['a'+((j+779+tick)%1000),'a2','a2','other',p.alias];
  }
  const first=subjects[0].actor;
  for(let j=1;j<=12;j++)Object.assign(subjects[j].actor,{x:first.x+24,y:first.y});
  subjects[13].actor.x=first.x+10*m;subjects[13].actor.y=first.y;
  const batch=v.project.prepare(pool);
  for(let j=0;j<subjects.length;j+=31){
   const c=subjects[j],p=c.actor,prior=c.interest?.cache;
   const direct=new Set(p.contacts.filter(key=>key!==p.alias&&pool.has(key)));
   const candidates=[];
   for(const {actor:q} of subjects){
    if(q===p||direct.has(q.alias))continue;
    const d=(q.x-p.x)**2+(q.y-p.y)**2;
    if(d<=100*m*m)candidates.push({key:q.alias,d:d*(prior?.has(q.alias) ? .95 : 1)});
   }
   candidates.sort((a,b)=>a.d-b.d||(a.key<b.key?-1:1));
   const expected=[...direct,...candidates.slice(0,limit).map(q=>q.key)];
   const observed=v.project(c,pool,tick*85,false,batch);
   assert.deepEqual([...observed.values()].filter(q=>q.tier===0).map(q=>q.alias),expected);
   assert.equal(countVisible(observed),999);
  }
 }
});

test('authorized busy streets compact only density and retain exact recipients across both thresholds',()=>{
 const {pool,self,publicStreet}=plaza();
 const coarse=regionalView({bounds,publicStreet:{...publicStreet,mergeTiles:true},maxDetail:6});
 const normal=regionalView({bounds,publicStreet,maxDetail:6});
 const reference={...self};
 const audience=[...pool],width=bounds.metre*20;
 let at=0;
 for(const [size,wide] of [[319,false],[320,true],[1000,true],[275,true],[192,true],[191,false],[300,false],[500,true]]){
  const group=new Map(audience.slice(0,size));
  const a=coarse.project(self,group,at,false,coarse.project.prepare(group));
  const b=normal.project(reference,group,at,false,normal.project.prepare(group));
  assert.equal(countVisible(a),size-1);
  const people=view=>[...view.values()].filter(row=>row.tier!==3);
  assert.deepEqual(people(a),people(b));
  const tiles=[...a.values()].filter(row=>row.tier===3);
  assert.ok(tiles.length>0&&tiles.every(t=>t.alias.startsWith('rt-density.20m.')===wide));
  if(wide){
   const want=new Map();
   for(const [key,{actor:p}] of group){
    if(p===self.actor||a.has(key))continue;
    const x=Math.floor(p.x/width),y=Math.floor(p.y/width);
    const id='rt-density.20m.'+x+'.'+y;
    const t=want.get(id)??{x:(x+.5)*width,y:(y+.5)*width,count:0,vx:0,vy:0};
    t.count++;t.vx+=Math.sign(p.vx);t.vy+=Math.sign(p.vy);
    want.set(id,t);
   }
   for(const t of tiles){
    const expected=want.get(t.alias);
    assert.deepEqual([t.count,t.x,t.y,t.vx,t.vy],[expected.count,expected.x,expected.y,Math.sign(expected.vx),Math.sign(expected.vy)]);
   }
   assert.equal(tiles.length,want.size);
   assert.ok(a.size<b.size);
  }
  at+=1000;
 }
 const batch=coarse.project.prepare(pool);
 const gone=pool.get('a900');gone.closed=true;pool.delete('a900');
 const view=coarse.project(self,pool,at,false,batch);
 assert.equal(countVisible(view),998);assert.equal(view.has('a900'),false);
 assert.ok([...view.keys()].every(name=>!name.startsWith('rt-density.20m.')));
 pool.get('a500').actor.allowed=false;
 const shaded=coarse.project.prepare(pool);
 assert.equal(shaded.public,false);
 assert.equal(countVisible(coarse.project(self,pool,at+1,false,shaded)),997);
});
