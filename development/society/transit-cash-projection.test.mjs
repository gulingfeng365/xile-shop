import test from 'node:test';
import assert from 'node:assert/strict';
import {projectTransitCash,projectOperatingCash,transitCashCategories,enterpriseOperatingCategories} from './transit-cash-projection.mjs';
const route={line:'metro-x',mode:'metro',operatorAccount:'metro-company',from:100,to:200};
const bus={...route,line:'bus-x',mode:'bus',operatorAccount:'bus-company'};
const row=(tx,category,amount,{at=120,other='counterparty',r=route,rev=null,status='posted'}={})=>({
 tx,category,currency:'FED',status,mode:r.mode,line:r.line,at,reverses:rev,authority:'existing-paired-ledger',
 postings:[{id:tx+':1',account:r.operatorAccount,delta:amount},{id:tx+':2',account:other,delta:-amount}]
});
const complete=Object.fromEntries(transitCashCategories.map(k=>[k,'complete']));
test('matched fare and subsidy minus actual electricity, fuel, payroll and maintenance; no estimate or repetition',()=>{
 const fare=row('1','fare',12,{other:'rider'});
 const rows=[fare,{...fare,postings:[...fare.postings].reverse()},row('2','subsidy',4),row('3','electricity',-2),
  row('4','fuel',-1),row('5','payroll',-4),row('6','maintenance',-2),row('7','maintenance',-40,{status:'estimated'}),
  row('8','fare',70,{r:bus})];
 const p=projectTransitCash({...route,rows:rows.filter(x=>x.status==='posted'),coverage:complete});
 assert.equal(p.status,'complete');
 assert.equal(p.categories.fare.entries,1);
 assert.equal(p.postedRevenueSubtotal,16);
 assert.equal(p.postedExpenseSubtotal,9);
 assert.equal(p.operatingCashNet,7);
 const withEstimate=projectTransitCash({...route,rows,coverage:complete});
 assert.equal(withEstimate.categories.maintenance.postedSubtotal,2);
 assert.equal(withEstimate.operatingCashNet,null);
});
test('bus and metro are separate; missing accounts stay unconnected, not mysteriously zero',()=>{
 const rows=[row('01','fare',7,{r:bus}),row('02','fare',17),row('03','payroll',-6,{r:bus})];
 const p=projectTransitCash({...bus,rows});
 assert.equal(p.postedRevenueSubtotal,7);
 assert.equal(p.postedExpenseSubtotal,6);
 assert.equal(p.categories.electricity.posted,null);
 assert.equal(p.categories.electricity.postedSubtotal,null);
 assert.equal(p.categories.electricity.coverage,'not-connected');
 assert.equal(p.operatingCashNet,null);
 const m=projectTransitCash({...route,rows});
 assert.equal(m.postedRevenueSubtotal,17);
 assert.equal(m.postedExpenseSubtotal,null);
});
test('partial refunds restore the prior category, cannot exceed the original, and use their actual posting period',()=>{
 const rows=[row('old','fare',9,{at:70,other:'rider'}),row('new','fare',15,{other:'other-rider'}),
  row('refund','fare',-3,{at:124,other:'rider',rev:'old'}),row('wrong','fare',-3,{at:125,other:'stranger',rev:'old'}),
  row('past','fare',-7,{at:126,other:'rider',rev:'old'}),row('salary','payroll',-6,{other:'employee'}),
  row('wageback','payroll',1,{at:129,other:'employee',rev:'salary'})];
 const p=projectTransitCash({...route,rows,coverage:complete});
 assert.equal(p.categories.fare.postedSubtotal,12);
 assert.equal(p.categories.payroll.postedSubtotal,5);
 assert.equal(p.operatingCashNet,null);
 assert.deepEqual(p.warnings,['invalid-reversal']);
});
test('conflicting transaction ids and copied posting ids do not create income twice; an unpaired debit is rejected',()=>{
 const fare=row('1','fare',12);
 const copied={...fare,tx:'changed'};
 const unpaired=row('2','fare',8);unpaired.postings[1].delta=-7;
 const third=row('3','fare',6);
 const p=projectTransitCash({...route,rows:[fare,copied,unpaired,third],coverage:complete});
 assert.equal(p.categories.fare.postedSubtotal,6);
 assert.deepEqual(p.warnings,['conflicting-posting-id','unverified-or-unbalanced']);
 assert.equal(p.status,'partial');
});

test('company cash report keeps principal, owner funds and investment out of profit, interest separate',()=>{
 const company={...route,line:'bookstore-x',mode:'enterprise',operatorAccount:'book-company'};
 const rows=[
  row('sale','sales',34,{r:company,other:'buyer'}),
  row('subsidy','subsidy',4,{r:company,other:'treasury'}),
  row('salary','payroll',-8,{r:company,other:'staff'}),
  row('electric','electricity',-8,{r:company,other:'utility'}),
  row('owed','loanDraw',999,{r:company,other:'lender'}),
  row('repaid','loanPrincipal',-22,{r:company,other:'lender'}),
  row('interest','interestExpense',-3,{r:company,other:'lender'}),
  row('stock','investmentOutflow',-100,{r:company,other:'deal-partner'}),
  row('seed','ownerInjection',700,{r:company,other:'founder'})
 ];
 const coverage=Object.fromEntries([...enterpriseOperatingCategories,'interestIncome','interestExpense'].map(k=>[k,'complete']));
 const p=projectOperatingCash({...company,projectId:company.line,rows,coverage});
 assert.equal(p.operatingCashNet,22);
 assert.equal(p.cashNetAfterInterest,19);
 assert.equal(p.postedRevenueSubtotal,38);
 assert.equal(p.postedExpenseSubtotal,16);
 assert.equal(p.financingAndInvestment.loanDraw.postedSubtotal,999);
 assert.equal(p.financingAndInvestment.loanPrincipal.postedSubtotal,22);
 assert.equal(p.financingAndInvestment.ownerInjection.postedSubtotal,700);
 assert.equal(p.financingAndInvestment.investmentOutflow.postedSubtotal,100);
 assert.equal(p.financingAndInvestment.interestExpense.posted,3);
});
