import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {world63LinkedPanelState} from '../../site/city2d-society.js';
import {activitiesPanel} from '../../site/city2d-community-activities.js';
import {fixture,financeCommand,api} from './world63-linked-fixture.mjs';
import {create,advance} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {qualify} from './test-applicant.mjs';
import {processWorld} from './worker.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {operatingCash,reservedDeposits} from './world63-credit-market.mjs';
import {assertPnlBalanced} from './enterprise.mjs';

const run=national?test:test.skip;
const funded=({db})=>db.prepare('SELECT sum(deposit) n FROM bank_accounts').get().n;
const count=({db})=>db.prepare('SELECT count(*) n FROM society_receipts').get().n;
const wealth=s=>s.treasury+(s.reserve??0)+s.firms.reduce((a,f)=>a+f.cash,0)+s.npcs.reduce((a,n)=>a+n.funds,0)
 +Object.values(s.people).reduce((a,p)=>a+(p.work?.escrow??0),0);
const audit=async t=>funded(t)+wealth(await t.state());
async function harness(ctx,options){
 const t=await fixture(options);ctx.after(()=>t.db.close());return t
}
async function hire(t,i,firm,role){
 const go=(type,params)=>t.send(i,{type,...params});
 await qualify(await t.send(i),go,firm,role);
 return go('apply',{firm,role})
}
async function update(t,mutate){
 const db=t.env.XILE_DB,{state,version,previous}=await readState(db);mutate(state);
 await db.batch(writeState(db,state,version+1,previous))
}
async function next(t,n=1){
 t.clock.worldMs+=n*shiftMs;
 // A formal GET is read-only. Use the same simulation owner as a server tick.
 return processWorld({...t.bindings,[existingWorld63]:true},t.users[0].id,null,[0])
}
const supported=(v,op)=>v.finance.offers.some(x=>x.op===op);
const command=(v,type,fields)=>({type,scope:v.linked.scope,...fields});

run('linked panels wait for the selected city and current foreground owner before showing private offers',async ctx=>{
 const t=await harness(ctx,{count:2});
 const first=await t.send(0,null,api+'?crew=62,7');
 const peer=await t.send(1,null,api+'?crew=62,7');
 const state=(snapshot,change={})=>world63LinkedPanelState({snapshot,owner:true,scope:first.visualReturnScope,
  awake:true,city:62,...change});
 assert.deepEqual(first.linked.cities,[62,7]);
 assert.equal(state(first),'ready');
 assert.equal(state(first,{city:7}),'ready');
 assert.equal(state(first,{city:0}),'city');
 assert.equal(state(first,{awake:false}),'verify');
 assert.equal(state(first,{rejected:true}),'verify');
 assert.equal(state(first,{scope:null}),'verify');
 assert.equal(state(peer),'verify');
 assert.equal(state(first,{readOnly:true}),'off');
 assert.equal(state(first,{owner:false}),'off');
 assert.equal(state({...first,preview:true},{owner:false,scope:null}),'ready');
 const posted=await t.send(0,financeCommand(first,'save'),api+'?crew=0,7');
 assert.equal(state(posted),'city');
 assert.equal(state(posted,{city:0}),'ready');
 assert.equal(state(posted,{city:0,awake:false}),'verify');
 delete t.bindings.WORLD63_LINKED_SIMULATION;
 assert.equal(state(await t.send(0)),'off')
});

run('both activity membership buttons use the linked scope and share the association directory',async ctx=>{
 const t=await harness(ctx,{count:3,time:0});
 const first=await t.send(0);
 await t.send(0,command(first,'communityActivities',{op:'found',kind:'culture',city:0}));
 await t.send(0,{type:'association',op:'create',name:'本市练习小组',circle:0,city:0});
 const view=await t.send(1),joins=[];
 activitiesPanel({data:view,city:0,body:{},card:()=>({}),button(){},el:()=>({setAttribute(){}}),
  action:(box,label,type,args)=>{if(label==='加入社团')joins.push(command(view,type,args))}});
 assert.equal(joins.length,2);
 const before=count(t),funds=funded(t);
 for(const join of joins){
  assert.equal(join.type,'communityActivities');
  await assert.rejects(t.send(2,join),/角色/);
  await assert.rejects(t.send(1,{...join,scope:undefined}),/角色/);
 }
 assert.equal(count(t),before);
 for(const join of joins){
  const result=await t.send(1,join);
  assert.ok(result.activities.groups.find(g=>g.id===join.group)?.member);
  assert.ok(result.associations.groups.find(g=>g.id===join.group)?.member);
  await assert.rejects(t.send(1,join),/已加入/);
 }
 assert.equal(count(t),before+2);assert.equal(funded(t),funds);
 const state=await t.state();
 for(const g of state.associations)assert.deepEqual(g.members,t.users.slice(0,2).map(p=>p.id));
});

