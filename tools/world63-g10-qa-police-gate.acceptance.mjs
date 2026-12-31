import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {gateQaManufacturingWrite} from '../development/society/world63-qa-manufacturing-write-gate.mjs';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {address} from '../site/city2d-jobs.js';
import {streetTop,streetInset} from '../site/city2d-grid.js';

const main='https://main-fixture.invalid',host=i=>'qa'+i+'.xn--fjqs1p.shop',qa=i=>'https://'+host(i),path='/api/world/world63/society';
async function fixture(t){
 const env=sandbox(),base=1700000000000,clock={worldMs:base,motionMs:1900,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3};
 t.after(()=>env.db.close());
 env.db.exec(readFileSync(new URL('../database/migrations/account-tools.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XILE_OWNER_UID:'fixture-owner',WORLD63_QA_MANUFACTURING_ACTIVE:'owner-approved-qa-manufacturing-v1'});
 const [caller,officer,coworker,other,factory]=await Promise.all(Array.from({length:5},()=>guest(env.db))),s=create(base);
 for(const [index,u] of [caller,officer,coworker,other,factory].entries()){
  act(s,u.id,{type:'shop',firm:6,price:18});
  Object.assign(s.people[u.id],{cid:'fixture-cid-'+index,generation:2,health:100});
  env.db.prepare('UPDATE users SET username=? WHERE id=?').run('xile_qa_0'+(index+1),u.id);
 }
 // Synthetic existing employment only; the gate itself cannot hire or start a shift.
 for(const [u,firm,role] of [[caller,7,0],[officer,1,0],[coworker,1,1],[factory,7,2]]){
  Object.assign(s.people[u.id],{firm,role});s.firms[firm].staff.push(u.id)
 }
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const owner=world63OwnerEntry({});
 const req=(origin,u,b,tail='',headers={})=>new Request(origin+path+tail,{method:b?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+u.token,...headers},...(b?{body:JSON.stringify(b)}:{})});
 const post=async(origin,u,b,tail='',headers={})=>owner.fetch(req(origin,u,b,tail,headers),env);
 const command=(op,fields={})=>({type:'legal',op,request:crypto.randomUUID(),...fields});
 const station=address(0,1),scene={x:station.i*840+420,y:streetTop(station.j)+streetInset(station.j)+280,radius:32};
 const here=(u,room,x,y,origin=main)=>post(origin,u,{room,x,y},'/presence');
 const now=Date.now();
 const identify=(u,i)=>({uid:u.id,cid:s.people[u.id].cid,generation:2,host:host(i)});
 const callerScope=identify(caller,1),officerScope={...identify(officer,2),role:0};
 const grant={startsAt:now-1000,expiresAt:now+120000,caller:callerScope,officer:officerScope,scene,requests:{call:crypto.randomUUID(),reviewCall:crypto.randomUUID(),releaseCall:crypto.randomUUID()}};
 const {host:_h,...m1}=callerScope,{host:_h5,...m5}=identify(factory,5);
 env.WORLD63_QA_MANUFACTURING_SCOPE=JSON.stringify({qa1:m1,qa5:m5,factory:7,crossCityBuyer:18,localBuyer:null});
 const setGrant=(g=grant,active='owner-approved-qa-police-v1')=>{env.WORLD63_QA_POLICE_ACTIVE=active;env.WORLD63_QA_POLICE_SCOPE=JSON.stringify(g)};
 const ok=async(p,label)=>{const r=await p;assert.equal(r.status,200,label+': '+(await r.clone().text()).slice(0,200));return r.json()};
 const no=async(p,label,allowed=[403,409])=>{const r=await p;assert.ok(allowed.includes(r.status),label+': '+r.status+' '+(await r.clone().text()).slice(0,200));return r};
 const rows=()=>env.db.prepare("SELECT actor,request_id,command,delta FROM society_receipts WHERE request_id IN (?,?,?) ORDER BY actor,request_id").all(...Object.values(grant.requests));
 const read=()=>readState(env.XILE_DB).then(x=>x.state);
 for(const u of [officer,coworker]){
  await ok(here(u,station.id+':1',420,250),'real fixture police position');
  await ok(post(main,u,{type:'start',request:crypto.randomUUID()}),'real fixture existing job start')
 }
 await ok(here(caller,'street',scene.x,scene.y),'caller same station public street');
 return {env,clock,caller,officer,coworker,other,factory,grant,setGrant,req,post,command,here,ok,no,rows,read,station,scene};
}

test('real signed Owner + native SQLite: default-off, one exact same-station call, repeated caller/receiver requests reuse the original native receipt and no additional authority',async t=>{
 const {env,clock,caller,officer,coworker,other,factory,grant,setGrant,req,post,command,here,ok,no,rows,read,station,scene}=await fixture(t);
 const help=()=>command('call',{kind:'help'});
 const before=env.db.prepare("SELECT id,username FROM users ORDER BY id").all(),accounts=env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all();
 await no(post(qa(1),caller,help()),'default off',[403]);
 setGrant();
 assert.equal((await gateQaManufacturingWrite(req(qa(1),caller,help()),env,authorizeWorld63)).allowed,false,'manufacturing still denies legal command');
 for(const [origin,u,b,tail,headers] of [
  [qa(1),other,help()],[qa(2),caller,help()],[qa(3),coworker,help()],
  [qa(1),caller,command('call',{kind:'property'})],[qa(1),caller,command('call',{kind:'help',x:scene.x})],
  [qa(1),caller,help(),'?crew=0,1'],[qa(1),caller,help(),'',{Origin:qa(2)}],
  [qa(1),caller,help(),'',{'X-Xile-Map-Mode':'wrong'}],[qa(1),caller,help(),'/other'],
  [qa(2),officer,{room:station.id+':1',x:420,y:250},'/presence'],
  [qa(2),officer,{type:'start',request:crypto.randomUUID()}]
 ])await no(post(origin,u,b,tail,headers),'unapproved shape or principal',[403]);
 await no(post(qa(1),{...caller,token:'invalid-token'},help()),'unsigned',[401,403]);
 assert.equal(rows().length,0);
 // The original exact manufacturing gate still permits its old known operations.
 assert.equal((await gateQaManufacturingWrite(req(qa(5),factory,{type:'pulse',request:crypto.randomUUID()}),env,authorizeWorld63)).allowed,true);
 // Actual fresh wrong location denied despite the correct signed caller.
 await ok(here(caller,'street',scene.x+200,scene.y),'outside exact scene');
 await no(post(qa(1),caller,help()),'out-of-scope caller position');
 await ok(here(caller,'street',scene.x,scene.y),'restore actual scene');
 const res=await Promise.all([post(qa(1),caller,help(),'?crew=0,0'),post(qa(1),caller,help(),'?crew=0,0')]);
 const docs=await Promise.all(res.map(async r=>{assert.equal(r.status,200,await r.clone().text());return r.json()}));
 assert.equal(docs.filter(x=>x.replay===true).length,1);
 const state=await read(),number=state.people[caller.id].policeCall.number;
 assert.ok(number>0);
 assert.equal(state.policeDeskSeq,number);
 assert.equal(rows().length,1);assert.equal(rows()[0].request_id,grant.requests.call);
 assert.equal(rows()[0].delta,0);
 for(const op of ['dispatchCall','departCall','arriveCall','resolveCall','finishCallReview','report','verbal','enact','testify'])
  await no(post(qa(2),officer,command(op,{number})),'no broad police actions '+op,[403]);
 await no(post(qa(2),officer,command('releaseCall',{number})),'no fabricated prior dispatch');
 await no(post(qa(2),officer,command('reviewCall',{number:number+1})),'unrelated case');
 await no(post(qa(3),coworker,command('reviewCall',{number})),'other same station officer',[403]);
 await no(post(qa(2),other,command('reviewCall',{number})),'other QA cannot use officer host',[403]);
 await ok(here(officer,'street',scene.x,scene.y),'officer outside desk');
 await no(post(qa(2),officer,command('reviewCall',{number})),'not desk');
 await ok(here(officer,station.id+':1',420,250),'officer desk');
 await ok(post(qa(2),officer,command('reviewCall',{number})),'exact same case initial review');
 const repeated=await ok(post(qa(2),officer,command('reviewCall',{number})),'same review replay');
 assert.equal(repeated.replay,true);
 assert.equal(rows().length,2);
 assert.equal((await read()).people[caller.id].policeCall.review.actor,officer.id);
 // Advance past the ordinary caller cooldown in the isolated world, not the real grant expiration.
 clock.worldMs+=180000;clock.motionMs+=120000;
 await ok(here(caller,'street',scene.x,scene.y),'caller stays at scene');
 assert.equal((await ok(post(qa(1),caller,help()),'second random UUID after cooldown is replay')).replay,true);
 assert.equal((await read()).policeDeskSeq,number);
 assert.equal(rows().length,2);
 assert.deepEqual(env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),accounts);
 assert.deepEqual(env.db.prepare("SELECT id,username FROM users ORDER BY id").all(),before);
 // Ordinary main-route permissions remain as before; no new grant is supplied there.
 await no(post(main,other,command('reviewCall',{number})),'ordinary user cannot review on main',[409]);
 setGrant({...grant,expiresAt:Date.now()-1,startsAt:Date.now()-60000});
 await no(post(qa(1),caller,help()),'expired real-time grant',[403]);
 setGrant({...grant,expiresAt:grant.startsAt+1800001});
 await no(post(qa(1),caller,help()),'overlong grant',[403]);
 setGrant(grant,'off');await no(post(qa(1),caller,help()),'explicit termination',[403]);assert.equal(rows().length,2);
});

test('release is possible only for a separately existing native same-case same-officer dispatch; closure forbids further grants of action',async t=>{
 const {env,caller,officer,grant,setGrant,post,command,ok,no,rows,read,here,station,scene}=await fixture(t);
 setGrant();await ok(post(qa(1),caller,command('call',{kind:'help'})),'caller');
 const n=(await read()).people[caller.id].policeCall.number;
 await ok(post(qa(2),officer,command('reviewCall',{number:n})),'review');
 await no(post(qa(2),officer,command('dispatchCall',{number:n})),'grant cannot dispatch',[403]);
 // Separately exercised *original* fictional main-route action in native fixture,
 // never a grant-created or formal production dispatch.
 await ok(here(officer,station.id+':1',420,250),'original desk position');
 await ok(post(main,officer,command('dispatchCall',{number:n})),'original assigned same-case');
 await ok(here(officer,'street',scene.x,scene.y),'outside original desk');
 await ok(post(qa(2),officer,command('releaseCall',{number:n})),'authorized narrow release');
 const result=await read();assert.equal(result.people[officer.id].work.policeDispatch,undefined);
 assert.ok(result.people[caller.id].policeCall.dispatch.interruptedAt!=null);
 assert.equal(rows().length,3);assert.ok(rows().every(r=>r.delta===0));
 await no(post(qa(2),officer,command('releaseCall',{number:n})),'closed grant cannot release twice');
 await no(post(qa(1),caller,command('call',{kind:'help'})),'closed grant cannot call again');
 assert.equal(rows().length,3);
});

test('same receipt transaction atomically rolls back if original presence disappears before commit; old role/admin and scope mutations denied',async t=>{
 const {env,caller,officer,grant,setGrant,post,command,ok,no,rows,read,here,scene}=await fixture(t);
 setGrant();
 const batch=env.XILE_DB.batch.bind(env.XILE_DB);let tampered=false;
 env.XILE_DB.batch=stmts=>{
  if(!tampered){tampered=true;env.db.prepare('DELETE FROM society_presence WHERE actor=?').run(caller.id)}
  return batch(stmts);
 };
 await no(post(qa(1),caller,command('call',{kind:'help'})),'CAS fence moved presence',[409,503]);
 assert.equal(tampered,true);assert.equal(rows().length,0);assert.equal((await read()).people[caller.id].policeCall,undefined);
 env.XILE_DB.batch=batch;
 await ok(here(caller,'street',scene.x,scene.y),'restored fixture presence');
 setGrant({...grant,caller:{...grant.caller,generation:3}});
 await no(post(qa(1),caller,command('call',{kind:'help'})),'changed character generation',[403]);
 setGrant({...grant,caller:{...grant.caller,cid:'fixture-mismatch'}});
 await no(post(qa(1),caller,command('call',{kind:'help'})),'wrong CID',[403]);
 setGrant({...grant,officer:{...grant.officer,uid:caller.id}});
 await no(post(qa(1),caller,command('call',{kind:'help'})),'nonindependent actors',[403]);
 setGrant({...grant,officer:null}); // caller-only grant, no new police authority.
 await no(post(qa(2),officer,command('reviewCall',{number:1})),'no dedicated receiver enabled',[403]);
 await ok(post(qa(1),caller,command('call',{kind:'help'})),'caller only');
 assert.equal(rows().length,1);
});

test('actual commit clock expiry and newly elevated account roll back without a receipt; cross-role same client request cannot grant action',async t=>{
 const {env,caller,officer,other,grant,setGrant,post,req,command,ok,no,rows,read,here,scene}=await fixture(t);
 const original=command('call',{kind:'help'}),batch=env.XILE_DB.batch.bind(env.XILE_DB);
 const {gateQaPoliceWrite}=await import('../development/society/world63-qa-police-write-gate.mjs');
 const signed=req(qa(1),caller,original,'?crew=0,0');
 setGrant();
 assert.equal((await gateQaPoliceWrite(signed,env,authorizeWorld63,()=>grant.startsAt-1)).allowed,false);
 assert.equal((await gateQaPoliceWrite(signed,env,authorizeWorld63,()=>grant.startsAt)).allowed,true);
 assert.equal((await gateQaPoliceWrite(signed,env,authorizeWorld63,()=>grant.expiresAt)).allowed,false);
 const expires=Date.now()+4000;
 setGrant({...grant,startsAt:Date.now()-1000,expiresAt:expires});
 let delayed=false;
 env.XILE_DB.batch=async stmts=>{
  if(!delayed){delayed=true;await new Promise(r=>setTimeout(r,Math.max(1,expires-Date.now()+40)))}
  return batch(stmts);
 };
 await no(post(qa(1),caller,original),'commit occurs after real deadline',[409,503]);
 assert.equal(delayed,true,'the original transaction reached its actual commit boundary');assert.equal(rows().length,0);
 assert.equal((await read()).people[caller.id].policeCall,undefined);
 env.XILE_DB.batch=batch;setGrant();
 await ok(here(caller,'street',scene.x,scene.y),'fresh exact scene');
 let elevated=false;
 env.XILE_DB.batch=stmts=>{
  if(!elevated){elevated=true;env.db.prepare('INSERT INTO shop_admins(uid) VALUES(?)').run(caller.id)}
  return batch(stmts);
 };
 await no(post(qa(1),caller,original),'admin elevation after gate precheck',[409,503]);
 assert.equal(elevated,true);assert.equal(rows().length,0);
 assert.equal((await read()).people[caller.id].policeCall,undefined);
 env.XILE_DB.batch=batch;
 await no(post(qa(1),caller,original),'admin denied at gate entry',[403]);
 env.db.prepare('DELETE FROM shop_admins WHERE uid=?').run(caller.id);
 await ok(here(caller,'street',scene.x,scene.y),'fresh exact scene');
 await ok(post(qa(1),caller,original),'first legal call');
 const n=(await read()).people[caller.id].policeCall.number;
 await no(post(qa(1),other,original),'exact caller request from wrong principal',[403]);
 await no(post(qa(2),officer,original),'same request does not provide different role call authority',[403]);
 await no(post(qa(2),other,{type:'legal',op:'reviewCall',number:n,request:original.request}),'copied caller request cannot impersonate designated reviewer',[403]);
 const checkpoint=await readState(env.XILE_DB);checkpoint.state.people[caller.id].generation=3;
 await env.XILE_DB.batch(writeState(env.XILE_DB,checkpoint.state,checkpoint.version+1,checkpoint.previous));
 await no(post(qa(1),caller,original),'same exact request cannot resurrect prior CID generation',[403]);
 assert.equal(rows().length,1);assert.equal((await read()).policeDeskSeq,n);
});

test('legacy blank role with genuinely absent health passes signed same-scene gate without fabricating or refilling health; explicit invalid meters and injury markers fail',async t=>{
 const {env,caller,grant,setGrant,post,req,command,ok,no,rows,read,here,scene}=await fixture(t);
 const {newBlankPlayer}=await import('../development/society/player-shape.mjs');
 const {sceneVitals,sceneCondition}=await import('../development/society/player-scene-condition.mjs');
 const {gateQaPoliceWrite}=await import('../development/society/world63-qa-police-write-gate.mjs');
 const original={...newBlankPlayer(),cid:grant.caller.cid,generation:grant.caller.generation};
 assert.equal(Object.hasOwn(original,'health'),false);
 assert.equal(sceneVitals(original).health,100);
 assert.deepEqual(sceneCondition(original,1700000000000).health,{value:100,max:100});
 const save=async p=>{
  const previous=await readState(env.XILE_DB);
  previous.state.people[caller.id]=structuredClone(p);
  previous.state.firms[7].staff=previous.state.firms[7].staff.filter(id=>id!==caller.id);
  await env.XILE_DB.batch(writeState(env.XILE_DB,previous.state,previous.version+1,previous.previous));
 };
 const sqlType=()=>env.db.prepare("SELECT json_type(body,'$.health') health FROM society_entities WHERE kind='people' AND entity_id=?").get(caller.id).health;
 setGrant({...grant,officer:null});
 const help=()=>command('call',{kind:'help'}),cases=[
  {health:null},{health:0},{health:-1},{health:101},{health:1.5},{health:'100'},{health:{}},{health:false},
  {combatKnockdown:{at:0,until:1000}},{combatInjuredAt:0},{combatRecoverAt:0},
  {health:45,combatInjuredAt:0},{health:100,combatRecoverAt:0},{health:100,combatKnockdown:{at:0,until:1000}},
  {sceneHazard:{rescue:{kind:'water',stage:'assisted-return'}}},{health:1,sceneHazard:{rescue:{kind:'water',stage:'assisted-return'}}},
  {health:100,sceneHazard:{rescue:{kind:'water',stage:'assisted-return'}}},
  {health:100,incident:{stage:'hospital'}},{incident:{stage:'dead'}},{deceased:true},{lifeStatus:'deceased'},{suspended:true}
 ];
 for(const p of cases){
  await save({...original,...p});
  const result=await gateQaPoliceWrite(req(qa(1),caller,help()),env,authorizeWorld63);
  assert.equal(result.allowed,false,'rejected persisted input: '+JSON.stringify(p));
  assert.equal(result.response.status,403);
  assert.equal(rows().length,0);
 }
 // An actual explicit JSON null is not an absent JSON property. Prove both
 // with real SQLite, not the SQL typeof(json_extract) ambiguity.
 await save({...original,health:null});assert.equal(sqlType(),'null');assert.equal(sceneVitals({...original,health:null}).health,null);
 await no(post(qa(1),caller,help()),'explicit malformed health through actual signed Owner',[403]);
 assert.equal(rows().length,0);
 await save({...original,health:75});
 assert.equal(sceneVitals({...original,health:75}).health,75);
 assert.equal((await gateQaPoliceWrite(req(qa(1),caller,help()),env,authorizeWorld63)).allowed,true,'existing real positive integer contract preserved');
 await save(original);
 assert.equal(sqlType(),null);assert.equal(Object.hasOwn((await read()).people[caller.id],'health'),false);
 await ok(here(caller,'street',scene.x,scene.y),'actual fresh legal scene');
 const before=env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all();
 const first=await ok(post(qa(1),caller,help()),'exact absent-health actual Owner call');
 const number=(await read()).people[caller.id].policeCall.number;assert.ok(number>0);
 assert.equal(first.me.sceneCondition.health.value,100);
 assert.equal(sqlType(),null,'gate and ordinary legal call must not create or refill health');
 assert.equal(Object.hasOwn((await read()).people[caller.id],'health'),false);
 const second=await ok(post(qa(1),caller,help()),'new client UUID replay of same server key');assert.equal(second.replay,true);
 assert.equal((await read()).policeDeskSeq,number);assert.equal(rows().length,1);assert.equal(rows()[0].delta,0);
 assert.equal(sqlType(),null);
 assert.deepEqual(env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),before);
});


