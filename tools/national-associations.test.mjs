import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {create,act,view} from '../development/society/model.mjs';
import {associationView} from '../development/society/associations.mjs';
import {national} from '../site/city2d-grid.js';
import {blocker} from '../site/city2d-geometry.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {forms,services,nonprofit,marchPoint,duration,marchers,square} from '../site/city2d-associations.js';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
const test=national?run:run.skip;
const go=(s,id,op,args={},spot)=>act(s,id,{type:'association',op,...args},null,spot);
test('independent charter, cash, goods, membership, private text and distributions',()=>{
 const s=create(0);
 for(const [form] of forms.entries()){
  const city=form;
  go(s,'founder','create',{city,name:'银杏学会'+form,circle:form});
  const g=s.associations.at(-1),group=g.id;
  go(s,'reader','join',{group});
  const apply={group,form,industry:0,name:'街坊出版社'+form};
  assert.throws(()=>go(s,'reader','register',apply));
  assert.equal(go(s,'founder','register',apply),-120);
  assert.throws(()=>go(s,'founder','register',apply));
  for(const [industry,f] of services.entries()){
   const vendor=s.firms[city*12+f.sector],cash=g.cash,inventory=vendor.stock;
   assert.equal(go(s,'reader','fund',{group}),-30);
   go(s,'founder','issue',{group,industry,title:'新项目'+industry,content:'书里是一片银杏叶'});
   assert.equal(g.cash,cash+6);assert.equal(vendor.stock,inventory-1);
   const order={group,issue:g.issues[0].id,price:f.price};
   assert.throws(()=>go(s,'guest','buy',{...order,price:0.12}));
   assert.equal(associationView(s,'guest').groups.at(-1).issues[0].content,undefined);
   assert.equal(go(s,'guest','buy',order),-f.price);
   assert.equal(g.issues[0].stock,5);
   assert.equal(g.cash,cash+6+f.price);
   assert.equal(associationView(s,'guest').groups.at(-1).issues[0].content,'书里是一片银杏叶');
   assert.throws(()=>go(s,'guest','buy',order))
  }
  if(nonprofit(form))assert.throws(()=>go(s,'founder','dividend',{group}));
  else{
   const cash=g.cash;
   go(s,'founder','dividend',{group});
   assert.equal(go(s,'reader','claim',{group}),5);
   assert.throws(()=>go(s,'reader','claim',{group}));
   assert.equal(g.cash,cash-10)
  }
  go(s,'founder','transfer',{group});
  go(s,'founder','leave',{group});
  assert(associationView(s,'reader').groups.at(-1).manager)
 }
 const visible=JSON.stringify(view(s,'guest').associations);
 assert(!visible.includes('founder')&&!visible.includes('reader'))
});
test('63 actual paved routes, voluntary attendance, withdrawal, stopping and expiration',()=>{
 const s=create(0),world=expand(region(simulate(0)),0,()=>{});
 for(let city=0;city<63;city++){
  const base=square(city),spot={x:base.x+184,y:base.y,room:'street'};
  for(const kind of [0,1]){
   const args={city,kind,slogan:'增设图书馆'};
   assert.throws(()=>go(s,'a','start',args));
   go(s,'a','start',args,spot);
   const e=s.assemblies[0],event=e.id;
   assert(e.volunteers.length);
   assert(marchers(e,s.now).every(p=>p.city===city));
   for(let t=0;t<=400;t++){
    const pt=marchPoint(e,s.now+t*5000);
    for(const y of [pt.y,pt.y+9])assert(!blocker('street',pt.x,y,world,true),city+' '+y)
   }
   assert.throws(()=>go(s,'b','attend',{event},{...spot,x:0}));
   go(s,'b','attend',{event},spot);
   assert.throws(()=>go(s,'b','end',{event}));
   go(s,'b','withdraw',{event});
   if(kind)s.now+=duration;
   else go(s,'a','end',{event});
   assert.throws(()=>go(s,'b','attend',{event},spot))
  }
 }
});
test('frozen account, simultaneous legal registration and receipt replay',async()=>{
 const env=sandbox(),a=await guest(env.db);
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50});
 const send=q=>processWorld(env,a.id,{type:'association',request:crypto.randomUUID(),...q});
 const created=await send({op:'create',circle:1,name:'读书会',city:0});
 const group=created.associations.groups[0].id;
 const q={op:'register',form:0,industry:0,name:'小树出版社',group,request:crypto.randomUUID()};
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(a.id);
 await assert.rejects(send(q),/冻结/);
 env.db.exec('UPDATE bank_accounts SET frozen=0');
 const results=await Promise.all([send(q),send(q)]);
 assert(results.some(r=>r.replay));
 const last=await send(q);
 assert.equal(last.account.deposit,created.account.deposit-120);
 assert.equal(last.associations.groups[0].cash,120)
});