run('opt-in, scoped actor, pause, missing credit and old-world boundaries fail closed',async ctx=>{
 const t=await harness(ctx,{count:2,credit:false});
 const v=await t.send(0);
 assert.equal(v.finance.credit.verified,false);
 assert.ok(!supported(v,'consumer'));
 assert.ok(!supported(v,'mortgage'));
 const save=financeCommand(v,'save');
 const n=count(t),cash=funded(t);
 await assert.rejects(t.send(1,save),/角色/);
 t.clock.paused=true;
 await assert.rejects(t.send(0,save),/409/);
 t.clock.paused=false;
 delete t.bindings.WORLD63_LINKED_SIMULATION;
 const hidden=await t.send(0,null,api+'?crew=0&WORLD63_LINKED_SIMULATION=owner-approved-linked-v1');
 assert.equal(hidden.linked,undefined);assert.equal(hidden.finance,undefined);
 await assert.rejects(t.send(0,save),/开放/);
 assert.equal(funded(t),cash);assert.equal(count(t),n);
 assert.equal((await processWorld(t.env,t.users[0].id)).linked,undefined);
});

run('actual inventory, one bank receipt and one principal through replay, conflict and tampered inputs',async ctx=>{
 const t=await harness(ctx,{count:2});
 const before=await audit(t),v=await t.send(0);
 const q={...financeCommand(v,'consumer',x=>x.firm===6),request:'same-request-123'};
 for(const forged of [{down:0},{total:0},{price:1},{tick:v.tick+1},{advance:q.price},{payee:'another'},{firm:3}]){
  await assert.rejects(t.send(0,{...q,...forged}),/409/)
 }
 assert.equal(count(t),1);
 const [x,y]=await Promise.all([t.send(0,q),t.send(0,q)]);
 assert.equal([x,y].filter(v=>v.replay).length,1);
 assert.equal(count(t),2);
 const s=await t.state();
 assert.equal(s.firms[6].stock,7);assert.equal(x.me.bag[6],1);
 assert.equal(s.firms[6].cash,6000+q.price);assert.equal(s.firms[3].cash,6000-q.advance);
 assert.equal(x.account.deposit,8000-q.down);assert.equal(x.ledger[0].delta,-q.down);
 assert.equal(s.firms[6].pnl.revenue,q.price);
 assert.equal(await audit(t),before);
 await assert.rejects(t.send(0,{...q,request:crypto.randomUUID()}),/失效/);
 await assert.rejects(t.send(0,{...q,op:'repay'}),/编号/);
 const other=await t.send(1);
 assert.equal(other.finance.loan,undefined);assert.equal(other.me.finance,undefined);
 assert.equal(other.firms[6].pnl,undefined);
 const pay=financeCommand(x,'repay',o=>o.price===q.total);
 const z=await t.send(0,pay);
 assert.equal(z.finance.loan,undefined);assert.equal(z.finance.credit.onTime,1);
 assert.equal((await t.state()).firms[3].cash,6000+q.total-q.advance);
 assert.equal(await audit(t),before)
});

run('wallet loan, frozen account and concurrent credit-card change fence the same atomic save',async ctx=>{
 const t=await harness(ctx),id=t.users[0].id,v=await t.send(0);
 const q=financeCommand(v,'consumer');
 t.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(id);
 await assert.rejects(t.send(0,q),/冻结/);
 t.db.prepare('UPDATE bank_accounts SET frozen=0,deposit=1 WHERE user_id=?').run(id);
 await assert.rejects(t.send(0,q),/余额/);
 t.db.prepare('UPDATE bank_accounts SET deposit=8000 WHERE user_id=?').run(id);
 const db=t.bindings.XILE_DB,batch=db.batch;
 let first=true;
 db.batch=stmts=>{
  if(first){
   first=false;
   t.db.prepare("INSERT INTO bank_credit_cards VALUES(?,'1234',300,400,'')").run(id)
  }
  return batch(stmts)
 };
 await assert.rejects(t.send(0,q),/报价|授信/);
 assert.equal(count(t),1);assert.equal(funded(t),8000);
 assert.equal((await t.state()).firms[6].stock,8);
 assert.equal((await t.send(0)).finance.credit.cardDebt,300);
 t.db.prepare("INSERT INTO bank_loans VALUES('other',?,'external',50,4,1200,'',NULL,0)").run(id);
 const after=await t.send(0);
 assert.equal(after.finance.credit.activeLoans,1);
 assert.ok(!supported(after,'consumer'));
 assert.equal(t.db.prepare('SELECT balance FROM users').get().balance,50)
});

