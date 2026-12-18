import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {address,cleanerFirm,cleanerRole,cleanerLobbyRoom,jobAt,fixedWorkers,shiftMs} from '../../site/city2d-jobs.js';
import {blocker} from '../../site/city2d-geometry.js';

async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());
 const [employee,other]=await Promise.all([guest(env.db,100),guest(env.db,100)]);
 const clock={worldMs:shiftMs*1000+500,motionMs:0,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(clock.worldMs);
 for(const q of [employee,other])state.people[q.id]=newBlankPlayer();
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),api='/api/world/world63/society',host='https://fixture-cleaning.invalid';
 const raw=(person,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+person.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const req=async (person,path,body)=>{const res=await raw(person,path,body);return {status:res.status,json:await res.json()}};
 const command=(person,type,request,params={})=>req(person,api,{type,request,...params});
 const spot=(person,room=cleanerLobbyRoom,x=420,y=490,vehicle=false)=>req(person,api+'/presence',{room,x,y,vehicle});
 return {env,employee,other,state,clock,command,spot,data:person=>req(person,api),hist:person=>req(person,api+'?feed=personal-journal')};
}
test('official cleaner application, physical lobby duty and real wage settle once without goods, extra job privileges or artificial roster',async t=>{
 const {env,employee,other,state,clock,command,spot,data,hist}=await fixture(t);
 const company=state.firms[cleanerFirm],salary=jobAt(company,cleanerRole).pay;
 assert.equal(company.name,address(0,9).name);assert.equal(company.name,'喜乐城营造社');
 assert.equal(state.npcs.length,fixedWorkers);
 assert.ok(!blocker(cleanerLobbyRoom,420,490,null,true));
 assert.equal((await command(employee,'apply','clean-wrong-firm',{firm:21,role:cleanerRole})).status,409);
 assert.equal((await command(employee,'apply','clean-found-application',{firm:cleanerFirm,role:cleanerRole})).json.me.role,cleanerRole);
 assert.equal((await command(other,'apply','clean-slot-is-held',{firm:cleanerFirm,role:cleanerRole})).status,409);
 assert.equal((await command(employee,'start','clean-remote-start',{room:cleanerLobbyRoom,x:420,y:490})).status,409);
 assert.equal((await spot(employee)).status,200);
 assert.equal((await command(employee,'start','clean-lobby-start')).status,200);
 assert.equal((await spot(employee,cleanerLobbyRoom,650,450)).status,200);
 assert.equal((await command(employee,'duty','clean-remote-duty',{room:cleanerLobbyRoom,x:420,y:490})).status,409);
 assert.equal((await spot(employee)).status,200);
 const before=(await data(employee)).json;
 const done=(await command(employee,'duty','clean-verified-duty')).json;
 assert.equal(done.me.work.done,true);assert.equal(done.me.work.escrow,salary);
 assert.equal(done.firms[cleanerFirm].cash,before.firms[cleanerFirm].cash-salary);
 assert.equal(done.firms[cleanerFirm].stock,before.firms[cleanerFirm].stock);
 assert.equal(done.firms[cleanerFirm].crew.length,5);
 assert.equal(done.firms[3].orders,before.firms[3].orders);
 assert.equal((await command(employee,'duty','clean-verified-duty')).json.replay,true);
 assert.equal((await command(employee,'duty','clean-second-duty')).status,409);
 assert.equal((await command(employee,'roadworks','clean-no-roadworks')).status,409);
 assert.equal((await command(employee,'pay','clean-not-yet-pay')).status,409);
 for(let i=0;i<24;i++){
  clock.worldMs+=600000;clock.motionMs+=400000;
  assert.equal((await spot(employee)).status,200);
  assert.equal((await command(employee,'pulse','clean-shift-pulse-'+i)).status,200);
 }
 const ready=(await data(employee)).json;
 assert.equal(ready.me.work.elapsed,shiftMs);
 const paid=await command(employee,'pay','clean-one-actual-wage');
 assert.equal(paid.status,200);assert.equal(paid.json.account.deposit,100+salary);
 assert.equal(paid.json.firms[cleanerFirm].cash,ready.firms[cleanerFirm].cash);
 assert.equal((await command(employee,'pay','clean-one-actual-wage')).json.replay,true);
 assert.equal((await command(employee,'pay','clean-try-second-wage')).status,409);
 assert.deepEqual((await hist(employee)).json.employmentHistory,[{kind:'work.paid',firm:cleanerFirm,role:cleanerRole,worldMs:clock.worldMs,amountMinor:salary,settlement:'full'}]);
 assert.deepEqual((await hist(other)).json.employmentHistory,[]);
 const ledger=env.db.prepare('SELECT count(*) AS n,sum(delta) AS total FROM society_receipts WHERE actor=? AND request_id=?').get(employee.id,'clean-one-actual-wage');
 assert.deepEqual({...ledger},{n:1,total:salary});
});
test('cancel without performing duties pays nothing, leaves normal employer and releases the same vacancy on quitting',async t=>{
 const {employee,other,command,spot,data}=await fixture(t);
 const before=(await data(employee)).json;
 await command(employee,'apply','clean-staff-cancel-begin',{firm:cleanerFirm,role:cleanerRole});
 assert.equal((await spot(employee)).status,200);
 await command(employee,'start','clean-start-for-cancel');
 assert.equal((await spot(employee,'street',200,200)).status,200);
 const cancel=await command(employee,'cancel','clean-cancel-no-wage');
 assert.equal(cancel.status,200);assert.equal(cancel.json.me.work,null);assert.equal(cancel.json.account.deposit,100);
 assert.equal(cancel.json.firms[cleanerFirm].cash,before.firms[cleanerFirm].cash);
 assert.equal((await command(employee,'quit','clean-release-job')).json.me.firm,null);
 assert.equal((await command(other,'apply','clean-second-applicant',{firm:cleanerFirm,role:cleanerRole})).json.me.role,cleanerRole);
});
