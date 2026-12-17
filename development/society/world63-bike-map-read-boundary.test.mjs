import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63CutoverRouter} from './world63-cutover-router.mjs';

const api='/api/world/world63/society';
const bag=api+'/official-backpack',origin='https://app-read-fixture.invalid';
const at=1802479753842;
// This only names the two fixture order lines. It is not a merchant catalog
// setup, SKU approval, asset title, order fulfillment, or a checkout.
const descriptor={id:'fixture-two-wheel-read-only',name:'隔离测试两轮记录',quantity:1};
const records=['orders','order_items','wallet_ledger','bank_accounts','society_world','society_entities','society_receipts'];
const recordView=db=>Object.fromEntries(records.map(name=>[name,db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all()]));
test('official purchase history cannot materialize or bind a two-wheel map body',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox();t.after(()=>env.db.close());
 env.db.exec(readFileSync(new URL('../../database/migrations/nutrition.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:Math.floor(at/50),revision:1,rate:1.5,paused:false,protocol:'world63-dual-phase-v1'})}});
 const paid=await guest(env.db,100),unpaid=await guest(env.db,100),bystander=await guest(env.db,100);
 const state=create(at);
 for(const [actor,role] of [[paid,'paid-original'],[unpaid,'unpaid-original'],[bystander,'bystander']])
  state.people[actor.id]={...newBlankPlayer(),cid:role,generation:4};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(at);
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 // Preserve the exact actual checkout table shapes, one fixture with the
 // matching purchase ledger row and one devoid of any payment.
 for(const [actor,id] of [[paid,'ref-paid'],[unpaid,'ref-unpaid']]){
  env.db.prepare("INSERT INTO orders VALUES(?,?,?,25,'2001')").run(id,actor.id,'isolated-'+id);
  env.db.prepare("INSERT INTO order_items VALUES(?,?,?,?,25,1,25)").run('line-'+id,id,descriptor.id,descriptor.name);
 }
 env.db.prepare("INSERT INTO wallet_ledger VALUES('fixture-paid-ledger',?,-25,'purchase','ref-paid','','2001')").run(paid.id);
 const app=world63CutoverRouter(world63OwnerEntry({}));
 const get=(actor,path)=>app.fetch(new Request(origin+path,{headers:{
  'X-Xile-Map-Mode':'national-63',...(actor?{Cookie:'__Host-xile_session='+actor.token}:{})
 }}),env);
 const json=async(actor,path)=>{
  const r=await get(actor,path);assert.equal(r.status,200,await r.clone().text());return r.json()
 };
 const pre=recordView(env.db);
 assert.deepEqual((await json(paid,bag)).items,[descriptor]);
 assert.deepEqual((await json(unpaid,bag)).items,[descriptor]);
 assert.deepEqual((await json(bystander,bag+'?uid='+paid.id)).items,[]);
 assert.equal((await get(null,bag)).status,401);
 assert.equal((await get(paid,bag+'?sku='+descriptor.id)).status,400);
 assert.equal((await get(paid,api+'/owned-bicycle')).status,404);
 const before=await json(paid,api);
 assert.equal(before.me.cid,'paid-original');
 assert.equal(Object.hasOwn(before,'officialBicycle'),false);
 assert.deepEqual(recordView(env.db),pre);
 state.people[paid.id].cid='different-current-role';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,2));
 const rebound=await json(paid,api);
 assert.equal(rebound.me.cid,'different-current-role');
 assert.equal(Object.hasOwn(rebound,'officialBicycle'),false);
 assert.deepEqual((await json(paid,bag)).items,[descriptor],'order history stays at the account level');
 const post=recordView(env.db);
 for(const row of ['orders','order_items','wallet_ledger','bank_accounts','society_receipts'])
  assert.deepEqual(post[row],pre[row]);
 const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 assert.match(map,/const cycleRack=world63FixturePlay\?createTwoWheelRack\(coreX,coreY\):\[\]/);
 assert.match(map,/if\(world63FixturePlay\)\{\s*const controls=\$\('tools'\),entry=button\('两轮车'/);
});
