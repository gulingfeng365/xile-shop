import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';
const file=process.env.FARM_CANDIDATE;
test('packed official handler: role, scope, 4 beds, concurrency, reload and rollback',{skip:!file},async t=>{
 const {default:app}=await import(pathToFileURL(file));
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,100),b=await guest(env.db,100);
 let now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 await processWorld(env,a.id,{type:'stride',request:crypto.randomUUID(),run:false});
 await processWorld(env,b.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_FARM_PILOT_SHA256:createHash('sha256').update('xile-farm-v1:'+a.id).digest('hex')});
 const origin='https://xn--fjqs1p.shop';
 const run=async(who,body,status=200,suffix='')=>{
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{
   headers:{origin,'X-Xile-Map-Mode':'national-63','content-type':'application/json',cookie:'__Host-xile_session='+who.token},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const d=await r.json();assert.equal(r.status,status,JSON.stringify(d.error));return d;
 };
 const stand=()=>run(a,{room:'district-0-10:1',x:420,y:250},200,'/presence');
 const snap=await run(a),scope=snap.visualReturnScope;
 if(process.env.FARM_NONPILOT==='1'){
  // Compiled production gate ignores local fixture overrides and client-supplied claims.
  assert.equal(snap.farmAccess,undefined);
  await stand();
  await run(a,{type:'produce',op:'plant',city:0,item:'番茄',price:5,source:'farm',revision:0,slot:0,scope,request:crypto.randomUUID()},409);
  assert.equal((await run(a)).account.deposit,100);
  assert.equal((await run(a)).me.farmBeds,undefined);
  return;
 }
 assert.ok(scope&&scope===snap.farmAccess?.scope);
 assert.equal((await run(b)).farmAccess,undefined);
 const cmd=fields=>({type:'produce',city:0,scope,request:crypto.randomUUID(),...fields});
 const plant=cmd({op:'plant',item:'番茄',price:5,source:'farm',revision:0,slot:0});
 await run(b,plant,409);await run(a,plant,409);
 await stand();await run(a,{...plant,scope:'incorrect'},409);
 const freeze=value=>env.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(value,a.id);
 const firm=async()=>structuredClone((await readState(env.XILE_DB)).state.firms[10]);
 const before=await firm();freeze(1);await run(a,plant,409);
 assert.deepEqual(await firm(),before);assert.equal((await run(a)).me.farmRevision,undefined);
 freeze(0);await stand();const planted=await run(a,plant);
 assert.equal(planted.account.deposit,95);assert.equal(planted.farmAccess.scope,scope);
 const entries=[['小白菜',4],['苹果',9],['玉米',7]];
 for(const [i,[item,price]] of entries.entries()){
  await stand();await run(a,cmd({op:'plant',item,price,slot:i+1,source:'farm',revision:i+1}));
 }
 const ready=(await run(a)).me.farmBeds;
 assert.equal(Object.keys(ready).length,4);
 now=ready[2].readyAt;await stand();
 const harvest=cmd({op:'reap',item:'番茄',batch:1,revision:4,slot:0});
 await run(a,harvest);
 assert.equal((await run(a)).me.basket.番茄,4);
 const sell=cmd({op:'deliver',item:'番茄',revision:5,quantity:4,expected:4,price:2});
 const beforeSale=await firm();
 freeze(1);await stand();await run(a,sell,409);
 assert.deepEqual(await firm(),beforeSale);assert.equal((await run(a)).me.basket.番茄,4);
 freeze(0);await stand();
 const [x,y]=await Promise.all([run(a,sell),run(a,sell)]);
 assert.equal([x,y].filter(v=>v.replay).length,1);
 assert.equal((await run(a)).account.deposit,83);
 assert.equal((await readState(env.XILE_DB)).state.firms[10].farmProduce.番茄,4);
 assert.equal((await run(b)).account.deposit,100);
 await stand();
 await run(a,cmd({op:'reap',item:'苹果',slot:2,batch:3,revision:6}));
 await run(a,cmd({op:'reap',item:'玉米',slot:3,batch:4,revision:7}));
 const out=await run(a,cmd({op:'cook',ingredients:['苹果','玉米']}));
 assert.equal(out.me.basket.苹果,4);assert.equal(out.me.basket.玉米,3);
 assert.equal(out.me.bag[6],(snap.me.bag?.[6]??0)+1);
 await stand();
 await run(a,cmd({op:'deliver',item:'苹果',expected:5,quantity:5,price:3,revision:8}),409);
 assert.equal((await run(a)).account.deposit,83);
 const snack=await run(a,cmd({op:'eatFruit',item:'苹果'}));
 assert.equal(snack.me.basket.苹果,3);assert.equal(snack.me.energy,Math.min(100,out.me.energy+5));
});
