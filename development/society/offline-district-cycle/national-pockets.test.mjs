import test from 'node:test';
import assert from 'node:assert/strict';
import {child,senior,workedFlag,employedFlag} from './national-roster.mjs';
import {beginPockets,settlePockets,pocketBook} from './national-pockets.mjs';
import {auditPockets} from './national-pocket-audit.mjs';
import {policy} from './national-editions.mjs';

const split=(flags,prior,{pay,spent=0,deduction=0,grant=0,pension=0,benefit=0,opening=200})=>{
 const book={flags:Uint8Array.from(flags),families:Uint32Array.of(0,flags.length)};
 if(prior)opening=prior.cash[0];
 const start=Float64Array.of(opening),n=flags.length-1;
 const receipts={pockets:new Uint32Array(n),openPockets:beginPockets(book,prior,start),
  insurance:Uint16Array.of(deduction+(pension<<5)+(grant<<10)),benefits:Uint16Array.of(benefit)};
 const gross=pay.reduce((sum,p)=>sum+p,0);
 const cash=Float64Array.of(opening+gross-deduction+grant+pension+benefit-spent);
 const state={flags:book.flags,receipts,cash,report:{policy,day:(prior?.report.day??0)+1}};
 assert.equal(settlePockets(book,start,cash,receipts,pay),gross);
 const verify=()=>auditPockets(book,state,pay,{pockets:prior?.receipts.pockets})(0,opening,gross,spent);
 verify();
 const rows=[];
 pocketBook()(book.flags,0,flags.length,0,opening,cash[0],receipts,i=>pay[i],false,rows);
 return {state,rows,verify};
};

test('work, rest and a changed employer retain personal net wages across a restart',()=>{
 const on=workedFlag|employedFlag,off=employedFlag;
 const one=split([child,on,off],null,{pay:[0,40,0],deduction:5});
 assert.equal(one.rows[0],undefined);
 assert.deepEqual(one.rows[1],{openingPocket:100,pocket:135,gross:40,deduction:5,net:35,pension:0,support:0,benefit:0,spent:0});
 assert.equal(one.rows[2].pocket,100);
 const two=split([child,off,workedFlag],structuredClone(one.state),{pay:[0,0,16],deduction:2,spent:19});
 assert.equal(two.rows[1].openingPocket,135);
 assert.equal(two.rows[1].net,0);
 assert.equal(two.rows[2].openingPocket,100);
 assert.equal(two.rows[2].net,14);
 assert.equal(two.rows[1].spent+two.rows[2].spent,19);
 assert.equal(two.state.cash[0],230);
 assert.notEqual(two.rows[1].pocket,two.rows[2].pocket);
 const three=split([child,off,off],two.state,{pay:[0,0,0]});
 for(let j=1;j<=2;j++)assert.equal(three.rows[j].pocket,two.rows[j].pocket);
 two.state.receipts.pockets[1]++;
 assert.throws(two.verify,/personal payroll/);
});

test('only wages fund deductions, pensions reach retirees, children own no cash or wage',()=>{
 const result=split([workedFlag,senior,workedFlag,child],null,
   {pay:[12,0,20,0],deduction:4,grant:5,pension:6,benefit:8,spent:32});
 const [a,b,c,d]=result.rows;
 assert.equal(d,undefined);
 assert.equal(a.deduction+c.deduction,4);assert.equal(b.deduction,0);assert.equal(b.pension,6);
 assert.equal(a.pension+c.pension,0);
 assert.equal(a.pocket+b.pocket+c.pocket,215);
 assert.throws(()=>split([0,child],null,{pay:[0,12]}),/child-wage/);
 assert.throws(()=>split([0,senior],null,{pay:[0,20]}),/retired-wage/);
 assert.throws(()=>split([0,0],null,{pay:[0,0],deduction:5}),/opening/);
 assert.throws(()=>split([0],null,{pay:[0],spent:201}),/personal-bill/);
});

test('cent and odd-unit splits never spend another member’s balance twice',()=>{
 for(let opening=0;opening<=16;opening++)for(let paid=0;paid<=opening+14;paid++){
  const first=split([workedFlag,0,0],null,{pay:[16,0,0],deduction:2,spent:paid,opening});
  const end=opening+14-paid;
  assert.equal(first.rows.reduce((s,r)=>s+r.pocket,0),end);
  for(const row of first.rows)assert.ok(row.pocket>=0&&row.spent<=row.openingPocket+row.net);
 }
 const one=split([0,0],null,{pay:[0,0]});
 delete one.state.receipts.pockets;
 assert.throws(()=>split([0,0],one.state,{pay:[0,0]}),/missing-personal/);
});
