import test from 'node:test';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create,quote} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {readState,writeState} from './storage.mjs';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {recruit} from './workforce.mjs';

const actor=identity('civic-145'),seller=actor.city*12+6,midnight=16*3600000,origin='https://fixture-dinner.invalid';
const request='isolated-dinner-tick';
const app=world63OwnerEntry({});
function actualArrival(){
 for(let at=midnight;at<midnight+86400000;at+=50000)
  if(routinePhase(actor,at).index===3&&routinePhase(actor,at-50000).index===2)return at;
 assert.fail('no existing dinner arrival');
}
const at=actualArrival();
function snapshot(db){
 return ['society_world','society_entities','society_receipts','bank_accounts'].map(
  name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all());
}
function isolated(t){
 const dir=mkdtempSync(join(tmpdir(),'xile-dinner-atomic-')),file=join(dir,'trial.sqlite'),all=[];
 t.after(()=>{for(const e of all)if(e.db.isOpen)e.db.close();rmSync(dir,{recursive:true,force:true})});
 const open=()=>{
  const env=sandbox(file);all.push(env);
  const clock={worldMs:at,motionMs:1234,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
  return Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json(clock)}})
 };
 return open
}
async function seed(env){
 const account=await guest(env.db,100),state=create(at-1);
 // Isolate the original NPC and normal fixture price. A cheaper second
 // retailer exists in the same city but isn't on the resident's itinerary.
 state.people[account.id]={...newBlankPlayer(),lease:{city:0,unit:0,until:state.tick+1}};
 for(const [i,n] of state.npcs.entries())if(i!==0&&i!==actor.index)delete n.plan;
 const f=state.firms[seller],cheap=state.firms.length;
 state.firms.push({...f,name:'西街廉价食铺',cash:7000,stock:20});
 recruit(state); // The competing shop already has its roster at the saved epoch.
 assert.ok(quote(state.firms[cheap])<quote(f));
 env.XILE_DB.batch([
  env.XILE_DB.prepare("INSERT INTO society_receipts VALUES('','fixture-seed','tick',0,1,?)").bind(at-1),
  ...writeState(env.XILE_DB,state,1)
 ]);
 return {account,cheap,before:state};
}
const post=(env,account)=>app.fetch(new Request(origin+'/api/world/world63/society',{method:'POST',
 headers:{Cookie:'__Host-xile_session='+account.token,Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
 body:JSON.stringify({type:'rest',request})}),env);
async function validate(env,fixture){
 const {version,state}=await readState(env.XILE_DB);
 const a=fixture.before.npcs[actor.index],b=state.npcs[actor.index];
 const old=fixture.before.firms[seller],bakery=state.firms[seller],price=quote(old);
 assert.equal(version,2);
 assert.equal(state.now,at);assert.equal(state.tick,fixture.before.tick);
 assert.equal(b.funds,a.funds-price);assert.equal(b.receipt.at,at);assert.equal(b.receipt.place,bakery.name);
 assert.equal(bakery.cash,old.cash+price);assert.equal(bakery.stock,old.stock-1);
 assert.deepEqual(state.firms[fixture.cheap],fixture.before.firms[fixture.cheap]);
 const row=env.db.prepare('SELECT delta,version FROM society_receipts WHERE actor=? AND request_id=?').get(fixture.account.id,request);
 assert.deepEqual({...row},{delta:0,version:2}); // ordinary request caused a tick, not a human purchase
 assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(fixture.account.id).deposit,100)
}
test('two official-shaped sessions race on a single NPC dinner; both see one committed debit/credit/stock movement',
 {skip:process.env.CITY_NATIONAL!=='1',timeout:10_000},async t=>{
 const open=isolated(t),a=open(),fx=await seed(a),b=open();
 let conflicts=0,readers=0,release;
 const bothRead=new Promise(resolve=>{release=resolve});
 for(const e of [a,b]){
  const prepare=e.XILE_DB.prepare,batch=e.XILE_DB.batch;
  // Make both transactions actually read the same absent receipt before
  // either writes; otherwise two async requests may accidentally serialize.
  e.XILE_DB.prepare=sql=>{
   const stmt=prepare(sql);
   if(!sql.startsWith('SELECT command,version FROM society_receipts'))return stmt;
   return {...stmt,bind(...args){
    const q=stmt.bind(...args);
    return {...q,async first(){
     const existing=q.first();
     if(!existing&&readers<2){
      if(++readers===2)release();
      await bothRead
     }
     return existing;
    }}
   }}
  };
  e.XILE_DB.batch=stmts=>{try{return batch(stmts)}catch(err){if(/society_conflict|UNIQUE constraint/.test(err.message))conflicts++;throw err}};
 }
 const r=await Promise.all([post(a,fx.account),post(b,fx.account)]);
 assert.deepEqual(r.map(x=>x.status),[200,200], await r[0].clone().text());
 assert.deepEqual((await Promise.all(r.map(x=>x.json()))).map(x=>x.replay).sort(),[false,true]);
 assert.equal(readers,2);assert.equal(conflicts,1);
 await validate(a,fx);
 const committed=snapshot(a.db);
 a.db.close();b.db.close();
 const reopened=open(),retry=await post(reopened,fx.account);
 assert.equal(retry.status,200);assert.equal((await retry.json()).replay,true);
 assert.deepEqual(snapshot(reopened.db),committed);
});

test('fail after both dinner entities and the current receipt were staged; nothing survives before retry',
 {skip:process.env.CITY_NATIONAL!=='1',timeout:10_000},async t=>{
 const open=isolated(t),a=open(),fx=await seed(a);
 const before=snapshot(a.db);
 let failures=0;
 const batch=a.XILE_DB.batch;
 a.XILE_DB.batch=stmts=>{try{return batch(stmts)}catch(err){if(/injected-dinner-final-head-failure/.test(err.message))failures++;throw err}};
 a.db.exec(`CREATE TEMP TRIGGER dinner_final_head_failure BEFORE INSERT ON society_world
  WHEN EXISTS (SELECT 1 FROM society_receipts WHERE request_id='${request}' AND version=NEW.version)
   AND EXISTS (SELECT 1 FROM society_entities WHERE kind='npcs' AND entity_id='${actor.index}' AND revision=NEW.version
    AND json_extract(body,'$.receipt.at')=${at})
   AND EXISTS (SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id='${seller}' AND revision=NEW.version
    AND json_extract(body,'$.lastReceipt.at')=${at})
  BEGIN SELECT RAISE(ABORT,'injected-dinner-final-head-failure');END`);
 const failed=await post(a,fx.account);assert.equal(failed.status,503,await failed.clone().text());
 assert.equal(failures,1);
 assert.deepEqual(snapshot(a.db),before);
 a.db.close();
 const recovered=open();
 assert.deepEqual(snapshot(recovered.db),before);
 const r=await post(recovered,fx.account);
 assert.equal(r.status,200);
 assert.equal((await r.json()).replay,false);
 await validate(recovered,fx);
});
