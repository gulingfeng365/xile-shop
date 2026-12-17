// Housing-specific regression. The existing policy and world progression
// are not mocked; only the database and signed clock are isolated fixtures.
import assert from 'node:assert/strict';
import {test} from 'node:test';
process.env.CITY_NATIONAL='1';
const {apartment,wards}=await import('../../site/city2d-atlas.js');
const {shiftMs}=await import('../../site/city2d-jobs.js');
const {create,advance}=await import('./model.mjs');
const {newBlankPlayer}=await import('./player-shape.mjs');
const {guest,sandbox}=await import('./preview.mjs');
const {readState,writeState}=await import('./storage.mjs');
const {world63CutoverRouter}=await import('./world63-cutover-router.mjs');
const {world63OwnerEntry}=await import('./world63-owner-entry.mjs');

const origin='https://world63-lease-rollback.invalid',world='/api/world/world63/society',build='/api/world/world63/home-build';
const app=world63CutoverRouter(world63OwnerEntry({}));
const inspect=db=>Object.fromEntries(['society_world','society_entities','society_receipts','bank_accounts',
 'bank_events','wallet_ledger','orders','order_items'].map(name=>[name,db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all()]));
const money=(db,uid)=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
const json=async(res,status)=>{
 const body=await res.json();assert.equal(res.status,status,JSON.stringify(body).slice(0,1000));return body
};
test('failed final world-head insert rolls back lease debit, expired room layout, receipts and catch-up together',async t=>{
 const open=1999*shiftMs,env=sandbox(),a=await guest(env.db,600);
 t.after(()=>env.db.close());
 let worldMs=open;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs,motionMs:worldMs-open,revision:11,rate:1.5,paused:false})}});
 // Begin on an already operating economy, so this test isolates the
 // transaction path rather than an unrelated first-NPC-recruitment refusal.
 const seed=create(open-shiftMs);
 advance(seed,open,new Map());
 seed.people[a.id]={...newBlankPlayer(),cid:'fixture-rent-life',generation:1};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(seed));
 env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,open),...writeState(env.XILE_DB,seed,2)]);
 const route=(url,input)=>app.fetch(new Request(origin+url,{method:input?'POST':'GET',
  headers:{Origin:origin,Cookie:'__Host-xile_session='+a.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  ...(input?{body:JSON.stringify(input)}:{})}),env);
 const target=wards.findIndex(w=>w.city===1);
 await json(await route(world,{type:'lease',request:'rent-old-apartment',unit:0}),200);
 assert.equal(money(env.db,a.id),540);
 const layout=await json(await route(build),200);
 const saved=await json(await route(build,{eventId:'keep-prior-rental-layout',revision:layout.revision,
  layoutScope:layout.layoutScope,plan:{...layout.plan,floor:1}}),200);
 const old=(await readState(env.XILE_DB)).state.people[a.id];
 assert.equal(old.lease.until,1999+42);assert.equal(saved.revision,1);
 const previous=inspect(env.db);
 worldMs=old.lease.until*shiftMs; // Drive the Worker clock, never set state.tick/now.
 const denied=await json(await route(build),403);
 assert.equal(denied.code,'lease','clock verifies the old lease is over independently of processed state');
 const renewal={type:'lease',request:'rent-fresh-apartment',unit:target};
 env.db.exec(`CREATE TRIGGER fixture_reject_lease_head BEFORE INSERT ON society_world
  WHEN EXISTS(SELECT 1 FROM society_receipts WHERE request_id='rent-fresh-apartment' AND delta=-60)
  BEGIN SELECT RAISE(ABORT,'fixture rent head rollback'); END;`);
 await json(await route(world,renewal),503);
 assert.deepEqual(inspect(env.db),previous,'bank trigger, full catch-up, current home scope, and receipt all roll back');
 assert.deepEqual((await readState(env.XILE_DB)).state.people[a.id].leasedHomeBuild,old.leasedHomeBuild);
 env.db.exec('DROP TRIGGER fixture_reject_lease_head');
 await json(await route(world,renewal),200);
 const after=await readState(env.XILE_DB),newPerson=after.state.people[a.id];
 assert.equal(newPerson.lease.unit,target);assert.equal(after.state.tick,old.lease.until);
 assert.deepEqual(newPerson.leasedHomeBuild,old.leasedHomeBuild,'the prior layout remains stored privately rather than being transferred');
 const newHome=await json(await route(build),200);
 assert.equal(newHome.unit,apartment(target).id+':1');assert.equal(newHome.revision,0);assert.notEqual(newHome.layoutScope,saved.layoutScope);
 assert.equal(money(env.db,a.id),480);
 const committed=inspect(env.db);
 await json(await route(world,renewal),200);
 assert.deepEqual(inspect(env.db),committed,'one confirmed debit, even after repeating the same POST');
 const charges=env.db.prepare('SELECT request_id,delta FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version').all(a.id);
 assert.deepEqual(charges.map(r=>[r.request_id,r.delta]),[['rent-old-apartment',-60],['rent-fresh-apartment',-60]]);
});
