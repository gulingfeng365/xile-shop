import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOfficialNotebook,fetchOfficialBackpack,officialBackpackURL} from '../site/city2d-official-backpack.js';
import {readWorld63EquipmentScope,world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';

const a='a'.repeat(64),b='b'.repeat(64);
const own={actorScope:a,items:[{id:'notes',name:'纸上旅行笔记本',quantity:1}]};
const deferred=()=>{let resolve;const promise=new Promise(fn=>{resolve=fn});return {resolve,promise}};

test('ownership must be rechecked before opening the private account journal',async()=>{
 let scope=a,eligible=true,inventory=own,reads=0;
 const n=createOfficialNotebook({identity:()=>scope,eligible:()=>eligible,load:async()=>{reads++;return inventory}});
 assert.equal(await n.use(),false);
 assert.equal(await n.hold(),true);
 assert.equal(n.current(),true);
 assert.equal(await n.use(),true);assert.equal(reads,2);
 inventory={actorScope:a,items:[]};assert.equal(await n.use(),false);assert.equal(n.current(),false);
 inventory=own;assert.equal(await n.hold(),true);
 eligible=false;assert.equal(await n.use(),false);assert.equal(n.current(),false);
 eligible=true;assert.equal(await n.hold(),true);
 scope=b;assert.equal(n.current(),false);assert.equal(await n.use(),false)
});

test('an entitlement for another live account or earlier character scope does not appear in this hand',async()=>{
 let inventory={...own,actorScope:b},scope=a;
 const n=createOfficialNotebook({identity:()=>scope,eligible:()=>true,load:async()=>inventory});
 assert.equal(await n.hold(),false);assert.equal(n.current(),false);
 inventory={items:own.items};assert.equal(await n.hold(),false);
 inventory=own;assert.equal(await n.hold(),true);
 scope=b;assert.equal(n.current(),false);
 assert.equal(await n.use(),false);
 inventory={...own,actorScope:b};assert.equal(await n.hold(),true);
 assert.equal(n.current(),true)
});

test('scope switches and hidden view reset cancel previous reads without blocking a fresh explicit take',async()=>{
 let scope=a,active;
 const old=deferred(),fresh=deferred();
 const n=createOfficialNotebook({identity:()=>scope,eligible:()=>true,load:signal=>{
  active=signal;return scope===a?old.promise:fresh.promise
 }});
 const pending=n.hold(),oldSignal=active;
 scope=b;n.reset();assert.equal(oldSignal.aborted,true);
 const latest=n.hold();
 old.resolve(own);assert.equal(await pending,false);assert.equal(n.current(),false);
 fresh.resolve({...own,actorScope:b});assert.equal(await latest,true);assert.equal(n.current(),true)
});

test('only a visibly held notebook renews ownership, shares the active read, and drops at revocation',async()=>{
 let t=0,reads=0;
 const next=deferred();
 const n=createOfficialNotebook({identity:()=>a,eligible:()=>true,now:()=>t,load:()=>++reads===1?own:next.promise});
 assert.equal(n.refreshIfDue(),null);assert.equal(reads,0);
 assert.equal(await n.hold(),true);assert.equal(n.current(),true);
 t=11999;assert.equal(n.refreshIfDue(),null);assert.equal(reads,1);
 t=12000;const renewal=n.refreshIfDue();
 assert.equal(n.refreshIfDue(),renewal);assert.equal(n.use(),renewal);assert.equal(reads,2);
 next.resolve({actorScope:a,items:[]});
 assert.equal(await renewal,false);assert.equal(n.current(),false);
 t=25000;assert.equal(n.refreshIfDue(),null);assert.equal(reads,2)
});

test('slow and failed reads cannot extend expired eligibility or resurrect the visible gear',async()=>{
 let t=0,reads=0,signal;
 const delayed=deferred();
 const n=createOfficialNotebook({identity:()=>a,eligible:()=>true,now:()=>t,load:s=>{
  signal=s;
  switch(++reads){case 1:case 3:return own;case 2:return delayed.promise;default:throw Error('session unavailable')}
 }});
 assert.equal(await n.hold(),true);
 t=12000;
 const renewal=n.refreshIfDue(),waiting=signal;
 t=17000;
 assert.equal(n.current(),false);assert.equal(n.refreshIfDue(),null);assert.equal(waiting.aborted,true);
 delayed.resolve(own);assert.equal(await renewal,false);assert.equal(n.current(),false);
 assert.equal(await n.hold(),true);assert.equal(n.current(),true);
 t+=12000;
 assert.equal(await n.refreshIfDue(),false);assert.equal(n.current(),false)
});

test('the exact-SKU read is same-origin, read-only and requires a complete single-item response',async()=>{
 let requests=0;
 const success={...own,source:'official-owned-sku',access:'read-only',truncated:false};
 const data=await fetchOfficialBackpack({sku:'notes',fetcher:async(path,options)=>{
  requests++;
  assert.equal(path,officialBackpackURL+'?sku=notes');
  assert.equal(options.credentials,'same-origin');
  assert.equal(options.method,undefined);
  return Response.json(success)
 }});
 assert.deepEqual(data,{...own,truncated:false});
 await assert.rejects(fetchOfficialBackpack({sku:'bike',fetcher:async()=>{requests++}}));
 assert.equal(requests,1);
 await assert.rejects(fetchOfficialBackpack({sku:'notes',fetcher:async()=>Response.json({...success,truncated:true})}));
 await assert.rejects(fetchOfficialBackpack({sku:'notes',fetcher:async()=>Response.json({...success,
  items:[{id:'water',name:'饮水',quantity:1}]})}));
 const legacy=await fetchOfficialBackpack({sku:'notes',fetcher:async()=>Response.json({...success,actorScope:undefined})});
 assert.equal(legacy.actorScope,null)
});

test('equipment scope requests just the authenticated profile generation and matches the map’s existing scope',async()=>{
 const epoch={request_id:'national-initial-world.formal.v1',command:'initial-national-world',world_ms:400};
 let player={kind:'object',generation_type:'integer',generation:2},queries=0;
 const db={prepare(sql){
  if(sql.includes('WITH player')){
   assert.match(sql,/e\.kind='people' AND e\.entity_id=\?1/);
   assert.match(sql,/json_each\(w\.body,'\$\.people'\) WHERE key=\?1/);
   return {bind(uid){
    assert.equal(uid,'fixture-owner');
    return {first:async()=>{queries++;return player}}
   }}
  }
  assert.match(sql,/FROM society_receipts/);
  return {first:async()=>{queries++;return epoch}}
 }};
 assert.equal(await readWorld63EquipmentScope(db,'fixture-owner'),await world63VisualReturnScope(db,'fixture-owner',{generation:2},epoch));
 assert.equal(queries,2);
 player={kind:'object',generation_type:null,generation:null};
 assert.equal(await readWorld63EquipmentScope(db,'fixture-owner'),await world63VisualReturnScope(db,'fixture-owner',{},epoch));
 for(const malformed of [
  null,{kind:null,generation_type:null,generation:null},{kind:'object',generation_type:'true',generation:1},
  {kind:'object',generation_type:'text',generation:'2'},{kind:'object',generation_type:'integer',generation:0}
 ]){
  player=malformed;
  assert.equal(await readWorld63EquipmentScope(db,'fixture-owner'),null)
 }
});
