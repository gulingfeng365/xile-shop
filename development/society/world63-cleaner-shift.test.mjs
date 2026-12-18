import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {address,cleanerFirm,cleanerRole,cleanerLobbyRoom,jobAt,fixedWorkers,shiftMs} from '../../site/city2d-jobs.js';
import {blocker} from '../../site/city2d-geometry.js';
import {fleet,permitted,quoteCar,specialPermit} from '../../site/city2d-fleet.js';

async function fixture(t,seed=()=>{}){
 const env=sandbox();t.after(()=>env.db.close());
 const [employee,other]=await Promise.all([guest(env.db,100),guest(env.db,100)]);
 const clock={worldMs:shiftMs*1000+500,motionMs:0,paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(clock.worldMs);
 for(const q of [employee,other])state.people[q.id]=newBlankPlayer();
 seed(state,employee,other);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),api='/api/world/world63/society',host='https://fixture-cleaning.invalid';
 const raw=(person,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+person.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const req=async (person,path,body)=>{const res=await raw(person,path,body);return {status:res.status,json:await res.json()}};
 const command=(person,type,request,params={})=>req(person,api,{type,request,...params});
 const spot=(person,room=cleanerLobbyRoom,x=420,y=490,vehicle=false)=>req(person,api+'/presence',{room,x,y,vehicle});
 return {env,employee,other,state,clock,command,spot,req,data:person=>req(person,api),hist:person=>req(person,api+'?feed=personal-journal')};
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

test('a cleaner application cannot replace an existing job even without an active shift',async t=>{
 const {env,employee,other,command,data}=await fixture(t,(state,employee)=>{
  const role=[0,1,2,3,4].find(i=>!state.firms[0].staff.some(id=>state.people[id].role===i));
  assert.notEqual(role,undefined);
  Object.assign(state.people[employee.id],{firm:0,role});
  state.firms[0].staff.push(employee.id);
 });
 const before=(await data(employee)).json;
 assert.equal(before.me.firm,0);assert.equal(before.me.work,null);
 const rejected=await command(employee,'apply','clean-must-not-replace-job',{firm:cleanerFirm,role:cleanerRole});
 assert.equal(rejected.status,409);
 assert.match(JSON.stringify(rejected.json),/已有工作/);
 const after=(await data(employee)).json;
 assert.equal(after.me.firm,0);assert.equal(after.me.role,before.me.role);
 assert.equal(after.account.deposit,before.account.deposit);
 assert.deepEqual(after.firms[0].crew,before.firms[0].crew);
 assert.equal(env.db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=? AND request_id=?').get(employee.id,'clean-must-not-replace-job').n,0);
 const applied=await command(other,'apply','clean-actual-unemployed-application',{firm:cleanerFirm,role:cleanerRole});
 assert.equal(applied.json.me.role,cleanerRole);
});

test('cleaning does not inherit sector fleet authority at either formal write boundary',async t=>{
 const {env,employee,other,state,command,req,data}=await fixture(t,(state,employee,other)=>{
  Object.assign(state.people[other.id],{firm:cleanerFirm,role:0});
  state.firms[cleanerFirm].staff.push(other.id);
 });
 const sanitation=fleet.findIndex(v=>v[4]==='v-sweep');
 const work=fleet.findIndex((_,i)=>specialPermit(i)?.sector===9);
 assert.ok(sanitation>=0&&work>=0);
 const company=state.firms[cleanerFirm],boarded={firm:cleanerFirm,role:cleanerRole};
 assert.equal(permitted(0,boarded,company),true);
 const qualifier=specialPermit(work);
 assert.equal(permitted(work,{...boarded,unit:{branch:qualifier.branch,role:qualifier.role}},company),true);
 assert.equal(permitted(sanitation,{...boarded,unit:{}},company),false);
 assert.equal((await command(employee,'apply','cleaner-fleet-real-application',{firm:cleanerFirm,role:cleanerRole})).status,200);
 assert.equal(permitted(sanitation,{firm:cleanerFirm,role:0},company),true);
 const before=(await data(employee)).json;
 for(const [i,style] of [[sanitation,fleet[sanitation][4]],[work,fleet[work][4]]]){
  const request='cleaner-fleet-rent-'+i;
  const rental=await command(employee,'rentCar',request,{city:0,model:i,price:quoteCar(i).daily});
  assert.equal(rental.status,409);assert.match(rental.json.error,/当前身份无权购买、租借或运营该特种车辆/);
  assert.equal(env.db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=? AND request_id=?').get(employee.id,request).n,0);
  const sample=await req(employee,'/api/world/world63/society/presence',{room:'street',x:200,y:200,vehicle:true,style});
  assert.equal(sample.status,409);assert.match(sample.json.error,/特种车辆驾驶资格无效/);
 }
 const after=(await data(employee)).json;
 assert.deepEqual(after.account,before.account);
 assert.equal(after.me.caravan,before.me.caravan);
 assert.equal(env.db.prepare('SELECT count(*) AS n FROM society_presence WHERE actor=?').get(employee.id).n,0);
 assert.equal((await req(other,'/api/world/world63/society/presence',{room:'street',x:200,y:200,vehicle:true,style:fleet[sanitation][4]})).status,200);
});
