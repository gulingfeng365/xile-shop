import assert from 'node:assert/strict';
import test from 'node:test';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

const initial=120*shiftMs,door='https://isolated-lineage.invalid/api/world/world63/home-build';
const fixtureEvent='historical-terminal-001',previousCid='registered-life-old',newborn='registered-life-next';
const auth=who=>who?{Cookie:'__Host-xile_session='+who.token}:{};
const query=(db,name)=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();
const balances=db=>Object.fromEntries(['users','sessions','bank_accounts','bank_events','wallet_ledger','orders','order_items','society_presence']
 .map(n=>[n,query(db,n)]));
const world=db=>Object.fromEntries(['society_world','society_entities','society_receipts'].map(n=>[n,query(db,n)]));
const copy=x=>JSON.parse(JSON.stringify(x));
const assetBody=p=>{const {cid,generation,health,incident,lifeStatus,deceased,...assets}=copy(p);delete assets.leasedHomeBuild.leaseKey;return assets};
const passes=async(r,status)=>{const body=await r.json();assert.equal(r.status,status,JSON.stringify(body));return body};
const ordinary=world63CutoverRouter(world63OwnerEntry({}));

async function setup(t){
 const fixture=createIsolatedLineageHomeFixture(initial),{env}=fixture,db=env.db;
 t.after(()=>db.close());
 const a=await guest(db,1530),b=await guest(db,530);
 const state=create(initial);
 const units=[wards.findIndex(x=>x.city===0),wards.findIndex(x=>x.city===1)];
 for(const [i,u] of [a,b].entries())assert.equal(act(state,u.id,{type:'lease',unit:units[i]}),-60);
 Object.assign(state.people[a.id],{cid:previousCid,generation:2});
 state.people[a.id].bag[6]=3;
 Object.assign(state.people[b.id],{cid:'other-existing-cid',generation:2});
 const receipt=(by,id,cmd,delta,v)=>env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(by,id,cmd,delta,v,initial);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const epoch='national-initial-world.formal.v2';
 await env.XILE_DB.batch([receipt('',epoch,'initial-national-world',0,2),...writeState(env.XILE_DB,state,2)]);
 for(const [i,u] of [a,b].entries()){
  const r=await readState(env.XILE_DB);
  await env.XILE_DB.batch([receipt(u.id,'fixture-rent-'+i,JSON.stringify({type:'lease',unit:units[i]}),-60,r.version+1),
   ...writeState(env.XILE_DB,r.state,r.version+1,r.previous)]);
 }
 const home=(u,body)=>ordinary.fetch(new Request(door,{method:body?'POST':'GET',
  headers:{...auth(u),Origin:'https://isolated-lineage.invalid','X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const old=await passes(await home(a),200);
 old.plan.floor=1;
 const saved=await passes(await home(a,{eventId:'fixture-valid-layout',revision:0,layoutScope:old.layoutScope,plan:old.plan}),200);
 assert.equal(saved.revision,1);
 const edit=async fn=>{
  const r=await readState(env.XILE_DB);fn(r.state.people[a.id],r.state.people[b.id],r.state);
  await env.XILE_DB.batch(writeState(env.XILE_DB,r.state,r.version+1,r.previous));
 };
 // Historical synthetic rows only; never drive an injury/death action.
 await edit(p=>{p.lifeStatus='deceased';p.deceased=true;p.health=0});
 const {state:terminal}=await readState(env.XILE_DB),person=terminal.people[a.id];
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(
  fixtureEvent,a.id,fixture.world,epoch,initial,initial,previousCid,2,JSON.stringify(person.lease),newborn);
 const submit=(who=a,overrides={})=>fixture.apply(new Request(fixture.endpoint,{method:'POST',
  headers:{...auth(who),'Content-Type':'application/json'},
  body:JSON.stringify({event:fixtureEvent,nextCid:newborn,world:fixture.world,...overrides})}));
 return {fixture,env,db,a,b,home,saved,submit,edit,person};
}

(national?test:test.skip)('same UID native lineage commits once, keeps old paid lease layout, inventory, and balances unchanged',async t=>{
 const {db,env,a,b,home,saved,submit,person}=await setup(t),economy=balances(db);
 const neighbor=await passes(await home(b),200),snapshot=await readState(env.XILE_DB);
 await passes(await home(a),403);
 const racing=await Promise.all([submit(),submit()]);
 assert.equal(racing.filter(r=>r.status===201).length,1);
 assert.ok(racing.every(r=>[200,201,409].includes(r.status)));
 assert.deepEqual(await passes(await submit(),200),{status:'already-recorded'});
 const after=await readState(env.XILE_DB),p=after.state.people[a.id];
 assert.equal(after.version,snapshot.version+1);
 assert.equal(p.cid,newborn);assert.equal(p.generation,3);assert.equal(p.health,100);
 assert.notEqual(p.leasedHomeBuild.leaseKey,person.leasedHomeBuild.leaseKey);
 assert.deepEqual(assetBody(p),assetBody(person));
 assert.deepEqual(p.lease,person.lease);assert.equal(p.bag[6],3);
 assert.deepEqual(after.state.people[b.id],snapshot.state.people[b.id]);
 assert.deepEqual(balances(db),economy);
 const visible=await passes(await home(a),200);
 assert.notEqual(visible.layoutScope,saved.layoutScope);
 assert.deepEqual({...visible,layoutScope:saved.layoutScope},saved);
 assert.deepEqual(await passes(await home(b),200),neighbor);
 const receipts=db.prepare("SELECT actor,delta FROM society_receipts WHERE request_id LIKE 'isolated-lineage-home:%'").all();
 assert.deepEqual(copy(receipts),[{actor:a.id,delta:0}]);
});

(national?test:test.skip)('foreign account, bogus CID, foreign world/epoch, duplicate CID and expired lease never change game data',async t=>{
 const {db,fixture,b,submit,edit,person}=await setup(t);
 const noWrite=async (run,status)=>{const s=world(db),money=balances(db);await passes(await run(),status);
  assert.deepEqual(world(db),s);assert.deepEqual(balances(db),money)};
 await noWrite(()=>submit(null),401);await noWrite(()=>submit(b),403);
 await noWrite(()=>submit(undefined,{nextCid:'arbitrary-reservation'}),403);
 await noWrite(()=>submit(undefined,{world:'another-world'}),400);
 db.prepare("UPDATE fixture_lineage SET epoch_ms=epoch_ms+1").run();
 await noWrite(()=>submit(),409);
 db.prepare("UPDATE fixture_lineage SET epoch_ms=epoch_ms-1").run();
 await edit((_,p)=>{p.cid=newborn});
 await noWrite(()=>submit(),409);
 await edit((_,p)=>{p.cid='other-existing-cid';p.lease=structuredClone(person.lease)});
 await noWrite(()=>submit(),409);
 await edit((p,q)=>{delete q.lease;p.leasedHomeBuild.leaseKey='invalid-scope'});
 await noWrite(()=>submit(),409);
 await edit(p=>{p.leasedHomeBuild.leaseKey=person.leasedHomeBuild.leaseKey});
 fixture.clock(person.lease.until*shiftMs);
 await noWrite(()=>submit(),409);
});

(national?test:test.skip)('failure after receipt insertion rolls back the entire bridge and can be safely retried',async t=>{
 const {db,a,home,submit}=await setup(t),before=world(db),money=balances(db);
 db.exec(`CREATE TRIGGER fixture_abort_home_bridge BEFORE INSERT ON society_entities
  WHEN NEW.kind='people' AND json_extract(NEW.body,'$.generation')=3
  BEGIN SELECT RAISE(ABORT,'fixture-layout-write-failed'); END;`);
 assert.deepEqual(await passes(await submit(),503),{code:'rollback'});
 assert.deepEqual(world(db),before);assert.deepEqual(balances(db),money);
 await passes(await home(a),403);
 db.exec('DROP TRIGGER fixture_abort_home_bridge');
 await passes(await submit(),201);
 assert.equal((await passes(await home(a),200)).revision,1);
 assert.deepEqual(balances(db),money);
});