run('household term uses reciprocal registry, explicit principal disclosure, separate withdrawal and stops sharing after change of life',async ctx=>{
 const t=await harness(ctx,{count:3});
 const [a,b]=t.users.map(u=>u.id),{db}=t;
 db.exec(`CREATE TABLE xile_marriage_member_v1(user_id TEXT PRIMARY KEY,certificate_id TEXT);
 CREATE TABLE xile_marriage_certificate_v1(id TEXT PRIMARY KEY);
 CREATE TABLE xile_marriage_app_v1(id TEXT PRIMARY KEY,proposer TEXT,recipient TEXT,state TEXT);
 INSERT INTO xile_marriage_certificate_v1 VALUES('local-test-pair');`);
 db.prepare("INSERT INTO xile_marriage_app_v1 VALUES('local-test-pair',?,?,'issued')").run(a,b);
 const join=db.prepare("INSERT INTO xile_marriage_member_v1 VALUES(?,'local-test-pair')");
 join.run(a);assert.ok(!supported(await t.send(0),'saveFamily'));
 join.run(b);
 const sum=await audit(t),v=await t.send(0);
 const save=financeCommand(v,'saveFamily',q=>q.price===500);
 const x=await t.send(0,save);
 assert.equal(x.account.deposit,7500);assert.equal(x.finance.term.shared,true);
 assert.deepEqual(x.finance.family,{total:500,members:1});assert.equal(await audit(t),sum);
 const y=await t.send(1);
 assert.deepEqual(y.finance.family,x.finance.family);
 assert.equal(y.finance.term,undefined);assert.equal(y.account.deposit,8000);
 assert.ok(!supported(y,'withdraw'));assert.equal((await t.send(2)).finance.family,undefined);
 const both=await t.send(1,financeCommand(y,'saveFamily',q=>q.price===100));
 assert.deepEqual(both.finance.family,{total:600,members:2});
 const withdrew=await t.send(1,financeCommand(both,'withdraw'));
 assert.equal(withdrew.account.deposit,8000);assert.equal(await audit(t),sum);
 await update(t,s=>{s.people[b].generation++});
 assert.equal((await t.send(1)).finance.family.total,0);
 const mine=await t.send(0);assert.equal(mine.finance.term.shared,false);
 assert.equal((await t.send(0,financeCommand(mine,'withdraw'))).account.deposit,8000);
 assert.equal(await audit(t),sum)
});

run('a missed payment ages once, does not debit the player, and a cured default recovers after one week',async ctx=>{
 const t=await harness(ctx),sum=await audit(t);
 const x=await t.send(0,financeCommand(await t.send(0),'consumer'));
 const cash=x.account.deposit;
 const late=await next(t,7);
 assert.equal(late.finance.loan.status,'late');assert.equal(late.finance.credit.late,1);
 assert.equal(late.account.deposit,cash);
 const missed=await next(t,12);
 assert.equal(missed.finance.loan.status,'default');
 assert.equal(missed.finance.credit.grade,'D');
 assert.equal(missed.finance.credit.defaults,1);
 assert.equal(missed.finance.credit.late,1);
 assert.ok(!supported(missed,'consumer'));
 const still=await next(t);
 assert.equal(still.finance.credit.defaults,1);
 assert.equal(still.account.deposit,cash);
 const z=await t.send(0,financeCommand(still,'repay'));
 assert.equal(z.finance.credit.grade,'D');assert.equal(z.finance.loan,undefined);
 const fixed=await next(t,42);
 assert.equal(fixed.finance.credit.grade,'C');assert.equal(fixed.finance.credit.onTime,0);
 assert.equal(await audit(t),sum)
});

run('term interest comes from the local bank and a market stake settles on real operating flows',async ctx=>{
 const t=await harness(ctx),sum=await audit(t),v=await t.send(0);
 const x=await t.send(0,financeCommand(v,'save',o=>o.price===500));
 const h=await t.send(0,financeCommand(x,'invest',o=>o.firm===6));
 assert.equal(h.finance.holding.opening,0);assert.ok(!supported(h,'redeem'));
 assert.equal((await t.state()).firms[6].cash,6100);
 assert.equal(await audit(t),sum);
 await t.send(0,{type:'shop',firm:6,price:18});
 const after=await next(t,42);
 assert.equal(after.finance.term.mature,true);
 const state=await t.state(),book=assertPnlBalanced(state.firms[6]);
 assert.equal(after.finance.holding.change,book.netProfit);assert.ok(book.revenue>=18);
 const amount=Math.min(125,Math.max(0,100+Math.trunc(book.netProfit/10)));
 assert.equal(after.finance.holding.amount,amount);
 const withdrawal=await t.send(0,financeCommand(after,'withdraw'));
 assert.equal(withdrawal.account.deposit,after.account.deposit+505);
 const redeemed=await t.send(0,financeCommand(withdrawal,'redeem'));
 assert.equal(redeemed.account.deposit,withdrawal.account.deposit+amount);
 assert.equal((await t.state()).firms[6].cash,state.firms[6].cash-amount);
 assert.equal(redeemed.finance.holding,undefined);
 assert.equal((await t.state()).firms[3].cash,state.firms[3].cash-505);
 assert.equal(await audit(t),sum)
});

