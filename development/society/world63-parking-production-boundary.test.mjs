import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63CutoverRouter} from './world63-cutover-router.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {fleet} from '../../site/city2d-fleet.js';
import {coreX,coreY} from '../../site/city2d-grid.js';

const api='/api/world/world63/society';
const origin='https://parking-fixture.invalid';
const at=1802479753842;
const model=fleet.findIndex(row=>row[4]==='sedan');
const epoch={request_id:'national-initial-world.formal.v1',world_ms:at};
const snapshot=(db,tables)=>Object.fromEntries(tables.map(name=>[name,db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all()]));

test('canonical owner API does not turn an existing title or its ordinary street presence into a parking record',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(); t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:Math.floor(at/50),paused:false,rate:1.5,revision:1,protocol:'world63-dual-phase-v1'})}});
 const [a,b]=await Promise.all([guest(env.db,100),guest(env.db,100)]);
 const state=create(at);
 state.people[a.id]={...newBlankPlayer(),cid:'registered-fixture-person',generation:2,
  caravan:{city:0,plate:'杏·12345',model,purchased:at-1,rentedUntil:at+86400000,condition:100}};
 state.people[b.id]={...newBlankPlayer(),cid:'different-fixture-person',generation:2};
 env.db.prepare("INSERT INTO society_receipts VALUES('',?, 'initial-national-world',0,1,?)")
  .run(epoch.request_id,at);
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 const app=world63CutoverRouter(world63OwnerEntry({}));
 const call=(who,path=api,payload)=>app.fetch(new Request(origin+path,{
  method:payload?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+who.token,Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  ...(payload?{body:JSON.stringify(payload)}:{})
 }),env);
 const get=async(who)=>{
  const response=await call(who);assert.equal(response.status,200,await response.clone().text());return response.json();
 };
 const owner=await get(a),guestView=await get(b);
 assert.equal(owner.me.cid,'registered-fixture-person');
 assert.equal(activeDepotTitle(owner,()=>true)?.plate,'杏·12345');
 assert.notEqual(owner.visualReturnScope,guestView.visualReturnScope);
 assert.equal(activeDepotTitle(guestView,()=>true),null);
 const intrinsic=['society_world','society_entities','society_receipts','bank_accounts','wallet_ledger'];
 const before=snapshot(env.db,intrinsic);
 assert.equal((await call(a,api+'/parking')).status,404);
 assert.equal((await call(a,api+'/parking',{type:'park'})).status,404);
 const p=await call(a,api+'/presence',{room:'street',x:coreX,y:coreY,vehicle:true,style:'sedan',brake:true});
 assert.equal(p.status,200,await p.clone().text());
 assert.equal(env.db.prepare('SELECT vehicle FROM society_presence WHERE actor=?').get(a.id).vehicle,1);
 const after=await get(a);
 assert.equal(activeDepotTitle(after,()=>true)?.key,activeDepotTitle(owner,()=>true)?.key);
 assert.equal(Object.hasOwn(after,'recordedParking'),false);
 assert.equal(Object.hasOwn(await get(b),'recordedParking'),false);
 assert.deepEqual(snapshot(env.db,intrinsic),before);
});

test('legacy visual scope isolates generation and UID but is not an exact CID binding',async()=>{
 const one={cid:'fixture-role-A',generation:4},other={cid:'fixture-role-B',generation:4};
 const scope=await world63VisualReturnScope(null,'same-owner',one,epoch);
 assert.match(scope,/^[a-f0-9]{64}$/);
 // This is a documented limit of the existing visual-resume namespace, not a
 // desired guarantee of a future authoritative parking reader.
 assert.equal(scope,await world63VisualReturnScope(null,'same-owner',other,epoch));
 assert.notEqual(scope,await world63VisualReturnScope(null,'same-owner',{...one,generation:5},epoch));
 assert.notEqual(scope,await world63VisualReturnScope(null,'other-owner',one,epoch));
});
