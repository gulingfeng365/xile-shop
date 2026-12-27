import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {remainingBills,paymentWindow,cashStatement} from './world63-linked-budget.mjs';
import {fixture,financeCommand} from './world63-linked-fixture.mjs';
import {previewLiquidity} from '../../site/city2d-credit-market.js';
import {careerPanel} from '../../site/city2d-career-development.js';
import {financeView,financeAct} from './world63-credit-market.mjs';

test('rounded cumulative payments exactly clear every original principal and due date',()=>{
 for(const periods of [3,24]){
  const interval=periods===3?6:42;
  for(const total of [periods,periods+1,135,227,5152,5939]){
   for(let n=0;n<periods;n++){
    const paid=Math.ceil(total*n/periods);
    const bills=remainingBills({periods,total,paid,start:11,interval});
    assert.equal(bills.length,periods-n);
    assert.equal(bills[0].due,11+(n+1)*interval);
    assert.equal(bills.at(-1).through,total-paid);
    assert.equal(bills.reduce((v,b)=>v+b.amount,0),total-paid);
    assert.ok(bills.every(b=>Number.isInteger(b.amount)&&b.amount>0));
    const now=bills[0].due;
    const w=paymentWindow(bills,now,interval,0);
    assert.equal(w.overdue,0);assert.equal(w.count,Math.min(2,bills.length));assert.equal(w.free,-w.required);
    assert.equal(paymentWindow(bills,now+1,interval,null).overdue,1)
   }
  }
 }
});

const run=national?test:test.skip;
run('early partial payoff only accepts quoted installments, reconciles the real account and is scoped to the borrower',async ctx=>{
 const t=await fixture({count:2});ctx.after(()=>t.db.close());
 const v=await t.send(0),initial=v.account.deposit;
 const q=financeCommand(v,'consumer',o=>o.firm===6);
 const preview=previewLiquidity(v.account.deposit,null,q);
 await assert.rejects(t.send(0,{...q,weekDue:0}),/报价/);
 const bought=await t.send(0,q);
 assert.equal(preview.after,bought.account.deposit);
 assert.equal(preview.free,bought.finance.loan.weekAhead.free);
 const {loan,statement}=bought.finance;
 assert.equal(loan.weekAhead.required,q.total);
 assert.equal(loan.weekAhead.free,initial-q.down-q.total);
 assert.equal(statement.count,1);assert.equal(statement.outflow,q.down);
 const command={...financeCommand(bought,'repay',o=>o.through===2),request:'pay-through-2-000'};
 assert.equal(command.price,Math.ceil(2*q.total/3));
 await assert.rejects(t.send(0,{...command,through:3}),/报价/);
 await assert.rejects(t.send(0,{...command,price:command.price-1}),/报价/);
 const forecast=previewLiquidity(bought.account.deposit,loan,command);
 const partial=await t.send(0,command),replay=await t.send(0,command);
 assert.equal(forecast.free,partial.finance.loan.weekAhead.free);
 assert.equal(forecast.remaining,partial.finance.loan.weekAhead.required);
 assert.equal(replay.replay,true);assert.equal(replay.finance.statement.count,2);
 assert.equal(partial.finance.loan.next,3);
 assert.equal(partial.finance.loan.due,v.tick+18);
 assert.equal(partial.finance.loan.bills.length,1);
 assert.equal(partial.finance.statement.repayments,command.price);
 assert.equal(partial.account.deposit,initial-q.down-command.price);
 const other=await t.send(1);
 assert.equal(other.finance.statement.count,0);assert.equal(other.finance.loan,undefined);
 const done=await t.send(0,financeCommand(partial,'repay'));
 assert.equal(done.finance.loan,undefined);
 assert.equal(done.finance.statement.repayments,q.total);
 assert.equal(done.finance.statement.outflow,q.total+q.down);
 assert.equal(done.account.deposit,initial-q.total-q.down);
 const s=await t.state();assert.equal(s.firms[3].cash,6000+q.total-q.advance)
});

run('savings are reported as transfers, never as new wages or liquid funds',async ctx=>{
 const t=await fixture({initial:108});ctx.after(()=>t.db.close());
 const saved=await t.send(0,financeCommand(await t.send(0),'save'));
 const bought=await t.send(0,financeCommand(saved,'consumer'));
 const {statement,loan}=bought.finance;
 assert.equal(statement.transfersOut,100);
 assert.ok(loan.weekAhead.free<0);
 const withdrawn=await t.send(0,financeCommand(bought,'withdraw'));
 assert.equal(withdrawn.finance.statement.transfersIn,100);
 assert.equal(withdrawn.finance.statement.wages,0);
 assert.equal(withdrawn.finance.loan.weekAhead.free,loan.weekAhead.free+100);
 const db=t.env.XILE_DB,user=t.users[0].id;
 // Earlier version and an expired window must not see the other postings.
 assert.equal((await cashStatement(db,user,2,t.clock.worldMs,42*shiftMs)).count,1);
 assert.equal((await cashStatement(db,user,4,t.clock.worldMs+42*shiftMs,42*shiftMs)).count,0)
});

