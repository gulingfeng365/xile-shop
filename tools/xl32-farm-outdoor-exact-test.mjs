// Exact archived Worker only; test database is disposable and never production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';
const path=process.env.FARM_CANDIDATE;
test('exact Worker HTTP: outdoor role, harvest, authoritative location, legacy indoor and repeat safety',{skip:!path},async t=>{
 const {default:app}=await import(pathToFileURL(path));
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,100),b=await guest(env.db,100);
 let now=3600000;
 const clock=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0});
 env.WORLD_CLOCK.fetch=clock;env.WORLD63_DUAL_PHASE='isolated-v1';
 for(const actor of [a,b])await processWorld(env,actor.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
 assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.basket',json(?)) WHERE kind='people' AND entity_id=?").run(JSON.stringify({'小白菜':2}),a.id).changes,1);
 const site='plot-ginkgo-1440',origin='https://farm.invalid';
 const run=async(who,body,status=200,suffix='')=>{
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{
   headers:{origin,'X-Xile-Map-Mode':'national-63','content-type':'application/json',cookie:'__Host-xile_session='+who.token},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const d=await r.json();assert.equal(r.status,status,JSON.stringify(d.error));return d;
 };
 const field=()=>run(a,{room:'street',x:7893290,y:8350986},200,'/presence');
 const desk=()=>run(a,{room:'district-0-10:1',x:420,y:250},200,'/presence');
 let snap=await run(a),scope=snap.farmAccess?.scope;
 assert.ok(scope&&scope===snap.visualReturnScope);
 const cmd=(fields)=>({type:'produce',city:0,item:'小白菜',slot:0,scope,request:crypto.randomUUID(),...fields});
 const plant=cmd({op:'plant',site,source:'basket',price:0,expected:2,revision:0});
 await run(b,plant,409);await desk();await run(a,plant,409);
 await field();await run(a,{...plant,scope:'wrong-scope'},409);
 const first=await run(a,plant);assert.equal(first.me.basket.小白菜,1);assert.equal(first.account.deposit,100);
 assert.equal(first.me.farmBeds[0].site,site);assert.equal((await run(a)).me.farmBeds[0].site,site);
 const crop=first.me.farmBeds[0];
 const reap=cmd({op:'reap',site,revision:1,batch:crop.batch});
 await field();await run(a,reap,409);
 now=crop.readyAt;await desk();await run(a,reap,409);await run(a,{...reap,site:undefined},409);
 await field();const out=await run(a,reap);
 assert.equal(out.me.basket.小白菜,4);assert.equal(out.account.deposit,100);
 const replay=await run(a,reap);assert.equal(replay.me.basket.小白菜,4);assert.equal(replay.replay,true);
 const legacy=cmd({op:'plant',source:'basket',price:0,expected:4,revision:2});
 await desk();const old=await run(a,legacy);assert.equal(old.me.farmBeds[0].site,undefined);
 now=old.me.farmBeds[0].readyAt;
 await desk();const done=await run(a,cmd({op:'reap',revision:3,batch:old.me.farmBeds[0].batch}));
 assert.equal(done.me.basket.小白菜,6);assert.equal(done.account.deposit,100);
 assert.equal((await run(b)).account.deposit,100);
 assert.equal((await readState(env.XILE_DB)).state.people[a.id].farmBeds[0],undefined);
});
