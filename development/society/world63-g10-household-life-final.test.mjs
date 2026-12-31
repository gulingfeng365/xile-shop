import {test} from 'node:test';import assert from 'node:assert/strict';
import {fetchFormalHouseholdEconomy as fetcher,formalHouseholdPath as api} from './world63-formal-household-economy.mjs';
import {fixture,city0,chosen} from './housing-supply/housing-supply-fixture.mjs';
const routes=[{name:'own household',path:api,options:{}},{name:'query housing',path:api+'?view=housing-supply&city=0',options:{}},{name:'header housing',path:api,options:{headers:{'X-Xile-Housing-View':'supply-v1','X-Xile-Housing-City':'0'}}}];
const failures=[{name:'same UID new generation',edit:p=>({...p,generation:p.generation+1})},{name:'same UID different CID',edit:p=>({...p,cid:'local-fixture-next-character'})},{name:'same UID dead role',edit:p=>({...p,deceased:true})},{name:'same UID deceased status',edit:p=>({...p,lifeStatus:'deceased'})},{name:'same UID death incident',edit:p=>({...p,incident:{stage:'dead'}})}];
for(const route of routes)test('actual native '+route.name+' fails closed if same UID role changes after read',async()=>{
 for(const bad of failures){
  const f=fixture();try{
   f.put('self',{...f.person,lease:{...chosen(city0,4),until:99}});const before=f.changes();
   let calls=0;
   const auth=()=>{if(++calls===2)f.put('self',bad.edit({...f.person,lease:null}));return 'self'};
   const r=await fetcher(f.request(route.path,route.options),f.env,auth);
   assert.equal(calls,2);assert.equal(r.status,404,route.name+' '+bad.name);assert.deepEqual(await r.json(),{ok:false,error:'请登录正式角色'});
   assert.equal(f.changes(),before+1,'only explicit synthetic role mutation, no endpoint write');
  }finally{f.db.close()}
 }
});
test('ordinary successful read keeps its existing DTO; final check only reads one authenticated current role',async t=>{
 const f=fixture();t.after(()=>f.db.close());
 for(const route of routes){
  const queries=[],base=f.binding.prepare;
  f.binding.prepare=function(sql){queries.push(sql);return base(sql)};
  try{
   const before=f.changes();let calls=0;
   const r=await fetcher(f.request(route.path,route.options),f.env,()=>{calls++;return 'self'});
   assert.equal(calls,2);assert.equal(r.status,200);assert.equal(f.changes(),before);
   const v=await r.json(),wire=JSON.stringify(v);assert.equal(v.ok,true);assert.equal(v.readOnly,true);
   assert.ok(!wire.includes(f.person.cid));for(const k of ['householdReadLives','householdCurrentLifeSQL','bindHouseholdReadLife','sameCurrentHouseholdReadLife'])assert.ok(!wire.includes(k));
   assert.equal(queries.length,2);assert.match(queries[1],/e\.kind='people' AND e\.entity_id=\?1/);assert.doesNotMatch(queries[1],/bank_accounts|player_homes|society_receipts|lease|homeTitle/);
  }finally{f.binding.prepare=base}
 }
});
test('unrelated world advancement with the same live role leaves the original authenticated snapshot usable',async t=>{
 const f=fixture();t.after(()=>f.db.close());const before=f.changes();let calls=0;
 const r=await fetcher(f.request(api),f.env,()=>{if(++calls===2)f.db.exec("UPDATE society_world SET version=version+1");return 'self'});
 assert.equal(r.status,200);assert.equal((await r.json()).version,20);assert.equal(f.changes(),before+1);
});
