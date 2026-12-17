import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,view} from './model.mjs';
import {publicCases} from './statutes.mjs';
import {npcProperty} from './npc-property.mjs';
import {recoverObjects} from './counters.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';

const base=1700000000000,firm=5;
const at={room:'district-0-5:1',x:166,y:236,alias:'checkout-scene'};
const witness={...at,x:170,alias:'witness-scene'};
const take={type:'counter',firm,choice:'take'};
const returnToCabinet=ticket=>({type:'counter',firm,choice:'return',ticket});
const filed=(s,number)=>act(s,'witness',{type:'legal',op:'report',number},null,witness);
const counter=(s,id,a)=>act(s,id,a,null,at);
const notes=s=>publicCases(s,witness);
const file=s=>s.people.reader.armory.case.offences[0];

test('the exact original property marks an active case without erasing the finding or duplicating stock',()=>{
 const s=create(base);
 counter(s,'reader',take);
 const ticket=s.people.reader.carried.ticket,e=s.legalEvents.at(-1);
 assert.equal(s.firms[firm].onShelf,3);
 filed(s,e.number);
 counter(s,'reader',{type:'counter',firm,choice:'register',ticket});
 assert.equal(e.propertyReturnedAt,undefined);
 assert.equal(s.firms[firm].onShelf,3);
 s.now+=500;
 counter(s,'reader',returnToCabinet(ticket));
 assert.equal(s.firms[firm].onShelf,4);
 assert.equal(s.people.reader.carried,undefined);
 assert.equal(file(s).evidence,e.number);
 assert.equal(file(s).occurredAt,base);
 assert.equal(file(s).propertyReturnedAt,s.now);
 assert.equal(notes(s)[0].propertyReturned,true);
 assert.match(notes(s)[0].detail,/原物已归还/);
 assert.equal(Object.keys(s.cabinetEvidence).length,0);
 assert.throws(()=>counter(s,'reader',returnToCabinet(ticket)),/请带着原物/);
 assert.equal(s.firms[firm].onShelf,4);
});
test('a finder can restore actual ownership and a later report preserves that restored status',()=>{
 const s=create(base);
 counter(s,'reader',take);
 const ticket=s.people.reader.carried.ticket,e=s.legalEvents.at(-1);
 act(s,'reader',{type:'setDown',firm,ticket},null,at);
 const number=s.lostObjects[0].number;
 act(s,'finder',{type:'pickUp',number},null,at);
 assert.throws(()=>act(s,'someone',{type:'pickUp',number},null,at),/已被拾取/);
 s.now+=500;
 counter(s,'finder',returnToCabinet(ticket));
 assert.equal(s.firms[firm].onShelf,4);
 assert.equal(e.propertyReturnedAt,s.now);
 filed(s,e.number);
 assert.equal(file(s).propertyReturnedAt,s.now);
 assert.equal(s.people.finder.armory,undefined);
 for(const viewer of ['reader','finder','witness'])assert.equal(view(s,viewer).cabinetEvidence,undefined);
});
test('NPC return and scheduled lost-property return both enter the same idempotent restitution trail',()=>{
 for(const via of ['npc','lost-property']){
  const s=create(base);
  counter(s,'reader',take);
  const {ticket}=s.people.reader.carried,e=s.legalEvents.at(-1);
  act(s,'reader',{type:'setDown',firm,ticket},null,at);
  if(via==='npc'){
   s.lostObjects.pop(); // isolated snapshot after an NPC retrieved the actual item
   s.npcs[0].foundProperty={firm,ticket,until:base};
   assert.equal(npcProperty(s),true);
   assert.equal(npcProperty(s),false);
   assert.equal(e.propertyReturnedAt,base);
  }else{
   s.tick=s.lostObjects[0].until;
   recoverObjects(s);
   recoverObjects(s);
   assert.ok(e.propertyReturnedAt>=base);
  }
  assert.equal(s.firms[firm].onShelf,4);
  assert.equal(Object.keys(s.cabinetEvidence).length,0);
 }
});
test('formal in-memory checkout, report and exact return persist once across a repeated request',async()=>{
 const env=sandbox(),clock={worldMs:base,paused:false,rate:50},app=world63OwnerEntry({});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const route='/api/world/world63/society',url='https://world63-item-test.invalid';
 try{
  const a=await guest(env.db),b=await guest(env.db),s=create(base);
  for(const p of [a,b])act(s,p.id,{type:'shop',firm:6,price:18});
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const post=(p,command,part='')=>app.fetch(new Request(url+route+part,{
   method:'POST',headers:{Origin:url,Cookie:'__Host-xile_session='+p.token,
    'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify(command)
  }),env);
  assert.equal((await post(a,at,'/presence')).status,200);
  assert.equal((await post(b,witness,'/presence')).status,200);
  const out=await post(a,{...take,request:'cabinet-checkout-r1'});
  assert.equal(out.status,200);
  const ticket=(await out.json()).me.carried.ticket;
  assert.equal(ticket,1);
  const presence=await (await post(b,witness,'/presence')).json();
  assert.equal(presence.legalEvents.length,1);
  const record=await post(b,{type:'legal',op:'report',number:presence.legalEvents[0].number,request:'cabinet-witness-report-r1'});
  assert.equal(record.status,200);
  clock.worldMs+=500;
  const work={...returnToCabinet(ticket),request:'cabinet-return-r1'};
  assert.equal((await post(a,work)).status,200);
  const retry=await post(a,work);
  assert.equal(retry.status,200);
  assert.equal((await retry.json()).replay,true);
  const fresh=await readState(env.XILE_DB);
  assert.equal(fresh.state.firms[firm].onShelf,4);
  assert.equal(fresh.state.people[a.id].carried,undefined);
  assert.equal(fresh.state.people[a.id].armory.case.offences[0].propertyReturnedAt,clock.worldMs);
  assert.equal(fresh.version,4);
  const near=await (await post(b,witness,'/presence')).json();
  assert.deepEqual(near.legalEvents.map(e=>[e.propertyReturned,e.reported]),[[true,true]]);
 }finally{env.db.close()}
});