run('home credit needs a receipt from this job, pays the seller once and blocks the original resale until payoff',async ctx=>{
 const t=await harness(ctx,{initial:15000,count:2}),sum=await audit(t);
 const hired=await hire(t,0,6,0),job=hired.linked.jobs[6][0];
 assert.ok(!supported(hired,'mortgage'));
 await t.send(0,{type:'start'});
 const worked=await t.send(0,{type:'duty'});
 assert.equal(worked.me.work.escrow,job.pay);
 assert.equal(await audit(t),sum);
 // Advance original heartbeats, never synthesize experience or a wage.
 for(let i=0;i<24;i++){
  t.clock.worldMs+=shiftMs/24;
  await t.send(0,{type:'pulse'})
 }
 const paid=await t.send(0,{type:'pay'});
 assert.equal(paid.account.deposit,15000+job.pay);
 assert.equal(paid.finance.credit.wageCount,1);
 assert.equal(paid.career.experience,1);
 assert.ok(supported(paid,'mortgage'));
 const q=financeCommand(paid,'mortgage'),prev=await t.state(),peer=await t.send(1);
 assert.equal(peer.homeMarket.quotes.some(([i])=>i===q.unit),true);
 await assert.rejects(t.send(0,{...q,homeRevision:q.homeRevision+1}),/409/);
 const bought=await t.send(0,q),s=await t.state();
 assert.equal(q.weekDue,Math.ceil(q.total/q.periods));
 assert.equal(q.weekDue,bought.finance.loan.weekAhead.required);
 assert.equal(bought.homeMarket.sale.mortgaged,true);
 assert.equal(bought.me.homeTitle.unit,q.unit);
 assert.equal(bought.account.deposit,paid.account.deposit-q.down);
 assert.equal(s.firms[9].cash-prev.firms[9].cash,q.price);
 assert.equal(prev.firms[3].cash-s.firms[3].cash,q.advance);
 assert.equal(await audit(t),sum);
 await assert.rejects(t.send(1,{type:'homeMarket',op:'buy',scope:peer.visualReturnScope,unit:q.unit,price:q.price,revision:peer.homeMarket.revision}),/住房|房源/);
 const {unit,serial,price}=bought.homeMarket.sale;
 const sale={type:'homeMarket',scope:bought.linked.scope,op:'sell',unit,serial,price,revision:bought.homeMarket.revision};
 await assert.rejects(t.send(0,sale),/按揭/);
 const partial=await t.send(0,financeCommand(bought,'repay',q=>q.price<bought.finance.loan.remaining));
 assert.equal(partial.finance.loan.next,2);assert.equal(partial.finance.loan.due,bought.finance.loan.due+42);
 const done=await t.send(0,financeCommand(partial,'repay',q=>q.price===partial.finance.loan.remaining));
 assert.equal(done.homeMarket.sale.mortgaged,undefined);
 const sold=await t.send(0,sale);assert.equal(sold.homeMarket.sale,null);
 assert.equal(await audit(t),sum)
});

run('business rating, existing daily debt service and closure/reopening keep one debt and lender',async ctx=>{
 const t=await harness(ctx,{time:0});
 const created=await t.send(0,{type:'found',name:'春声麦坊',sector:6,city:0});
 const firm=created.firms.length-1,q=financeCommand(created,'business');
 assert.equal(q.firm,firm);assert.equal(q.grade,'B');
 await assert.rejects(t.send(0,{type:'loan',firm}),/评级/);
 const before=await audit(t),funded=await t.send(0,q);
 assert.equal(funded.firms[firm].cash,1000);assert.equal(funded.firms[firm].debt,550);
 assert.equal(funded.firms[3].cash,5500);
 assert.ok(!supported(funded,'business'));assert.equal(before,await audit(t));
 const one=await next(t,6);
 assert.equal(one.firms[firm].debt,440);
 await update(t,s=>{
  const f=s.firms[firm];s.treasury+=f.cash-9;f.cash=9;f.stock=0;f.contract=1;
 });
 const failed=await next(t,6);
 assert.equal(failed.firms[firm].open,false);
 assert.equal(failed.firms[firm].debt,431);
 assert.equal(failed.finance.companies.find(x=>x.firm===firm).grade,'D');
 assert.equal(failed.finance.companies.find(x=>x.firm===firm).defaults,1);
 const {price,round}=failed.firms[firm].succession;
 const reopened=await t.send(0,{type:'takeover',firm,price,round});
 assert.equal(reopened.firms[firm].debt,0);
 assert.equal((await t.state()).firms[firm].credit.terms,undefined);
 assert.equal(reopened.firms[3].cash,failed.firms[3].cash+431);
 assert.ok(!supported(reopened,'business'));assert.equal(before,await audit(t))
});

