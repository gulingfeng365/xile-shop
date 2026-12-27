// Disposable SQLite only. Use FARM_CANDIDATE pointing at a local test bundle.
// FARM_PUBLIC_TEST=1 checks a release candidate without synthetic pilot bindings.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';

const path=process.env.FARM_CANDIDATE;
test('two roles competing for the final seed and final purchase, reload, replay and scope isolation',{skip:!path},async t=>{
 const {default:app}=await import(pathToFileURL(path));
 const env=sandbox();t.after(()=>env.db.close());
 let now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const players=[await guest(env.db,100),await guest(env.db,100)];
 for(const a of players)await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'});
 const origin='https://farm.invalid';
 async function send(i,body,suffix='',status=200){
  const who=players[i],ctx={...env};
  if(!process.env.FARM_PUBLIC_TEST)ctx.XILE_FARM_PILOT_SHA256=createHash('sha256').update('xile-farm-v1:'+who.id).digest('hex');
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{
   headers:{origin,'content-type':'application/json','x-xile-map-mode':'national-63',cookie:'__Host-xile_session='+who.token},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),ctx);
  const data=await r.json();
  if(status)assert.equal(r.status,status,data.error);
  return {status:r.status,data};
 }
 const indices=[0,1],both=fn=>Promise.all(indices.map(fn));
 const scopes=await both(async i=>(await send(i)).data.farmAccess.scope);
 assert.ok(scopes.every(Boolean));assert.notEqual(...scopes);
 const stand=()=>both(i=>send(i,{room:'district-0-10:1',x:420,y:250},'/presence'));
 const cmd=(i,op,revision,props)=>({type:'produce',item:'南瓜',city:0,scope:scopes[i],request:crypto.randomUUID(),op,revision,...props});
 const plant=i=>cmd(i,'plant',0,{source:'farm',price:9,slot:0});
 const firm=async()=>(await readState(env.XILE_DB)).state.firms[10];
 function setStock(loose,cash){
  assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.stock',0,'$.farmSeeds',?,'$.farmProduce',json('{}'),'$.cash',?) WHERE kind='firms' AND entity_id='10'").run(loose,cash).changes,1);
 }
 const race=async orders=>{
  const out=await both(i=>send(i,orders[i],'',0));
  assert.deepEqual(out.map(x=>x.status).sort(),[200,409],JSON.stringify(out.map(x=>x.data.error)));
  const win=out.findIndex(x=>x.status===200);
  assert.ok((await send(win,orders[win])).data.replay);
  return win;
 };
 await stand();setStock(1,100);
 await send(1,plant(0),'',409);
 const winner=await race(indices.map(plant)),other=1-winner;
 assert.equal((await firm()).farmSeeds,0);
 assert.equal((await firm()).cash,109);
 assert.equal((await send(other)).data.account.deposit,100);
 assert.equal((await send(winner)).data.account.deposit,91);
 setStock(1,109);await send(other,plant(other));
 now+=40*60000;await stand();
 for(const i of indices)await send(i,cmd(i,'reap',1,{slot:0,batch:1}));
 setStock(0,15);await stand();
 const seller=await race(indices.map(i=>cmd(i,'deliver',2,{quantity:5,expected:5,price:3})));
 assert.equal((await firm()).cash,0);
 assert.equal((await firm()).farmProduce.南瓜,5);
 for(const i of indices){
  const state=(await send(i)).data;
  assert.equal(state.account.deposit,i===seller?106:91);
  assert.equal(state.me.basket.南瓜,i===seller?0:5);
  assert.deepEqual(state.me.farmBeds,{});
 }
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_receipts WHERE command LIKE '%produce%'").get().n,5);
});
