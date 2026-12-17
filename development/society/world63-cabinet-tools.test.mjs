import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';

test('official civic camera loan is private, bounded, replay safe and returnable at the same cabinet',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const base='https://cabinet-loopback-test.invalid',api='/api/world/world63/society';
 const env=sandbox(),now=1802479753842;
 const clock={worldMs:now,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const a=await guest(env.db),b=await guest(env.db),unadmitted=await guest(env.db);
 const app=world63OwnerEntry([]);
 for(const x of [a,b])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(x.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,{worldMs:now,revision:1})).ok,true);
 const send=(actor,path,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',
  headers:{Origin:base,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+actor.token},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const move=(actor,sector)=>send(actor,api+'/presence',{room:'district-0-'+sector+':1',x:166,y:236,vehicle:false});
 async function command(actor,args){
  const response=await send(actor,api,args);return {status:response.status,body:await response.json()}
 }
 const borrow={type:'counter',firm:11,choice:'borrowTool',tool:'camera',request:crypto.randomUUID()};
 try{
  const pausedBefore=env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n;
  assert.equal((await command(a,borrow)).status,409);
  assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n,pausedBefore);
  clock.paused=false;clock.rate=50;
  assert.equal((await command(unadmitted,borrow)).status,409);
  assert.equal((await move(a,5)).status,200);
  assert.notEqual((await command(a,borrow)).status,200);
  assert.equal((await move(a,11)).status,200);
  const got=await command(a,borrow);
  assert.equal(got.status,200,JSON.stringify(got.body));
  assert.equal(got.body.me.carried.tool,'camera');
  assert.equal(got.body.firms[11].loanTool,true);
  assert.equal((await command(a,borrow)).body.replay,true);
  const second=await (await send(b,api)).json();
  assert.ok(!second.me.carried);assert.equal(second.firms[11].loanTool,true);
  assert.equal((await move(b,11)).status,200);
  assert.notEqual((await command(b,{...borrow,request:crypto.randomUUID()})).status,200);
  const ticket=got.body.me.carried.ticket;
  const ret={type:'counter',firm:11,choice:'returnTool',tool:'camera',ticket,request:crypto.randomUUID()};
  assert.notEqual((await command(b,ret)).status,200);
  assert.notEqual((await command(a,{...ret,choice:'return'})).status,200);
  const restored=await command(a,ret);
  assert.equal(restored.status,200,JSON.stringify(restored.body));
  assert.ok(!restored.body.me.carried);assert.equal(restored.body.firms[11].loanTool,false);
  assert.equal(restored.body.firms[11].onShelf,got.body.firms[11].onShelf);
  assert.equal((await command(b,{...borrow,request:crypto.randomUUID()})).body.me.carried.tool,'camera');
  for(const [firm,tool] of [[5,'flute'],[0,'lantern']]){
   assert.equal((await move(a,firm)).status,200);
   const next=await command(a,{type:'counter',firm,choice:'borrowTool',tool,request:crypto.randomUUID()});
   assert.equal(next.status,200,JSON.stringify(next.body));assert.equal(next.body.me.carried.tool,tool);
   assert.equal((await command(a,{type:'counter',firm,choice:'returnTool',tool,ticket:next.body.me.carried.ticket,request:crypto.randomUUID()})).status,200);
  }
  assert.equal(env.db.prepare('SELECT COALESCE(sum(abs(delta)),0) AS delta FROM society_receipts').get().delta,0);
 }finally{env.db.close()}
});