async function bargain(ctx,withTraining=false){
 const t=await harness(ctx,{count:4,time:4*shiftMs});
 const owner=await t.send(0,{type:'found',city:0,sector:6,name:'禾青食品'});
 const firm=owner.firms.length-1;
 for(const i of [1,2])await hire(t,i,firm,i-1);
 const unit=v=>v.labor.units.find(u=>u.firm===firm);
 const cmd=async(index,op,extra={})=>{
  const v=await t.send(index),{revision,round}=unit(v);
  return t.send(index,command(v,'labor',{op,firm,round,revision,...extra}))
 };
 await cmd(1,'join');await cmd(2,'join');
 if(withTraining){
  assert.deepEqual(unit(await t.send(1)).trainingPlans,[]);
  const {price,provider,level,round,providerRound}=owner.career.firms.find(q=>q.firm===firm).next;
  await t.send(0,command(owner,'career',{op:'research',firm,price,provider,level,round,providerRound}));
  const [training]=unit(await t.send(1)).trainingPlans;
  assert.equal(training.course,'automation');assert.equal(training.role,1);
  await assert.rejects(cmd(1,'propose',{raise:2,training:{...training,price:0}}),/培训/);
  await cmd(1,'propose',{raise:2,training})
 }else await cmd(1,'propose',{raise:2});
 return {t,unit,cmd,firm}
}

run('a two-player union changes real payroll only at new shift start, refunds unused escrow, cannot bypass the union registry',async ctx=>{
 const {t,unit,cmd,firm}=await bargain(ctx);
 const before=await audit(t);
 const started=await t.send(1,{type:'start'});
 const base=started.me.work.terms.pay;
 await cmd(2,'vote',{yes:true});
 const signed=await cmd(0,'accept');
 assert.equal(unit(signed).bonus,2);
 const work=await t.send(1,{type:'duty'});
 assert.equal(work.me.work.escrow,base);
 assert.equal(work.linked.jobs[firm][0].pay,base);
 const during=await t.send(0);
 assert.equal(unit(during).costs.today,base);
 assert.equal(during.finance.companies.find(c=>c.firm===firm).operations.wages,base);
 t.clock.worldMs+=500000;
 const elapsed=await t.send(1,{type:'pulse'});
 const earned=Math.floor(elapsed.me.work.elapsed*base/shiftMs);
 const cancelled=await t.send(1,{type:'cancel'});
 assert.equal(cancelled.account.deposit,8000+earned);
 assert.equal(unit(await t.send(0)).costs.today,earned);
 const next=await t.send(1,{type:'start'});assert.equal(next.me.work.terms.pay,base+2);
 const newTask=await t.send(1,{type:'duty'});
 assert.equal(newTask.me.work.escrow,base+2);
 const quit=await t.send(1,{type:'quit',settle:true});
 assert.equal(quit.me.firm,null);
 assert.equal(unit(await t.send(0)).costs.today,earned);
 assert.equal((await t.state()).firms[firm].pnl.wages,earned);
 const union=quit.associations.groups.find(g=>g.workplace===firm);
 assert.equal(union.member,false);
 await assert.rejects(t.send(3,{type:'association',op:'join',group:union.id}),/工会/);
 assert.equal(unit(await t.send(0)).total,1);
 assert.equal(await audit(t),before)
});

run('real stoppage blocks a new shift and its standby production, keeps earlier work, and resumes on agreement',async ctx=>{
 const {t,unit,cmd,firm}=await bargain(ctx);
 await t.send(2,{type:'start'});
 await cmd(2,'vote',{yes:true});
 const rejected=await cmd(0,'reject');
 assert.equal(unit(rejected).striking,2);
 await assert.rejects(t.send(1,{type:'start'}),/罢工/);
 const held=await t.send(2,{type:'duty'});assert.ok(held.me.work.escrow>0);
 const s=await t.state(),first=s.npcs[firm*5];
 // Choose the real production rotation for role 0.
 const target=s.tick+5-s.tick%5;
 assert.ok(target<s.firms[firm].labor.dispute.until);
 advance(s,target*shiftMs,undefined,{linked:true});
 assert.notEqual(first.laborShift?.tick,target);
 const result=await cmd(0,'accept');
 assert.equal(unit(result).striking,0);
 assert.equal(unit(result).bonus,2);
 const resumed=await t.send(1,{type:'start'});
 assert.equal(resumed.me.work.terms.pay,rejected.linked.jobs[firm][0].pay+2)
});

