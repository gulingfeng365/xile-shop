import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildIsolatedBootstrap,fixtureDB} from './build-world63-isolated-bootstrap.mjs';
import {ExclusiveIsolatedMotionOwner} from '../development/society/world63-exclusive-isolated-owner.mjs';
import {withExclusiveIsolationProof} from '../development/society/world63-isolated-motion-gateway.mjs';
import {withProvisionedIsolatedGateway,isolatedLoginOperator} from '../development/society/world63-isolated-login.mjs';
import {apricotTiming} from '../site/city2d-apricot-timing.js';
const config={domain:'qa-isolated-domain-fixture',uid:'qa-isolated-user-fixture',cid:'qa-isolated-life-fixture',
 worldMs:1802480205842,revision:1,createdAt:'2026-12-23T00:00:00Z'};

test('two generated SQL bundles import independently; actual scoped test login and first placement use real enrolled birth proof; existing destination refused before mutation',async t=>{
 const out=await buildIsolatedBootstrap(config);
 assert.equal(out.manifest.sessions,0);assert.equal(out.manifest.grants,0);
 assert.equal(out.manifest.worldVersion,2);assert.equal(out.manifest.people,1);assert.equal(out.manifest.firms,756);
 assert.equal(out.manifest.npcs,3780);assert.equal(out.manifest.vehicles,5);assert.equal(out.manifest.seats,180);
 const db=new DatabaseSync(':memory:'),registry=new DatabaseSync(':memory:'),existing=new DatabaseSync(':memory:');
 t.after(()=>{db.close();registry.close();existing.close()});
 existing.exec('CREATE TABLE sentinel(id INTEGER);INSERT INTO sentinel VALUES(11)');
 assert.throws(()=>existing.exec(out.simulation),/malformed JSON/);
 assert.deepEqual(existing.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name),['sentinel']);
 assert.equal(existing.prepare('SELECT id FROM sentinel').get().id,11);
 assert.throws(()=>existing.exec(out.registry),/malformed JSON/);
 db.exec(out.simulation);registry.exec(out.registry);
 assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM isolated_login_grants').get().n,0);
 assert.equal(db.prepare('SELECT balance FROM users').get().balance,0);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts').get().deposit,0);
 assert.equal(db.prepare('SELECT password_hash FROM users').get().password_hash,'!disabled-isolated-login!');
 assert.equal(db.prepare('SELECT count(*) n FROM world63_birth_motion_origin').get().n,1);
 assert.throws(()=>db.exec(out.simulation),/malformed JSON/);
 assert.throws(()=>registry.exec(out.registry),/malformed JSON/);
 // Only disposable local fixture credentials are generated below, AFTER
 // import. None exist in the output SQL or in an externally connected DB.
 const key=crypto.randomUUID()+crypto.randomUUID(),secret=crypto.randomUUID()+crypto.randomUUID(),
   XILE_DB=fixtureDB(db),isolatedRegistry=fixtureDB(registry),site='https://fixture.invalid';
 const ms=apricotTiming[6].offset+apricotTiming[6].period+766901-75000;
 const WORLD_CLOCK={fetch:()=>Response.json({worldMs:config.worldMs+Math.floor(ms*1.5),motionMs:ms,rate:1.5,
   protocol:'world63-dual-phase-v1',paused:false,revision:config.revision+1})};
 const inner={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:XILE_DB,
   WORLD63_ISOLATED_SCENE_DB:isolatedRegistry,WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,
   WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD_CLOCK};
 const ctx={waitUntil(){},storage:{a:null,async getAlarm(){return this.a},async setAlarm(a){this.a=a},async deleteAlarm(){this.a=null}}};
 const bound=withExclusiveIsolationProof(new ExclusiveIsolatedMotionOwner(ctx,inner),inner);
 const op={WORLD63_ISOLATED_LOGIN_ROLLOUT:'operator-approved-v1',WORLD63_LOGIN_ISOLATED_DB:XILE_DB,
   WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD63_ISOLATED_OPERATOR_KEY:key};
 const grantResponse=await isolatedLoginOperator.fetch(new Request('https://isolated-operator.internal/v1/isolated-login',{
   method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},
   body:JSON.stringify({op:'issue',domain:config.domain,uid:config.uid,cid:config.cid,generation:1})}),op);
 assert.equal(grantResponse.status,201);
 const grant=await grantResponse.json();
 const outer={WORLD63_ISOLATED_LOGIN_ROLLOUT:'operator-approved-v1',WORLD63_ISOLATED_GATEWAY_ROLLOUT:'owner-approved-v1',
   WORLD63_ISOLATED_GATEWAY_ORIGIN:site,WORLD63_GATEWAY_ISOLATED_DB:XILE_DB,
   WORLD63_ISOLATED_SCENE_DOMAIN:config.domain,WORLD63_ISOLATED_SCOPE_KEY:secret,WORLD63_ISOLATED_MOTION:bound};
 const gateway=withProvisionedIsolatedGateway({fetch:()=>new Response('base')});
 const prefix='/api/world/world63/isolated-motion-v1/';
 const request=(path,body=null,cookie='')=>gateway.fetch(new Request(site+prefix+path,{method:body?'POST':'GET',
   headers:{cookie,'X-Xile-Map-Mode':'national-63',...(body?{'content-type':'application/json',origin:site}:{})},
   ...(body?{body:JSON.stringify(body)}:{})}),outer);
 const exchanged=await request('session',{op:'exchange',code:grant.code});assert.equal(exchanged.status,200);
 const cookie=exchanged.headers.get('Set-Cookie').split(';')[0];
 const absent=await request('motion',null,cookie);assert.equal(absent.status,409);
 assert.equal((await absent.json()).code,'position-not-established');
 const placed=await request('motion',{op:'place'},cookie),body=await placed.json();
 assert.equal(placed.status,200,JSON.stringify(body));assert.equal(body.worldDomain,'isolated-motion-v1');
 assert.deepEqual([body.x,body.y],[out.manifest.x,out.manifest.y]);
 const row=db.prepare('SELECT uid,cid,x,y,seq FROM world63_bus_motion').get();
 assert.deepEqual([row.uid,row.cid,row.x,row.y,row.seq],[config.uid,config.cid,out.manifest.x,out.manifest.y,0]);
});
test('reject arbitrary public-looking identity and mismatched provisioning metadata',async()=>{
 await assert.rejects(buildIsolatedBootstrap({...config,uid:'formal-user-id'}),/explicit isolated identity/);
 await assert.rejects(buildIsolatedBootstrap({...config,cid:config.uid}),/explicit isolated identity/);
 await assert.rejects(buildIsolatedBootstrap({...config,createdAt:'2025-01-01T00:00:00Z'}),/explicit isolated identity/);
});
