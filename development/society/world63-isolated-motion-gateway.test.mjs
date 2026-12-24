import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {call as enrollBirth} from '../../tools/enroll348.mjs';
import {ExclusiveIsolatedMotionOwner,declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {withIsolatedMotionGateway,withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
const motion='/api/world/world63/isolated-motion-v1/motion',site='https://fixture.invalid';
const ddl=name=>readFileSync(new URL(name,import.meta.url),'utf8');
async function setup(t){
 const sim=sandbox(),formal=sandbox();t.after(()=>{sim.db.close();formal.db.close()});
 const {db}=sim,player=await guest(db),other=await guest(formal.db),cid='private-gateway-life',worldName='gateway-isolated-test';
 const now=1802480205842,c={worldMs:now,paused:true,rate:0,revision:1};
 Object.assign(sim,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(c)}});
 db.exec('CREATE TABLE shop_admins(uid)');db.exec(ddl('./world63-bus-motion.sql'));db.exec(ddl('./world63-exclusive-isolated-motion.sql'));
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(player.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(sim,{worldMs:now,revision:1})).ok);
 const {state,version,previous}=await readState(sim.XILE_DB);Object.assign(state.people[player.id],{cid,generation:1,health:100,vitals:{natural:30}});
 await sim.XILE_DB.batch(writeState(sim.XILE_DB,state,version,previous));
 db.prepare('INSERT INTO isolated_motion_identity VALUES(1,?,?,?,1)').run(worldName,player.id,cid);
 const rdb=new DatabaseSync(':memory:');t.after(()=>rdb.close());rdb.exec(ddl('./world63-isolated-scene-registry.sql'));
 const cat=declaredIsolatedRoster(await readMunicipalRoadGround(sim.XILE_DB));rdb.prepare('INSERT INTO isolated_scene_manifest VALUES(1,?,?,?)')
  .run(worldName,'apricot-north-exclusive-v1',JSON.stringify(cat.roster));
 rdb.exec('INSERT INTO isolated_scene_head VALUES(1,0,NULL)');
 const registry={prepare(q){const z=rdb.prepare(q);return {first:()=>z.get(),bind(...a){return {first:()=>z.get(...a)}}}}};
 const secret=crypto.randomUUID()+crypto.randomUUID(),inner={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',
  WORLD63_PRIVATE_SIM_DB:sim.XILE_DB,WORLD63_ISOLATED_SCENE_DB:registry,WORLD63_ISOLATED_SCOPE_KEY:secret,
  WORLD63_ISOLATED_SCENE_DOMAIN:worldName,WORLD_CLOCK:sim.WORLD_CLOCK};
 const ctx={waitUntil(){},storage:{a:null,async setAlarm(v){this.a=v},async getAlarm(){return this.a},async deleteAlarm(){this.a=null}}};
 let owner=new ExclusiveIsolatedMotionOwner(ctx,inner),wrapped=withExclusiveIsolationProof(owner,inner);
 const trace=[];
 const binding={fetch:async req=>{
  assert.equal(new URL(req.url).origin,'https://isolated-motion.internal');
  trace.push({path:new URL(req.url).pathname,isolatedSessionOnly:req.headers.get('cookie')==='__Host-xile_session='+currentToken,
   clean:req.headers.get('cookie')?.split(';').length===1&& !req.headers.has('authorization'),
   hostOrigin:req.headers.get('origin')});
  return wrapped.fetch(req)
 }};
 let currentToken=player.token;
 const env={WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',WORLD63_ISOLATED_GATEWAY_ORIGIN:site,
  WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD63_ISOLATED_SCENE_DOMAIN:worldName,
  WORLD63_ISOLATED_MOTION:binding,WORLD63_GATEWAY_ISOLATED_DB:sim.XILE_DB,XILE_DB:formal.XILE_DB};
 const router=withIsolatedMotionGateway({fetch:()=>new Response('formal unchanged')});
 const cookie=()=> '__Host-xile_session='+other.token+'; __Host-xile_isolated_session='+currentToken;
 const call=async({msg,headers={},path=motion,origin=site,cookieValue=cookie(),use=env}={})=>{
  const h={'X-Xile-Map-Mode':'national-63',cookie:cookieValue,...(msg?{'content-type':'application/json',origin}:{}),...headers};
  return router.fetch(new Request(site+path,{method:msg?'POST':'GET',headers:h,body:msg?JSON.stringify(msg):undefined}),use)
 };
 const time=ms=>Object.assign(c,{worldMs:now+Math.floor(ms*1.5),motionMs:ms,rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'});
 const policy=apricotTiming[6];time(policy.offset+policy.period+766901-75000);
 return {sim,formal,db,player,other,env,inner,call,cookie,trace,c,time,
  restart(){owner=new ExclusiveIsolatedMotionOwner(ctx,inner);wrapped=withExclusiveIsolationProof(owner,inner)},
  async rotate(){currentToken=crypto.randomUUID();db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(currentToken),player.id)}};
}
test('actual isolated authenticated gateway + exclusive owner: initial certified no-position, real birth, place, stable scope, restart and same-life session rotation',async t=>{
 const f=await setup(t),{db,player}=f;
 // Actual original isolated birth registration, not gateway-provided coordinates.
 db.exec(`CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,fitness,agility,learning,craft,social,presence,revision,updated_at);
 UPDATE users SET created_at='2026-12-23T00:00:00Z';
 UPDATE society_entities SET revision=0,body=json_set(body,'$.generation',1) WHERE kind='people'`);
 const layout=fileURLToPath(new URL('../../tools/city2d-birth-layouts.mjs',import.meta.url));
 const {addresses,plans}=JSON.parse(execFileSync(process.execPath,[layout],{encoding:'utf8'}));
 const registration={op:'confirm',choice:{state:0,city:0,ward:5},members:[],stats:{fitness:6,agility:6,learning:6,craft:6,social:6,presence:6}};
 const home=await(await enrollBirth(f.sim,player.id,registration,addresses.map(a=>a.slice(0,6)),{index:addresses.map(a=>a[6]),plans})).json();
 assert.ok(home.home,JSON.stringify(home));assert.equal(db.prepare('SELECT count(*) n FROM world63_birth_motion_origin').get().n,1);
 const initial=await f.call(),missing=await initial.json();assert.equal(initial.status,409);
 assert.equal(missing.code,'position-not-established');assert.equal(missing.worldDomain,'isolated-motion-v1');
 assert.match(missing.pilotScope,/^[a-f0-9]{64}$/);const scope=missing.pilotScope;
 assert.ok(!JSON.stringify(missing).includes(player.id));assert.equal(initial.headers.has('X-Xile-Isolated-Receipt'),false);
 assert.ok(f.trace[0].isolatedSessionOnly&&f.trace[0].clean);
 const place=await f.call({msg:{op:'place'},headers:{'X-Xile-Pilot-Scope':scope}}),p=await place.json();
 assert.equal(place.status,200,JSON.stringify(p));assert.equal(p.pilotScope,scope);
 assert.ok(f.trace.at(-1).clean&&f.trace.at(-1).isolatedSessionOnly);assert.equal(f.trace.at(-1).hostOrigin,'https://isolated-motion.internal');
 f.time(f.c.motionMs+400);
 const step=await (await f.call({msg:{op:'step',direction:'east',sequence:1}})).json();
 assert.equal(step.ok,true,JSON.stringify(step));assert.equal(step.pilotScope,scope);
 await f.rotate();f.restart();const refreshed=await (await f.call()).json();
 assert.equal(refreshed.state,'walking');assert.equal(refreshed.pilotScope,scope);
 assert.deepEqual([refreshed.x,refreshed.y],[step.x,step.y]);assert.notDeepEqual([refreshed.x,refreshed.y],[home.home.x,home.home.y]);
});
test('ordinary cookie, wrong token, duplicate isolated cookie, wrong origin, injected position, scope mismatch and wrong successful service cannot authorize',async t=>{
 const f=await setup(t);
 const denied=async(options,status)=>{
  const r=await f.call(options),b=await r.json();assert.equal(r.status,status,JSON.stringify(b));
  assert.ok(!Object.hasOwn(b,'pilotScope')&&!Object.hasOwn(b,'worldDomain'))
 };
 await denied({use:{...f.env,WORLD63_ISOLATED_GATEWAY_ROLLOUT:''}},404);
 await denied({cookieValue:'__Host-xile_session='+f.player.token},401);
 await denied({cookieValue:'__Host-xile_isolated_session='+f.other.token},401);
 await denied({cookieValue:f.cookie()+'; __Host-xile_isolated_session='+f.player.token},401);
 await denied({msg:{op:'place'},origin:'https://bad.invalid'},403);
 await denied({msg:{op:'place',x:123,y:456}},400);
 await denied({headers:{'X-Xile-Pilot-Scope':'0'.repeat(64)}},403);
 assert.equal(f.trace.length,0);
 await denied({use:{...f.env,WORLD63_ISOLATED_MOTION:{fetch:async()=>Response.json({ok:true,state:'walking',x:12,y:34})}}},503);
 await denied({use:{...f.env,WORLD63_ISOLATED_MOTION:{fetch:async req=>Response.json({ok:true,state:'walking',x:12,y:34,
  worldDomain:'isolated-motion-v1',pilotScope:req.headers.get('X-Xile-Expected-Pilot-Scope')})}}},503);
 const result=await f.call({use:{...f.env,WORLD63_GATEWAY_ISOLATED_DB:f.formal.XILE_DB}});
 assert.equal(result.status,503);assert.ok(!Object.hasOwn(await result.json(),'pilotScope'));
 f.inner.WORLD63_ISOLATED_SCOPE_KEY=crypto.randomUUID();await denied({},403);
 assert.equal(await (await f.call({path:'/api/ordinary'})).text(),'formal unchanged');
 await denied({path:'/api/world/world63/isolated-motion-v1/unknown'},404);
});
test('role change/revocation between valid gateway requests fails closed without scope',async t=>{
 const f=await setup(t);const first=await f.call();assert.equal(first.status,409);
 const old=(await first.json()).pilotScope;
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE entity_id=?").run(f.player.id);
 const next=await f.call({headers:{'X-Xile-Pilot-Scope':old}});
 assert.equal(next.status,401);assert.ok(!Object.hasOwn(await next.json(),'pilotScope'));
});