run('qualified workers, paid R&D, sector supply and real output use the same slots and ledgers',async ctx=>{
 const t=await harness(ctx,{count:2,time:0}),sum=await audit(t);
 const setup=await t.send(0,{type:'found',sector:6,city:0,name:'春风工房'});
 const firm=setup.firms.length-1,before=setup.firms.length;
 const {price,provider,level,round,providerRound}=setup.career.firms.find(q=>q.firm===firm).next;
 const q=command(setup,'career',{op:'research',firm,price,provider,level,round,providerRound});
 await assert.rejects(t.send(1,{...q,scope:(await t.send(1)).linked.scope}),/经营者/);
 const pending=await t.send(0,q);
 assert.equal(pending.firms[provider].cash,6000+price);
 assert.equal(pending.firms[firm].cash,500-price);
 assert.equal(pending.firms[firm].innovation,undefined);
 await assert.rejects(t.send(0,q),/阶段|报价/);
 await next(t,4);
 const opened=await t.send(1);
 assert.equal(opened.linked.jobs[firm][1].title,'自助结算维护员');
 assert.match(opened.linked.jobs[firm][1].blocked,/自动化/);
 await assert.rejects(t.send(1,{type:'apply',firm,role:1}),/自动化/);
 let v=await t.send(1,command(opened,'career',{op:'enroll',course:'automation',price:16,city:0}));
 for(const answer of ['按标准抽检','核对量具校准记录']){
  const question=v.career.question;
  v=await t.send(1,command(v,'career',{op:'answer',ticket:question.ticket,answer:question.choices.indexOf(answer)}))
 }
 assert.equal(v.account.deposit,7984);
 const hired=await hire(t,1,firm,1);
 assert.equal(hired.linked.jobs[firm][1].blocked,null);
 assert.ok(hired.linked.jobs[firm][1].pay>=jobAt(hired.firms[firm],1).pay+4);
 // Local flour can run out while the firm's research is underway. Process
 // grain at the real upstream factory instead of injecting free material.
 if(!hired.firms[7].stock){
  await hire(t,0,7,0);
  await t.send(0,{type:'start'});await t.send(0,{type:'duty'})
 }
 const started=await t.send(1,{type:'start'});
 const produced=await t.send(1,{type:'duty'});
 assert.equal(produced.firms[firm].stock-started.firms[firm].stock,3);
 assert.equal(produced.me.work.escrow,hired.linked.jobs[firm][1].pay);
 assert.equal(produced.firms.length,started.firms.length);assert.ok(produced.firms.length>=before);
 assert.equal(produced.firms[firm].staff.length,1);
 assert.equal(await audit(t),sum)
});

run('language and a live association expand capacity, preserve attendance barriers and keep all private choices private',async ctx=>{
 const t=await harness(ctx,{count:2,time:0});
 const base=await t.send(0);
 let v=await t.send(0,command(base,'communityActivities',{op:'found',kind:'culture',city:0}));
 const group=v.associations.groups.find(g=>g.manager),a=v.activities.groups.find(x=>x.id===group.id);
 assert.equal(group.program,undefined);
 const guide=command(v,'communityActivities',{op:'guide',group:group.id,openedAt:a.session.at});
 await assert.rejects(t.send(0,guide),/英语/);
 v=await t.send(0,command(v,'career',{op:'enroll',course:'english',city:0,price:12}));
 for(const answer of ['车站','星期五之前']){
  const question=v.career.question;
  v=await t.send(0,command(v,'career',{op:'answer',ticket:question.ticket,answer:question.choices.indexOf(answer)}))
 }
 const guided=await t.send(0,guide);
 const active=guided.activities.groups.find(x=>x.id===group.id);
 assert.equal(active.session.guides,1);assert.equal(active.session.capacity,a.session.capacity+2);
 assert.equal(active.session.joined,true);assert.equal(guided.me.communityPractice,undefined);
 await assert.rejects(t.send(0,guide),/相隔|重复/);
 await hire(t,1,6,0);await t.send(1,{type:'start'});
 const joined=await t.send(1,{type:'association',op:'join',group:group.id});
 await assert.rejects(t.send(1,command(joined,'communityActivities',{op:'attend',group:group.id,openedAt:a.session.at})),/安排/);
 assert.equal(joined.activities.groups.find(g=>g.id===group.id).session.joined,false);
 assert.equal(joined.me.career,undefined);
 assert.ok(!JSON.stringify(joined).includes(t.users[0].id))
});

run('deposits are senior to lending, payroll and distributions, even while new business is paused',async ctx=>{
 const t=await harness(ctx,{count:2});
 const before=await audit(t);
 const quote=await t.send(0);
 const term=await t.send(0,financeCommand(quote,'save',q=>q.price===500));
 await t.send(1,financeCommand(await t.send(1),'save',q=>q.price===100));
 await update(t,s=>{
  // Move the bank's free cash to its supplier. No change to the money supply.
  s.firms[5].cash+=s.firms[3].cash-606;s.firms[3].cash=606;
  s.firms[3].stock=0
 });
 assert.ok(!supported(await t.send(0),'consumer'));
 const s=await t.state(),bank=s.firms[3];
 assert.equal(reservedDeposits(s).get(3),606);
 assert.equal(operatingCash(s,bank),0);
 for(const linked of [false,true]){
  advance(s,s.now+shiftMs,undefined,{linked});
  assert.equal(bank.cash,606);
  assert.equal(bank.stock,0)
 }
 assert.equal(wealth(s)+funded(t),before);
 const mine=await t.send(0,financeCommand(term,'withdraw'));
 assert.equal(mine.account.deposit,8000);
 const remaining=await t.state();
 assert.equal(remaining.firms[3].cash,106);
 assert.equal(operatingCash(remaining,remaining.firms[3]),5);
 assert.equal(await audit(t),before)
});