run('resuming after missed due dates cannot disguise a default as an on-time payoff',async ctx=>{
 const t=await fixture();ctx.after(()=>t.db.close());
 const s=await t.state(),id=t.users[0].id;
 const facts={account:{deposit:8000,frozen:0,activeLoans:0,cardDebt:0}};
 const check=(ok,msg)=>assert.ok(ok,msg);
 const command=op=>{
  const v=financeView(s,id,[0],facts,null);
  return {type:'finance',revision:v.revision,tick:v.tick,...v.offers.find(q=>q.op===op)}
 };
 financeAct(s,id,command('consumer'),check,facts,false);
 s.tick+=19;
 const v=financeView(s,id,[0],facts,null);
 assert.equal(v.credit.grade,'D');assert.equal(v.loan.weekAhead.overdue,3);
 assert.equal(v.offers.filter(q=>q.op==='repay').length,1);
 financeAct(s,id,command('repay'),check,facts,false);
 const fixed=financeView(s,id,[0],facts,null);
 assert.equal(fixed.credit.onTime,0);assert.equal(fixed.credit.defaults,1);assert.equal(fixed.credit.late,1);
 assert.equal(fixed.credit.cooldown,42)
});

run('instant round trips settle on the real account but cannot manufacture rating points',async ctx=>{
 const t=await fixture();ctx.after(()=>t.db.close());
 let v=await t.send(0);
 const base=v.finance.credit.score;
 for(let n=1;n<=3;n++){
  const bought=await t.send(0,financeCommand(v,'consumer',q=>q.firm===6));
  v=await t.send(0,financeCommand(bought,'repay',q=>q.price===bought.finance.loan.total));
  const {credit}=v.finance;
  assert.equal(credit.onTime,n);
  assert.equal(credit.scoredPeriods,0);
  assert.equal(credit.score,base);
  assert.equal(credit.factors.repayment,0);
  assert.equal(credit.grade,'B')
 }
 const p=(await t.state()).people[t.users[0].id];
 assert.equal(p.bag[6],3);
 assert.equal(v.finance.statement.count,6)
});

run('credit follows actual elapsed service, weekly limits, late cures and pre-calendar history',async ctx=>{
 const t=await fixture();ctx.after(()=>t.db.close());
 const s=await t.state(),id=t.users[0].id;
 const facts={account:{deposit:8000,frozen:0,activeLoans:0,cardDebt:0}};
 const view=()=>financeView(s,id,[0],facts,null);
 const send=(op,select=()=>true)=>{
  const v=view(),q=v.offers.find(q=>q.op===op&&select(q));
  assert.ok(q);
  const [delta]=financeAct(s,id,{type:'finance',revision:v.revision,tick:v.tick,...q},(ok,message)=>assert.ok(ok,message),facts,false);
  facts.account.deposit+=delta
 };
 const borrow=()=>send('consumer',q=>q.firm===6);
 const clear=()=>send('repay',q=>q.price===view().loan.remaining);
 // Previously recorded closures keep their standing during rollout.
 s.people[id].finance={onTime:1};
 const initial=view().credit.score;assert.equal(initial,72);
 borrow();clear();assert.equal(view().credit.score,initial);
 borrow();s.tick+=6;send('repay');
 assert.equal(view().credit.score,initial+4);
 assert.equal(view().credit.nextScore,42);
 s.tick+=6;clear();assert.equal(view().credit.score,initial+4);
 assert.equal(view().credit.scoredPeriods,2);assert.equal(view().credit.onTime,3);
 s.tick+=30;borrow();s.tick+=6;clear();
 assert.equal(view().credit.grade,'A');assert.equal(view().credit.scoredPeriods,3);
 s.tick+=42;borrow();s.tick+=7;clear();
 const {credit}=view();
 assert.equal(credit.scoredPeriods,3);assert.equal(credit.nextScore,0);
 assert.equal(credit.factors.repayment,12);assert.equal(credit.factors.history,-6);
 assert.equal(credit.score,74);assert.equal(credit.grade,'B');
 facts.account.cardDebt=20;facts.account.activeLoans=1;
 assert.equal(view().credit.score,56);assert.equal(view().credit.factors.borrowing,-16);
 assert.equal(view().credit.factors.card,-2)
});

run('investment, voluntary savings and tuition previews reserve only existing personal payments',async ctx=>{
 const t=await fixture({initial:130});ctx.after(()=>t.db.close());
 const borrowed=await t.send(0,financeCommand(await t.send(0),'consumer',q=>q.firm===6));
 const balance=borrowed.account.deposit;
 const forecast=(v,cmd)=>previewLiquidity(v.account.deposit,v.finance.loan,cmd);
 const invest=financeCommand(borrowed,'invest');
 const projected=forecast(borrowed,invest);
 assert.equal(projected.remaining,borrowed.finance.loan.total);
 assert.equal(projected.free,balance-invest.price-projected.remaining);
 assert.equal(projected.free,forecast(borrowed,financeCommand(borrowed,'save')).free);
 assert.equal(forecast(borrowed,{op:'business',price:500}),undefined);
 const v=await t.send(0,invest);
 assert.equal(projected.free,v.finance.loan.weekAhead.free);
 const text=[],actions=[];
 const el=(_box,_tag,line)=>{if(line)text.push(line);return {setAttribute(){}}};
 careerPanel({data:v,city:0,body:{},card:el,el,button:()=>{},
  action:(_,label,type,args,disabled)=>{if(!disabled)actions.push({type,...args})}});
 const study=actions.find(q=>q.course==='driving');
 assert.ok(study);
 const shortfall=study.price-projected.free;
 assert.ok(shortfall>0);
 assert.ok(text.some(line=>line.includes('还款还差 '+shortfall+' 元')));
 // A forecast is not a debit or a ban on the worker's own choice.
 assert.equal((await t.send(0)).account.deposit,v.account.deposit);
 const enrolled=await t.send(0,{...study,scope:v.linked.scope});
 assert.equal(enrolled.finance.loan.weekAhead.free,-shortfall);
 assert.equal(enrolled.finance.statement.training,study.price)
});
