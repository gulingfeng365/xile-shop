import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,advance} from './model.mjs';
import {processDeliveries,commerceTick} from './enterprise.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {enterpriseReviewScope as scope,observeEnterpriseLabour,reviewEnterpriseLabour}
 from './world63-occupation-market-feedback.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const epoch='synthetic.market-staffing-test.v1',city=2,door=districtSites.find(s=>s.city===city&&s.slot===2).id;
const owner='private-synthetic-shop-owner',spot={room:door+':1',x:420,y:250};
function operatingCycle(count,price=18,{npcMarket=false}={}){
 // Seed only a built lot and upstream stocks. The old production
 // simulation owns registration, official shop action shapes, physical
 // service counter, supply purchase, shipment delay, sales, tax and books.
 const s=create(0);
 s.development??={};
 s.development[door]={kind:1,phase:'open'};
 for(const f of s.firms)f.stock=64;
 let seq=1;
 const issue=(op,who=owner,arg={},at=spot)=>{
  const d=act(s,who,{type:'enterprise',id:door,op,...arg},null,at);
  seq++;
  return d;
 };
 assert.throws(()=>issue('register',owner,{}, {room:'street',x:420,y:250}),/服务台/);
 assert.equal(issue('register'),-120);assert.equal(issue('open'),0);
 const opening=observeEnterpriseLabour(s,{scope,epoch,version:seq,door});
 assert.ok(opening.ok,JSON.stringify(opening));
 assert.equal(opening.cash,120);assert.equal(opening.window,0);
 const q=s.enterprises[door],treasury=s.treasury;
 assert.equal(issue('order'),0);
 assert.equal(q.stock,0);assert.equal(q.cash,72);
 const due=q.delivery.due;
 assert.ok(due>0&&due<shiftMs);
 assert.equal(processDeliveries(s,due-1),false);
 assert.equal(q.stock,0);
 s.now=due;
 assert.equal(processDeliveries(s,due),true);
 assert.equal(q.stock,6);
 if(price!==18){
  assert.throws(()=>issue('proposePrice','not-this-shop-owner',{price}),/高管|审批/);
  assert.equal(issue('proposePrice',owner,{price}),0);
  assert.equal(q.price,18);
  assert.equal(issue('approvePrice'),0);
  assert.equal(q.price,price);
 }
 if(npcMarket){
  // Same isolated city residents, stock, liquidity and hunger. Only the
  // policy-approved posted price varies. The real game decides the sale.
  const locals=s.npcs.filter((_,i)=>s.firms[Math.floor(i/5)].city===city).slice(0,6);
  assert.equal(locals.length,6);
  for(const p of locals){p.energy=63;p.funds=500;}
  const pools=[];pools[city]=locals;
  commerceTick(s,pools);
  assert.equal(locals.reduce((sum,p)=>sum+p.funds,0),3000-count*price);
 }else for(let i=0;i<count;i++){
  assert.equal(issue('buy','synthetic-counter-customer-'+i,{price}),-price);
 }
 assert.equal(q.stock,6-count);
 assert.equal(q.sales,count);
 assert.equal(s.treasury-treasury,count*Math.floor(price/10));
 assert.equal(issue('close'),0); // Explicitly no background buyer in the next period.
 advance(s,shiftMs);
 assert.equal(s.tick,1);
 assert.equal(issue('open'),0);
 assert.equal(q.sales,count);
 const closing=observeEnterpriseLabour(s,{scope,epoch,version:seq,door});
 assert.ok(closing.ok,JSON.stringify(closing));
 assert.equal(closing.window,1);
 return {s,opening,closing};
}
const staffing=(closing,over={},finance={})=>({
 positions:{scope,epoch,unit:closing.unit,version:closing.version,existingEmployer:true,verifiedAppointments:true,sector:6,role:0,
  capacity:3,staff:1,unitsPerPost:2,hiring:true,...over},
 funding:{scope,epoch,unit:closing.unit,version:closing.version,kind:'operating-payroll-budget',approved:true,currency:occupationCurrency,
  availableForWages:36,nextShiftCommitments:12,...finance}
});
test('real shop actions create a closed positive result and a budget-limited retail staffing proposal',()=>{
 const x=operatingCycle(5),before=JSON.stringify(x.s.enterprises[door]);
 const r=reviewEnterpriseLabour({...x,...staffing(x.closing)});
 assert.ok(r.ok,JSON.stringify(r));
 assert.deepEqual([r.evidence.revenue,r.evidence.recordedWages,r.evidence.otherCosts,r.evidence.netProfit],[90,0,53,37]);
 assert.equal(x.closing.cash,157);
 assert.equal(r.role.title,'店员');assert.equal(r.role.wagePerShift,12);assert.equal(r.role.currency,'联邦币');
 assert.equal(r.evidence.unitsCompleted,5);assert.equal(r.evidence.unfulfilledDemand,null);
 assert.equal(r.evidencedPostsFloor,3);assert.equal(r.fundedPosts,2);assert.equal(r.recommendedHires,1);
 assert.equal(r.actualAppointmentsChanged,0);assert.equal(r.formalChange,false);
 assert.equal(JSON.stringify(x.s.enterprises[door]),before);
});
test('real short sales and setup costs suppress hiring without using missing demand to fire',()=>{
 const x=operatingCycle(1);
 const p=reviewEnterpriseLabour({...x,...staffing(x.closing)});
 assert.ok(p.ok,JSON.stringify(p));
 assert.deepEqual([p.evidence.revenue,p.evidence.otherCosts,p.evidence.netProfit],[18,49,-31]);
 assert.equal(p.reason,'operating-loss-review');assert.equal(p.recommendedHires,0);assert.equal(p.payrollCapacityReview,0);
 assert.equal(p.evidence.demandCoverage,'observed-sales-floor-only');
 const short=reviewEnterpriseLabour({...x,...staffing(x.closing,{staff:2},{availableForWages:12,nextShiftCommitments:12})});
 assert.equal(short.payrollCapacityReview,2);assert.equal(short.actualAppointmentsChanged,0);
});
test('actual repricing goes through proposal then approval and does not authorize payroll',()=>{
 const x=operatingCycle(5,24);
 const ready=reviewEnterpriseLabour({...x,...staffing(x.closing)});
 assert.deepEqual([ready.evidence.openingPrice,ready.evidence.closingPrice,ready.evidence.revenue,ready.evidence.netProfit],[18,24,120,62]);
 assert.equal(ready.evidence.unfulfilledDemand,null);
 const blocked=reviewEnterpriseLabour({...x,...staffing(x.closing,{}, {approved:false})});
 assert.equal(blocked.reason,'unit-specific-payroll-budget-unavailable');
 assert.equal(blocked.evidence.netProfit,62);
 assert.equal(reviewEnterpriseLabour({...x,...staffing(x.closing,{verifiedAppointments:false})}).reason,'verified-unit-positions-unavailable');
 assert.equal(reviewEnterpriseLabour({...x,...staffing(x.closing,{}, {availableForWages:x.closing.cash+1})}).reason,'unit-specific-payroll-budget-unavailable');
 assert.equal(reviewEnterpriseLabour({...x,...staffing(x.closing,{}, {unit:'not-this-verified-unit'})}).reason,'unit-specific-payroll-budget-unavailable');
});
test('unclosed, stale, capital-flow and mismatched posting snapshots cannot pretend to be a clear operating window',()=>{
 const x=operatingCycle(3);
 const p=staffing(x.closing);
 assert.equal(observeEnterpriseLabour(x.s,{scope,epoch:'formal-national-world',version:x.closing.version,door}).ok,false);
 assert.equal(reviewEnterpriseLabour({...x,...p,closing:x.opening}).reason,'exact-consecutive-closed-window-needed');
 assert.equal(reviewEnterpriseLabour({...x,...p,closing:{...x.closing,epoch:'synthetic.other-run'}}).reason,'exact-consecutive-closed-window-needed');
 assert.equal(reviewEnterpriseLabour({...x,...p,closing:{...x.closing,cash:x.closing.cash+60}}).reason,'book-cash-and-completed-sales-do-not-reconcile');
 assert.equal(reviewEnterpriseLabour({...x,...p,closing:{...x.closing,sales:x.closing.sales+1}}).reason,'book-cash-and-completed-sales-do-not-reconcile');
});


test('the real NPC market rejects the greatly increased approved price in the same isolated trial',()=>{
 const normal=operatingCycle(1,18,{npcMarket:true}),expensive=operatingCycle(0,72,{npcMarket:true});
 const a=reviewEnterpriseLabour({...normal,...staffing(normal.closing)});
 const b=reviewEnterpriseLabour({...expensive,...staffing(expensive.closing)});
 assert.deepEqual([a.evidence.unitsCompleted,b.evidence.unitsCompleted],[1,0]);
 assert.deepEqual([a.evidence.revenue,b.evidence.revenue],[18,0]);
 assert.deepEqual([a.evidence.netProfit,b.evidence.netProfit],[-31,-48]);
 assert.equal(b.recommendedHires,0);assert.equal(b.payrollCapacityReview,0);
 assert.equal(b.evidence.unfulfilledDemand,null);
});
