import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {sample} from './worker.mjs';
import {sandbox, guest} from './preview.mjs';

function post(env, token, body, path=''){
 const origin='https://preview.invalid';
 return worker.fetch(new Request(origin+'/api/world/society'+path,{
  method:'POST',headers:{cookie:'trial_id='+token,origin,'content-type':'application/json'},
  body:JSON.stringify(body)
 }),env);
}
const order={type:'shop',firm:6,price:18,request:'clock-identity-01'};

test('pause stops commands, presence and scheduler without persisting a world', async t=>{
 const e=sandbox(); t.after(()=>e.db.close());
 const a=await guest(e.db);
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:1000,rate:0,paused:true});
 const changes=()=>e.db.prepare('SELECT total_changes() AS n').get().n;
 const before=changes();
 assert.equal((await post(e,a.token,order)).status,409);
 assert.deepEqual(await (await post(e,a.token,{room:'street',x:10,y:10},'/presence')).json(),{nearby:[],paused:true});
 await worker.scheduled({}, {...e,SOCIETY:'enabled'});
 assert.equal(changes(),before);
});

test('invalid clock payload or upstream error is unavailable, not user input or a running clock',async t=>{
 const e=sandbox(); t.after(()=>e.db.close());
 const a=await guest(e.db);
 for(const result of [
  ()=>Response.json({worldMs:1000,rate:50,paused:null}),
  ()=>Response.json({worldMs:1000,rate:50,paused:0}),
  ()=>Response.json({worldMs:1000,rate:50,paused:'false'}),
  ()=>Response.json({worldMs:1000,rate:0}),
  ()=>Response.json({worldMs:-1,rate:50}),
  ()=>Response.json({worldMs:1000,rate:50},{status:503}),
  ()=>new Response('not json'),
  ()=>{throw new TypeError('service offline')}
 ]){
  e.WORLD_CLOCK.fetch=result;
  assert.equal((await post(e,a.token,order)).status,503);
 }
 assert.equal(e.db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n,0);
});

test('50x clock already returns world time; buyer comes only from active session',async t=>{
 const e=sandbox(); t.after(()=>e.db.close());
 const a=await guest(e.db), b=await guest(e.db);
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:12345,rate:50});
 assert.deepEqual(await sample(e),{now:12345,paused:false});
 const spoof={...order,user_id:b.id,actor:b.id,worldMs:9000000};
 assert.equal((await post(e,a.token,spoof)).status,200);
 const balance=id=>e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
 assert.equal(balance(a.id),1982);
 assert.equal(balance(b.id),2000);
 const receipt=e.db.prepare('SELECT actor,world_ms FROM society_receipts WHERE request_id=?').get(order.request);
 assert.equal(receipt.actor,a.id);
 assert.equal(receipt.world_ms,12345);
 e.db.prepare('UPDATE sessions SET expires_at=? WHERE user_id=?').run('2000-01-01',a.id);
 assert.equal((await post(e,a.token,{...order,request:'expired-01'})).status,401);
 assert.equal(balance(a.id),1982);
});

test('clock regression cannot post a command or a live presence sample', async t=>{
 const e=sandbox();t.after(()=>e.db.close());
 const {token}=await guest(e.db);
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:2000,rate:50,revision:2});
 assert.equal((await post(e,token,order)).status,200);
 const changes=()=>e.db.prepare('SELECT total_changes() AS n').get().n,before=changes();
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:1999,rate:50,revision:1});
 assert.equal((await post(e,token,{...order,request:'clock-regressed'})).status,503);
 assert.equal((await post(e,token,{room:'district-0-3:1',x:400,y:120},'/presence')).status,503);
 assert.equal(changes(),before);
});
