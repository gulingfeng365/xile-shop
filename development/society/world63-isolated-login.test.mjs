import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {hash} from './worker.mjs';
import {declaredIsolatedRoster,ExclusiveIsolatedMotionOwner} from './world63-exclusive-isolated-owner.mjs';
import {withExclusiveIsolationProof} from './world63-isolated-motion-gateway.mjs';
import {isolatedLoginOperator,withProvisionedIsolatedGateway} from './world63-isolated-login.mjs';
import {installIsolatedLoginUI,isolatedSessionPath} from '../../site/city2d-isolated-login-ui.js';
import {installPrivateMotionUI,isolatedMotionPath} from '../../site/city2d-private-motion-ui.js';
import {installIsolatedLakeUI,isolatedLakePath,serializeIsolatedAdmission} from '../../site/city2d-isolated-lake-ui.js';

const site='https://fixture.invalid',prefix='/api/world/world63/isolated-motion-v1/',cookieName='__Host-xile_isolated_session';
const ddl=name=>readFileSync(new URL(name,import.meta.url),'utf8');
async function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'isolated-login-db-'));
 const sim=sandbox(join(dir,'simulation.sqlite')),formal=sandbox();t.after(()=>{sim.db.close();formal.db.close();rmSync(dir,{recursive:true,force:true})});
 const {db}=sim,p=await guest(db),ordinary=await guest(formal.db),cid='gated-test-life',domain='isolated-login-test';
 const start=1802480205842,c={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(sim,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(c)}});
 db.exec('CREATE TABLE shop_admins(uid)');db.exec(ddl('./world63-bus-motion.sql'));db.exec(ddl('./world63-exclusive-isolated-motion.sql'));
 db.exec(ddl('./world63-isolated-login.sql'));
 db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(sim,{worldMs:start,revision:1})).ok);
 const {state,version,previous}=await readState(sim.XILE_DB);Object.assign(state.people[p.id],{cid,generation:1,health:100,vitals:{natural:30}});
 await sim.XILE_DB.batch(writeState(sim.XILE_DB,state,version,previous));
 db.prepare('INSERT INTO isolated_motion_identity VALUES(1,?,?,?,1)').run(domain,p.id,cid);
 const registry=new DatabaseSync(':memory:');t.after(()=>registry.close());registry.exec(ddl('./world63-isolated-scene-registry.sql'));
 const roster=declaredIsolatedRoster(await readMunicipalRoadGround(sim.XILE_DB));
 registry.prepare('INSERT INTO isolated_scene_manifest VALUES(1,?,?,?)').run(domain,'apricot-north-exclusive-v1',JSON.stringify(roster.roster));
 registry.exec('INSERT INTO isolated_scene_head VALUES(1,0,NULL)');
 const reg={prepare(q){const s=registry.prepare(q);return {first:()=>s.get(),bind(...a){return {first:()=>s.get(...a)}}}}};
 Object.assign(c,{worldMs:start+1500,motionMs:1000,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'});
 const secret=crypto.randomUUID()+crypto.randomUUID(),operatorKey=crypto.randomUUID()+crypto.randomUUID();
 const common={WORLD63_ISOLATED_LOGIN_ROLLOUT:'operator-approved-v1',WORLD63_ISOLATED_SCENE_DOMAIN:domain};
 const operator={...common,WORLD63_LOGIN_ISOLATED_DB:sim.XILE_DB,WORLD63_ISOLATED_OPERATOR_KEY:operatorKey};
 const inner={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim.XILE_DB,WORLD63_ISOLATED_SCENE_DB:reg,
  WORLD63_ISOLATED_SCENE_DOMAIN:domain,WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD_CLOCK:sim.WORLD_CLOCK};
 const ctx={waitUntil(){},storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 let owner=withExclusiveIsolationProof(new ExclusiveIsolatedMotionOwner(ctx,inner),inner);
 const hooks={fetch:req=>owner.fetch(req)};
 const env={...common,WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',WORLD63_ISOLATED_GATEWAY_ORIGIN:site,
  WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD63_ISOLATED_MOTION:hooks,WORLD63_GATEWAY_ISOLATED_DB:sim.XILE_DB,XILE_DB:formal.XILE_DB};
 const gateway=withProvisionedIsolatedGateway({fetch:()=>new Response('formal unchanged')});
 const identity={domain,uid:p.id,cid,generation:1};
 const op=(name,overrides={},key=operatorKey,use=operator)=>isolatedLoginOperator.fetch(new Request('https://isolated-operator.internal/v1/isolated-login',{
  method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({op:name,...identity,...overrides})
 }),use);
 const call=(op=null,cookie='',path='session',origin=site,use=env,extra={})=>gateway.fetch(new Request(site+prefix+path,{
  method:op?'POST':'GET',headers:{cookie,'X-Xile-Map-Mode':'national-63',...(op?{'content-type':'application/json',origin}:{}),...extra},
  ...(op?{body:JSON.stringify(op)}:{})
 }),use);
 const grant=async()=>{const r=await op('issue');assert.equal(r.status,201);const b=await r.json();assert.match(b.code,/^[a-f0-9]{64}$/);return b.code};
 const login=code=>call({op:'exchange',code});
 const extract=r=>{
  const raw=r.headers.get('Set-Cookie')??'';
  assert.match(raw,/^__Host-xile_isolated_session=[0-9a-f]{64}; Max-Age=1800; Secure; HttpOnly; SameSite=Strict; Path=\/$/);
  return raw.split(';')[0]
 };
 const motion=cookie=>call(null,cookie,'motion');
 return {sim,db,formal,p,ordinary,env,operator,identity,op,call,grant,login,extract,motion,
  reset(){owner=withExclusiveIsolationProof(new ExclusiveIsolatedMotionOwner(ctx,inner),inner)}};
}
test('operator grant → one-use same-origin exchange → actual signed isolated gateway; stable role scope on rotation, old token and repeat exchange denied, operator revokes',async t=>{
 const f=await setup(t);
 const ordinary=cookieName+'='+f.ordinary.token,preexisting=cookieName+'='+f.p.token;
 assert.equal((await f.motion(ordinary)).status,401);assert.equal((await f.motion(preexisting)).status,401);
 const code=await f.grant();
 assert.equal(f.db.prepare('SELECT code_hash FROM isolated_login_grants').get().code_hash,await hash(code));
 assert.equal((await f.call({op:'exchange',code},'', 'session','https://other.invalid')).status,403);
 const exchanged=await f.login(code);assert.equal(exchanged.status,200);const token=f.extract(exchanged);
 assert.ok(!(await exchanged.json()).token,'no raw session in response body');
 const initial=await f.motion(token),missing=await initial.json();assert.equal(initial.status,409);
 assert.equal(missing.code,'position-not-established');assert.equal(missing.worldDomain,'isolated-motion-v1');assert.match(missing.pilotScope,/^[0-9a-f]{64}$/);
 assert.equal((await f.login(code)).status,401);
 const stored=f.db.prepare('SELECT token_hash,user_id FROM sessions').all();
 assert.equal(stored.length,1);assert.equal(stored[0].token_hash,await hash(token.split('=')[1]));assert.equal(stored[0].user_id,f.p.id);
 const nextCode=await f.grant(),rotated=await f.login(nextCode);assert.equal(rotated.status,200);const nextToken=f.extract(rotated);
 assert.notEqual(token,nextToken);
 assert.equal((await f.motion(token)).status,401);
 f.reset();const same=await f.motion(nextToken),after=await same.json();assert.equal(same.status,409);assert.equal(after.pilotScope,missing.pilotScope);
 assert.equal((await f.op('revoke')).status,200);const ended=await f.motion(nextToken);assert.equal(ended.status,401);
 assert.ok(!Object.hasOwn(await ended.json(),'pilotScope'));
 assert.equal(f.db.prepare('SELECT count(*) n FROM sessions').get().n,0);
 assert.equal(f.formal.db.prepare('SELECT count(*) n FROM sessions').get().n,1);
});
test('operator explicit scope, old/pending/expired code and concurrent exchange fail closed; logout kills exact issued cookie',async t=>{
 const f=await setup(t);
 assert.equal((await f.op('issue',{},'wrong')).status,403);
 assert.equal((await f.op('issue',{uid:f.ordinary.id})).status,403);
 assert.equal((await f.op('issue',{},'wrong',{...f.operator,XILE_DB:f.formal.XILE_DB})).status,404);
 const old=await f.grant(),latest=await f.grant();assert.equal((await f.login(old)).status,401);
 const [r1,r2]=await Promise.all([f.login(latest),f.login(latest)]);assert.deepEqual([r1.status,r2.status].sort(),[200,401]);
 const won=r1.status===200?r1:r2,token=f.extract(won);assert.equal(f.db.prepare('SELECT count(*) n FROM sessions').get().n,1);
 const logout=await f.call({op:'logout'},token);assert.equal(logout.status,200);assert.match(logout.headers.get('Set-Cookie'),/Max-Age=0; Secure; HttpOnly; SameSite=Strict; Path=\/$/);
 assert.equal((await f.motion(token)).status,401);
 const stale='f'.repeat(64),now=Date.now();
 f.db.prepare('INSERT INTO isolated_login_grants(code_hash,domain,uid,cid,generation,issued_ms,expires_ms) VALUES(?,?,?,?,?,?,?)')
 .run(await hash(stale),f.identity.domain,f.p.id,f.identity.cid,1,now-4000,now-1000);
 assert.equal((await f.login(stale)).status,401);
 const pending=await f.grant();
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE entity_id=?").run(f.p.id);
 assert.equal((await f.login(pending)).status,403);assert.equal((await f.op('issue')).status,403);
});


// Only DOM/input/event and browser cookie storage are emulated. Exchange,
// revoke, cookie issuance, managed session validity and both capability
// probes traverse the existing real #365 wrapper and signed gateway.
class E extends EventTarget{
 constructor(tag){super();this.tag=tag;this.children=[];this.style={};this.dataset={};this.open=false;this.value=''}
 setAttribute(){}
 append(...els){this.children.push(...els);if(this.tag==='select'&&!this.value)this.value=els[0].value}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
const until=async(fn,msg)=>{
 for(let i=0;i<2000;i++){if(fn())return;await new Promise(r=>setTimeout(r,10))}
 assert.fail(msg)
};
test('actual managed login UI consumes code once, re-probes bus/lake, clears only isolated cookie on logout, replay rejected',async t=>{
 const f=await setup(t),dom=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new E('body'),hidden:false});
 dom.createElement=tag=>Object.assign(new E(tag),{ownerDocument:dom});
 const host=dom.createElement('div'),ordinary='__Host-xile_session='+f.ordinary.token;
 let isolated='',changes=0;const calls=[];
 const transport=async(url,opts)=>{
  assert.ok([isolatedSessionPath,isolatedMotionPath,isolatedLakePath].includes(url));
  assert.equal(opts.credentials,'same-origin');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
  const msg=opts.body?JSON.parse(opts.body):null,extra={};
  if(opts.headers['X-Xile-Pilot-Scope'])extra['X-Xile-Pilot-Scope']=opts.headers['X-Xile-Pilot-Scope'];
  if(msg?.op==='exchange')assert.equal(input.value,'');
  const r=await f.call(msg,[ordinary,isolated].filter(Boolean).join('; '),url.slice(prefix.length),site,f.env,extra);
  // The test transport is a cookie jar, like the browser. The UI never reads
  // Set-Cookie or receives a session in response JSON.
  if(url===isolatedSessionPath&&r.status===200){
   if(msg?.op==='exchange')isolated=f.extract(r);
   if(msg?.op==='logout'){assert.match(r.headers.get('Set-Cookie'),/Max-Age=0; Secure; HttpOnly/);isolated=''}
  }
  calls.push({url,method:opts.method,op:msg?.op??null,status:r.status});return r
 };
 const request=serializeIsolatedAdmission(transport),ordinaryScope='a'.repeat(64);
 const shared={host,scope:()=>ordinaryScope,canEnter:()=>true,request,paint:()=>{}};
 const bus=installPrivateMotionUI(shared),lake=installIsolatedLakeUI(shared);
 const login=installIsolatedLoginUI({...shared,enabled:true,onChange:()=>{
  changes++;bus.close();lake.close();bus.refresh(true);lake.refresh(true)
 }});
 t.after(()=>{bus.close();lake.close();login.close()});
 const [busEntry,lakeEntry,loginEntry]=host.children,[busDialog,lakeDialog,loginDialog]=dom.body.children;
 const [heading,note,form,status,logout,close]=loginDialog.children,[label]=form.children,[input]=label.children;
 bus.refresh();lake.refresh();await until(()=>calls.length>=2,'initial denied probes missing');
 assert.deepEqual(calls.map(c=>c.status),[401,401]);assert.ok(busEntry.hidden&&lakeEntry.hidden);
 const code=await f.grant();assert.ok(loginEntry.onclick());input.value=code;
 const send=()=>{const event=new Event('submit',{cancelable:true});form.dispatchEvent(event);assert.ok(event.defaultPrevented)};
 send();assert.equal(input.value,'');input.value=code;send();assert.equal(input.value,'');
 await until(()=>changes===1&&calls.length>=5&&!busEntry.hidden,'successful isolated login did not re-probe');
 assert.equal(loginDialog.open,false);assert.equal(calls.filter(c=>c.op==='exchange').length,1);
 assert.ok(lakeEntry.hidden,'lake must not open without a committed park foot');
 assert.deepEqual(calls.slice(2,5).map(c=>[c.url,c.status]),[[isolatedSessionPath,200],[isolatedMotionPath,409],[isolatedLakePath,409]]);
 assert.equal(f.db.prepare('SELECT count(*) n FROM sessions').get().n,1);
 assert.ok(loginEntry.onclick());assert.ok(await logout.onclick());
 await until(()=>changes===2&&calls.length>=8,'isolated logout did not re-probe');
 assert.ok(busEntry.hidden&&lakeEntry.hidden);assert.equal(isolated,'');assert.equal(f.db.prepare('SELECT count(*) n FROM sessions').get().n,0);
 assert.deepEqual(calls.slice(5,8).map(c=>[c.url,c.status]),[[isolatedSessionPath,200],[isolatedMotionPath,401],[isolatedLakePath,401]]);
 assert.equal(f.formal.db.prepare('SELECT count(*) n FROM sessions').get().n,1);
 assert.ok(loginEntry.onclick());input.value=code;send();assert.equal(input.value,'');
 await until(()=>changes===3&&calls.length>=11,'replay rejection did not re-probe');
 assert.equal(calls.filter(c=>c.op==='exchange').at(-1).status,401);
 assert.ok(busEntry.hidden&&lakeEntry.hidden);assert.match(status.textContent,/未获确认/);
 assert.ok(!status.textContent.includes(code),'one-time code echoed');
 assert.equal(f.formal.db.prepare('SELECT count(*) n FROM sessions').get().n,1)
});
