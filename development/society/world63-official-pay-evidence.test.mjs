import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {jobAt,shiftMs} from '../../site/city2d-jobs.js';

test('official 1.5x session posts the original wage once and records only verified private journal history',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const [employee,other]=await Promise.all([guest(env.db,100),guest(env.db,100)]);
 const now=shiftMs*1000;
 const clock={worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now),firm=6,role=0,company=state.firms[firm],salary=jobAt(company,role).pay;
 // Pristine fixture finishes an already funded shift; only the actual Worker
 // pays it, creates its bank receipt and updates the world snapshot.
 company.staff.push(employee.id);company.cash-=salary;
 const escrowed=company.cash;
 state.people[employee.id]={...newBlankPlayer(),firm,role,work:{done:true,elapsed:shiftMs,escrow:salary}};
 state.people[other.id]=newBlankPlayer();
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),api='/api/world/world63/society',host='https://fixture-pay.invalid';
 const req=(user,path,body)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+user.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const hist=async u=>(await(await req(u,api+'?feed=personal-journal')).json()).employmentHistory;
 const cmd={type:'pay',request:'official-bank-pay-test',firm:0,role:4};
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(employee.id);
 assert.equal((await req(employee,api,cmd)).status,409);
 assert.deepEqual(await hist(employee),[]);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(employee.id);
 const posted=await req(employee,api,cmd);
 assert.equal(posted.status,200);
 const p=await posted.json();
 assert.equal(p.account.deposit,100+salary);assert.equal(p.firms[firm].cash,escrowed);
 assert.equal(Object.hasOwn(p.me,'privatePaidShifts'),false);
 const again=await(await req(employee,api,cmd)).json();
 assert.equal(again.account.deposit,100+salary);assert.equal(again.replay,true);
 assert.deepEqual(await hist(employee),[{kind:'work.paid',firm,role,worldMs:now,amountMinor:salary,settlement:'full',bankConfirmed:true}]);
 assert.deepEqual(await hist(other),[]);
 const record=env.db.prepare('SELECT count(*) AS n,sum(delta) AS total FROM society_receipts WHERE actor=? AND request_id=?')
  .get(employee.id,cmd.request);
 assert.deepEqual({...record},{n:1,total:salary});
});

test('formal outstanding shelf stock can be resold through a physical stall; buyer and seller settle once on the existing bank',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const [seller,buyer]=await Promise.all([guest(env.db,1000),guest(env.db,1000)]);
 const now=shiftMs*1000,clock={worldMs:now,motionMs:Math.floor(now/50),paused:false,rate:1.5,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(now);
 for(const a of [seller,buyer])state.people[a.id]=newBlankPlayer();
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({}),api='/api/world/world63/society',host='https://fixture-stall.invalid';
 const req=(user,body,path=api)=>app.fetch(new Request(host+path,{method:body?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+user.token,Origin:host,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const init=await(await req(seller)).json(),price=init.firms[8].price;
 const got=await(await req(seller,{type:'shop',firm:8,price,request:'get-stock-trading'})).json();
 assert.equal(got.me.bag[8],1);
 const {streetStops}=await import('../../site/city2d-geometry.js');
 const [x,y]=streetStops.home;
 for(const a of [seller,buyer])
  assert.equal((await req(a,{room:'street',x,y,vehicle:false},api+'/presence')).status,200);
 const shown=await(await req(seller,{type:'stall',op:'open',item:8,amount:1,price:125,request:'put-stall-stock'})).json();
 assert.equal(shown.me.stall.left,1);
 const number=shown.me.stall.number;
 const buy={type:'stall',op:'buy',number,price:125,request:'buyer-stall-purchase'};
 const paid=await(await req(buyer,buy)).json();assert.equal(paid.account.deposit,875);assert.equal(paid.me.bag[8],1);
 assert.equal((await(await req(buyer,buy)).json()).account.deposit,875);
 const before=await(await req(seller)).json();assert.equal(before.me.stall.till,125);
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(seller.id);
 const collect={type:'stall',op:'collect',number,request:'seller-stall-collect'};
 assert.equal((await req(seller,collect)).status,409);
 assert.equal((await(await req(seller)).json()).me.stall.till,125);
 env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(seller.id);
 const gotPaid=await(await req(seller,collect)).json();
 assert.equal(gotPaid.me.stall.till,0);
 assert.equal(gotPaid.account.deposit,1000-price+125);
 assert.equal((await(await req(seller,collect)).json()).account.deposit,gotPaid.account.deposit);
 const movements=env.db.prepare("SELECT request_id,delta FROM society_receipts WHERE request_id IN (?,?) ORDER BY delta")
  .all(buy.request,collect.request);
 assert.deepEqual(movements.map(r=>r.delta),[-125,125]);
});
