import {pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {farmAllowed} from '../development/society/world63-farm-trade.mjs';

test('source rollout defaults off, requires server selection and a real session id',async()=>{
 for(const x of [undefined,null,0,{},false,'',' '])assert.equal(await farmAllowed({XILE_FARM_ACCESS:'formal-role-v1'},x),false);
 assert.equal(await farmAllowed({},'abc'),false);
 assert.equal(await farmAllowed({XILE_FARM_ACCESS:'formal-role-v1'},'abc'),true);
});
const file=process.env.FARM_CANDIDATE;
test('official build refuses unauthenticated, missing, stale and paused roles without financial changes',{skip:!file},async t=>{
 const {default:app}=await import(pathToFileURL(file));
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,100),pending=await guest(env.db,100);
 let paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:paused?0:50,paused});
 await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'});
 const origin='https://farm.invalid';
 async function call(who,body,suffix=''){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{
   headers:{origin,'content-type':'application/json','x-xile-map-mode':'national-63',...(who?{cookie:'__Host-xile_session='+who.token}:{})},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  return {status:r.status,data:await r.json()};
 }
 const first=(await call(a)).data;
 const scope=first.farmAccess.scope;
 assert.ok(scope&&scope===first.visualReturnScope);
 const order=()=>({type:'produce',op:'plant',city:0,item:'南瓜',slot:0,revision:0,request:crypto.randomUUID(),scope,price:9,source:'farm'});
 for(const who of [null,pending]){
  assert.equal((await call(who)).data.farmAccess,undefined);
  const result=await call(who,order());
  assert.ok([401,403,409].includes(result.status),String(result.status));
 }
 assert.equal((await call(a,{room:'district-0-10:1',x:420,y:250},'/presence')).status,200);
 paused=true;
 assert.equal((await call(a,order())).status,409);
 paused=false;
 env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE kind='people' AND entity_id=?").run(a.id);
 const fresh=(await call(a)).data.farmAccess.scope;
 assert.ok(fresh&&scope!==fresh);
 assert.equal((await call(a,order())).status,409);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_receipts WHERE command LIKE '%produce%'").get().n,0);
 assert.equal(env.db.prepare("SELECT count(*) n FROM bank_accounts WHERE deposit=100").get().n,2);
 assert.equal(env.db.prepare("SELECT count(*) n FROM society_entities WHERE kind='people' AND entity_id=?").get(pending.id).n,0);
});