run('one sparse wake-up and individual shift boundaries agree on the same population and employer books',()=>{
 const a=create(0),b=structuredClone(a),sum=wealth(a);
 const context={formalWorld63:true,linked:true};
 for(let i=1;i<=12;i++)advance(a,i*shiftMs,null,context);
 advance(b,12*shiftMs,null,context);
 assert.equal(wealth(a),sum);assert.equal(wealth(b),sum);
 assert.equal(a.firms.length,b.firms.length);assert.equal(a.npcs.length,b.npcs.length);
 for(let i=0;i<a.firms.length;i++){
  const x=a.firms[i],y=b.firms[i];
  for(const k of ['cash','stock','pnl','innovation','labor'])
   assert.deepEqual(y[k],x[k],'employer '+i+' '+k)
 }
 for(let i=0;i<a.npcs.length;i++){
  for(const k of ['funds','xp','career','communityPractice'])
   assert.deepEqual(b.npcs[i][k],a.npcs[i][k],'resident '+i+' '+k)
 }
 assert.deepEqual(b.associations,a.associations)
});

async function signTraining(ctx,counter=false){
 const deal=await bargain(ctx,true),{t,cmd,unit,firm}=deal;
 const open=await cmd(2,'vote',{yes:true});
 assert.equal(unit(open).dispute.training.price,16);
 const cash=open.firms[firm].cash;
 if(counter){
  await cmd(0,'counter',{raise:1});
  await cmd(1,'vote',{yes:true});await cmd(2,'vote',{yes:true})
 }else await cmd(0,'accept');
 const employee=await t.send(2),{plan,round,from}=employee.career.training;
 assert.equal(employee.firms[firm].cash,cash);
 assert.equal(unit(employee).bonus,counter?1:2);
 assert.equal(plan.course,'automation');
 return {...deal,employee,grant:command(employee,'career',{op:'sponsored',firm,round,from,plan})}
}

run('a negotiated training seat survives a counteroffer, pays once and upgrades actual pay only after qualification',async ctx=>{
 const {t,firm,unit,employee,grant}=await signTraining(ctx,true);
 const sum=await audit(t),school=grant.plan.provider,before=await t.state();
 assert.equal(employee.career.progress.title,'自助结算维护员');
 assert.equal(employee.career.progress.waiting,true);
 assert.equal(employee.career.progress.extra,4);
 assert.equal(employee.career.progress.breakEven,4);
 const wrongRole=await t.send(1);
 assert.equal(wrongRole.career.progress,undefined);
 assert.equal(wrongRole.career.training,undefined);
 assert.equal((await t.send(3)).career.training,undefined);
 await assert.rejects(t.send(1,{...grant,scope:wrongRole.linked.scope}),/条款/);
 for(const change of [{round:9},{from:-1},{plan:{...grant.plan,provider:3}},{plan:{...grant.plan,role:0}}])
  await assert.rejects(t.send(2,{...grant,...change}),/条款/);
 const cmd={...grant,request:'sponsored-course-1'};
 const [a,b]=await Promise.all([t.send(2,cmd),t.send(2,cmd)]);
 assert.equal([a,b].filter(v=>v.replay).length,1);
 assert.equal(a.account.deposit,employee.account.deposit);
 assert.equal(a.finance.statement.training,0);
 assert.equal(a.career.training,undefined);assert.equal(a.career.question.sponsor,firm);
 assert.equal(a.firms[firm].cash,before.firms[firm].cash-16);
 assert.equal(a.firms[school].cash,before.firms[school].cash+16);
 assert.equal(unit(a).training.usedAt,a.tick);
 await assert.rejects(t.send(2,grant),/条款/);
 const booked=await t.state();
 assert.equal(booked.firms[firm].pnl.costs,before.firms[firm].pnl.costs+16);
 assert.equal(booked.firms[school].pnl.revenue,before.firms[school].pnl.revenue+16);
 assert.equal(await audit(t),sum);
 await next(t,4);
 let student=await t.send(2);
 const role=1,old=student.linked.jobs[firm][role];
 assert.equal(old.title,'收银员');
 for(const answer of ['按标准抽检','核对量具校准记录']){
  const question=student.career.question;
  student=await t.send(2,command(student,'career',{op:'answer',ticket:question.ticket,answer:question.choices.indexOf(answer)}))
 }
 const fresh=student.linked.jobs[firm][role];
 assert.equal(student.career.progress,undefined);
 assert.equal(fresh.title,'自助结算维护员');assert.equal(fresh.pay,old.pay+4);
 assert.equal(student.career.courses.find(c=>c.key==='automation').certificate.sponsor,firm);
 const actual=await t.send(2,{type:'start'});
 assert.equal(actual.me.work.terms.pay,fresh.pay);
 assert.equal(actual.me.work.terms.title,fresh.title);
 assert.equal(actual.account.deposit,employee.account.deposit);
 assert.equal(await audit(t),sum)
});