test('new QA5-only alternate flag preserves original QA1 scope and permits at most one authentic new caller receipt',async t=>{
 const {env,caller,officer,other,factory,grant,setGrant,req,post,command,here,ok,no,rows,read,scene}=await fixture(t);
 const state=await read(),p=state.people[factory.id],mode='owner-approved-qa-police-caller5-v1';
 const g={...grant,caller:{host:host(5),uid:factory.id,cid:p.cid,generation:p.generation},officer:null};
 const help=()=>command('call',{kind:'help'});
 const funds=env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all();
 const priorCaller=structuredClone(state.people[caller.id].policeCall);
 await no(post(qa(5),factory,help()),'also default off for alternate caller',[403]);
 setGrant(g);await no(post(qa(5),factory,help()),'old exact flag remains QA1-only',[403]);
 setGrant({...g,caller:grant.caller},mode);await no(post(qa(1),caller,help()),'new flag does not authorize QA1',[403]);
 setGrant({...g,officer:grant.officer},mode);await no(post(qa(5),factory,help()),'new flag never accepts officer',[403]);
 setGrant({...g,expiresAt:g.startsAt+300001},mode);await no(post(qa(5),factory,help()),'new flag limited to five minutes',[403]);
 setGrant(g,mode);await no(post(qa(5),factory,help()),'no current street sample');
 await ok(here(factory,'street',scene.x+200,scene.y),'wrong position fixture');
 await no(post(qa(5),factory,help()),'wrong approved scene');
 await ok(here(factory,'street',scene.x,scene.y),'actual same station synthetic walker');
 for(const [origin,u,cmd] of [[qa(1),factory,help()],[qa(5),caller,help()],[qa(5),other,help()],[qa(5),factory,command('call',{kind:'property'})],[qa(5),factory,command('reviewCall',{number:1})],[qa(2),officer,command('reviewCall',{number:1})]])await no(post(origin,u,cmd),'alternate caller-only whitelist',[403]);
 assert.equal(rows().length,0);
 const docs=await Promise.all([ok(post(qa(5),factory,help()),'same one approved call'),ok(post(qa(5),factory,help()),'canonical replay')]);
 assert.equal(docs.filter(x=>x.replay===true).length,1);const after=await read(),call=after.people[factory.id].policeCall;
 assert.ok(call.number>0);assert.deepEqual(call.subjectScope,[p.generation,p.cid]);
 assert.equal(rows().length,1);assert.equal(rows()[0].request_id,g.requests.call);assert.equal(rows()[0].delta,0);
 assert.deepEqual(after.people[caller.id].policeCall,priorCaller);
 // A separate request grant cannot replace this actual committed call.
 setGrant({...g,requests:{...g.requests,call:crypto.randomUUID()}},mode);await no(post(qa(5),factory,help()),'existing legal call is never cleared or replaced');
 assert.deepEqual((await read()).people[factory.id].policeCall,call);assert.equal(rows().length,1);
 setGrant({...g,startsAt:Date.now()-60000,expiresAt:Date.now()-1},mode);await no(post(qa(5),factory,help()),'alternate expires',[403]);
 setGrant(g,'off');await no(post(qa(5),factory,help()),'alternate explicitly off',[403]);
 assert.deepEqual(env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),funds);
});
