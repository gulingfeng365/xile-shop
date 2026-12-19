import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {apricotBus} from '../../../site/city2d-physical-bus.js';
import {federalAvenueBus} from '../../../site/city2d-federal-bus.js';
import {jobAt} from '../../../site/city2d-jobs.js';
import {national} from '../../../site/city2d-grid.js';

(national?test:test.skip)('a regular company owner can verify their company projection but not infer authority or costs for an unpriced physical bus route',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [owner,dispatcher,visitor]=await Promise.all([guest(env.db),guest(env.db),guest(env.db)]);
 const now=21600000,state=create(now),firm=8,operator=state.firms[firm];
 assert.equal(operator.sector,8);assert.match(operator.name,/货运站/);
 // The isolated fixture grants ordinary existing enterprise ownership, not a
 // transit policymaker, a special fare permit or any production entitlement.
 operator.owner=owner.id;
 state.people[owner.id]=newBlankPlayer();
 state.people[dispatcher.id]={...newBlankPlayer(),firm,role:3};
 state.people[visitor.id]=newBlankPlayer();
 operator.staff=[dispatcher.id];
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const app=world63OwnerEntry({}),origin='https://isolated-transit-business-read.invalid';
 const get=(user,query='')=>app.fetch(new Request(origin+'/api/world/world63/society'+query,{
  headers:{origin,'X-Xile-Map-Mode':'national-63',...(user?{Cookie:'__Host-xile_session='+user.token}:{})}
 }),env);
 const total=()=>env.db.prepare("SELECT total_changes() n, (SELECT COUNT(*) FROM society_receipts) receipts").get();
 const before=total(),own=await get(owner),staff=await get(dispatcher),publicRead=await get(visitor,'?firm=8&operator='+owner.id);
 assert.deepEqual([own.status,staff.status,publicRead.status],[200,200,200]);
 assert.equal((await get()).status,401);
 const o=await own.json(),d=await staff.json(),v=await publicRead.json();
 assert.deepEqual([o.firms[firm].mine,d.firms[firm].mine,v.firms[firm].mine],[true,false,false]);
 assert.equal(d.me.firm,firm);
 assert.equal(jobAt(d.firms[firm],d.me.role).title,'调度员');
 assert.equal(v.me.firm,null);
 for(const x of [o,d,v]){
  const view=x.firms[firm];
  assert.equal(view.cash,operator.cash,'shared company working cash is not a private route cost');
  assert.equal(view.dispatchReceipts,undefined,'no existing dispatch receipts were manufactured');
  for(const key of ['fareEdit','fareVersion','operatorLicence','routeOperatingCosts','routeTicketIncome'])
   assert.equal(view[key],undefined,'no route-specific authority or profit implied by company ownership');
 }
 for(const line of [apricotBus,federalAvenueBus]){
  assert.equal(line.mode,'公交');assert.equal(line.stops.length,2);
  for(const key of ['fare','price','fareVersion','operator','firm','costs'])
   assert.ok(!Object.hasOwn(line,key),'actual service geometry is not an approved fare or operator ledger');
 }
 assert.deepEqual(total(),before,'the three original GETs cannot price, transact or record demand');
});