run('a training seat is bound to the current role, employer and school, with no forced debit on lost funding or resignation',async ctx=>{
 const {t,firm,grant,employee}=await signTraining(ctx);
 const school=grant.plan.provider;
 await update(t,s=>{s.firms[school].round=4});
 await assert.rejects(t.send(2,grant),/培训机构/);
 await update(t,s=>{s.firms[school].round=0;s.firms[firm].cash=88});
 await assert.rejects(t.send(2,grant),/周转金/);
 assert.equal((await t.state()).firms[firm].cash,88);
 await t.send(0,{type:'invest',firm});
 await t.send(2,{type:'quit'});
 await assert.rejects(t.send(2,grant),/条款/);
 const replacement=await hire(t,3,firm,1);
 assert.ok(replacement.career.training);
 await assert.rejects(t.send(3,grant),/角色/);
 const started=await t.send(3,{type:'start'});
 const application={...grant,scope:started.linked.scope};
 await assert.rejects(t.send(3,application),/当班/);
 await t.send(3,{type:'cancel'});
 await update(t,s=>{s.firms[firm].labor.agreement.until=s.tick});
 await assert.rejects(t.send(3,application),/条款/);
 assert.equal((await t.send(2)).account.deposit,employee.account.deposit);
 assert.equal((await t.state()).firms[school].cash,employee.firms[school].cash)
});

run('a paid apprentice gets one ticket of peer help only after both attend the same session',async ctx=>{
 const {t,firm,grant}=await signTraining(ctx);
 const student=await t.send(2,grant);
 const peer=await t.send(1);
 let teacher=await t.send(1,command(peer,'career',{op:'enroll',course:'automation',price:16,city:0}));
 const answer=(i,v,text)=>{
  const q=v.career.question;
  return t.send(i,command(v,'career',{op:'answer',ticket:q.ticket,answer:q.choices.indexOf(text)}))
 };
 for(const text of ['按标准抽检','核对量具校准记录'])teacher=await answer(1,teacher,text);
 const total=await audit(t);
 const hosted=await t.send(1,command(teacher,'communityActivities',{op:'found',kind:'guild',city:0}));
 const g=hosted.activities.groups.find(g=>g.manager&&g.kind==='guild');
 const round={group:g.id,openedAt:g.session.at};
 const member=await t.send(2,{type:'association',op:'join',group:g.id});
 const attend=(i,v,op)=>t.send(i,command(v,'communityActivities',{op,...round}));
 await assert.rejects(attend(2,member,'coach'),/资格/);
 assert.ok(g.session.lesson.canCoach);
 const attended=await attend(2,member,'attend');
 assert.equal(attended.career.question.hint,undefined);
 const coached=await attend(1,hosted,'coach');
 assert.equal(coached.me.energy,hosted.me.energy-5);
 assert.ok(!JSON.stringify(coached.activities).includes(t.users[2].id));
 assert.ok(!JSON.stringify(coached.activities).includes('lessonTicket'));
 await assert.rejects(attend(1,hosted,'coach'),/已有/);
 const current=await t.send(2);
 const q=current.career.question;
 assert.equal(q.ticket,student.career.question.ticket);
 assert.match(q.hint,/质量/);
 assert.equal(q.passed,0);assert.equal(q.sponsor,firm);
 assert.equal(current.linked.jobs[firm][1].technologyPay,0);
 const wrong=await answer(2,current,'直接入库');
 assert.equal(wrong.me.energy,current.me.energy-1);
 assert.equal(wrong.career.question.passed,0);
 assert.equal(wrong.career.question.hint,undefined);
 await assert.rejects(answer(2,current,'按标准抽检'),/题目/);
 const correct=await answer(2,wrong,'按标准抽检');
 assert.equal(correct.me.energy,wrong.me.energy-2);
 assert.equal(correct.career.question.hint,undefined);
 const passed=await answer(2,correct,'核对量具校准记录');
 const cert=passed.career.courses.find(c=>c.key==='automation').certificate;
 assert.deepEqual([cert.assisted,cert.attempts,cert.sponsor],[1,3,firm]);
 assert.equal(passed.account.deposit,student.account.deposit);
 assert.equal(await audit(t),total)
});
