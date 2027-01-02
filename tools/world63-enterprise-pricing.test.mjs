import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {districtSites} from '../site/city2d-development.js';
import {licences} from '../site/city2d-enterprise.js';
import {create,act} from '../development/society/model.mjs';
import {
 commerceTick,createManagedCompany,enterprise,enterprisePnl,enterpriseView,
 manageCompany,migrateEnterpriseBooks,settleFirmPeriod
} from '../development/society/enterprise.mjs';
import {
 applyInjuryHook,demandAfterPrice,evaluatePricingConsequences,protestTiers
} from '../development/society/world63-pricing-reaction.mjs';

const test=national?run:run.skip;
const desk=id=>({room:id+':1',x:420,y:250});
const mealSite=()=>districtSites.find(q=>q.slot===2);
const check=(ok,reason)=>{if(!ok)throw Error(reason)};

function shopWorld(){
 const site=mealSite();
 const s=create(0);
 s.development={[site.id]:{kind:1,phase:'open'}};
 const op=(user,op,price,extra={})=>act(s,user,{type:'enterprise',id:site.id,op,price,...extra},null,desk(site.id));
 return {s,site,op,license:licences[1]}
}

test('unauthorized direct pricing and outsider proposals are rejected',()=>{
 const {s,op,license}=shopWorld();
 assert.equal(op('owner','register'),-120);
 const before=s.enterprises[mealSite().id].price;
 assert.throws(()=>op('owner','price',license.price+2),/提案与审批/);
 assert.equal(s.enterprises[mealSite().id].price,before);
 assert.throws(()=>op('stranger','proposePrice',license.price+2),/高管|审批|经营/);
 assert.throws(()=>op('stranger','approvePrice'),/高管|审批|经营/);
 assert.equal(s.enterprises[mealSite().id].price,before);
 assert.equal(s.enterprises[mealSite().id].priceHistory.length,1);
});

test('authorized executive proposal and approval writes immutable price history',()=>{
 const {s,site,op,license}=shopWorld();
 op('owner','register');
 const q=s.enterprises[site.id];
 op('owner','proposePrice',license.price+2);
 assert.equal(q.price,license.price);
 assert.equal(q.pendingPrice.price,license.price+2);
 op('owner','approvePrice');
 assert.equal(q.price,license.price+2);
 assert.equal(q.pendingPrice,undefined);
 assert.equal(q.priceHistory.length,2);
 assert.equal(q.priceHistory[1].from,license.price);
 assert.equal(q.priceHistory[1].to,license.price+2);
 assert.equal(q.priceHistory[1].proposedBy,'owner');
 assert.equal(q.priceHistory[1].approvedBy,'owner');
 assert.equal(Object.isFrozen(q.priceHistory[1]),true);
 assert.throws(()=>{q.priceHistory[1].to=99});
 assert.equal(q.priceHistory[1].to,license.price+2);
 const view=enterpriseView(s,'owner')[site.id];
 assert.equal(view.priceHistory[1].to,license.price+2);
 assert.equal(enterpriseView(s,'other')[site.id].priceHistory,undefined);
});

test('reasonable fares keep demand and do not trigger protests',()=>{
 const fair=evaluatePricingConsequences({
  sector:'transit',baselinePrice:8,price:8,crowdSize:40,securityLevel:0.2,ceoPresent:true
 });
 const modest=evaluatePricingConsequences({
  sector:'transit',baselinePrice:8,price:9,crowdSize:40,securityLevel:0.2,ceoPresent:true,previousComplaint:fair.complaintIndex
 });
 assert.ok(fair.demand.ratio>=0.97);
 assert.equal(fair.protest.triggered,false);
 assert.equal(fair.protest.tier,protestTiers.none);
 assert.equal(fair.injury.apply,false);
 assert.ok(modest.demand.ratio>0.7);
 assert.equal(modest.protest.tier,protestTiers.none);
 assert.equal(modest.reasonable,true);
});

test('fare 100 sharply cuts demand, raises complaints, and escalates only when conditions hold',()=>{
 const baseline=demandAfterPrice({baselinePrice:2,price:2,baselineDemand:100,elasticity:-1.45});
 const shock=evaluatePricingConsequences({
  sector:'transit',baselinePrice:2,price:100,crowdSize:40,securityLevel:0.15,ceoPresent:true,ceoHealth:100
 });
 const guarded=evaluatePricingConsequences({
  sector:'transit',baselinePrice:2,price:100,crowdSize:40,securityLevel:0.85,ceoPresent:true,ceoHealth:100
 });
 const emptyStreet=evaluatePricingConsequences({
  sector:'transit',baselinePrice:2,price:100,crowdSize:2,securityLevel:0.15,ceoPresent:true,ceoHealth:100
 });
 const ceoAway=evaluatePricingConsequences({
  sector:'transit',baselinePrice:2,price:100,crowdSize:40,securityLevel:0.15,ceoPresent:false,ceoHealth:100
 });
 assert.ok(shock.demand.demand<baseline.demand*0.05);
 assert.ok(shock.demand.ratio<0.05);
 assert.ok(shock.complaintIndex>=80);
 assert.equal(shock.protest.triggered,true);
 assert.equal(shock.protest.tier,protestTiers.assault);
 assert.equal(shock.protest.shouting,true);
 assert.equal(shock.protest.throwing,true);
 assert.equal(shock.injury.apply,true);
 assert.equal(shock.injury.lethal,false);
 assert.ok(shock.injury.healthDelta<0);
 assert.equal(shock.security.needed,true);
 assert.equal(guarded.protest.assault,false);
 assert.equal(guarded.injury.apply,false);
 assert.ok(guarded.protest.tier<=protestTiers.throwObjects);
 assert.equal(emptyStreet.protest.triggered,false);
 assert.equal(ceoAway.injury.apply,false);
 assert.ok(ceoAway.protest.tier<protestTiers.assault);

 const ceo={health:100};
 const applied=applyInjuryHook(ceo,shock.injury);
 assert.equal(applied.applied,true);
 assert.ok(ceo.health>=1&&ceo.health<100);
 const skipped=applyInjuryHook({health:100},guarded.injury);
 assert.equal(skipped.applied,false);
});

test('transit executives must propose and a separate approver must sign extreme fares',()=>{
 const company=createManagedCompany({
  id:'bus-0',kind:'transit',sector:'transit',owner:'ceo',
  executives:['ceo'],approvers:['board'],price:2,baselinePrice:2,
  cash:500,city:0,securityLevel:0.15,requireSeparateApprover:true,crowdSize:40
 });
 company.crowdSize=40;
 const world={people:{ceo:{health:100},board:{health:100},rider:{health:100}},npcs:Array.from({length:40},()=>({})),firms:[],now:10,tick:1};
 assert.throws(()=>manageCompany(company,'rider',{op:'proposePrice',price:100},check,world),/无权|高管/);
 assert.throws(()=>manageCompany(company,'ceo',{op:'price',price:100},check,world),/提案与审批/);
 manageCompany(company,'ceo',{op:'proposePrice',price:100},check,world);
 assert.equal(company.price,2);
 assert.throws(()=>manageCompany(company,'ceo',{op:'approvePrice'},check,world),/无权|自行审批|审批/);
 manageCompany(company,'board',{op:'approvePrice'},check,world);
 assert.equal(company.price,100);
 assert.equal(company.priceHistory.at(-1).to,100);
 assert.equal(company.priceHistory.at(-1).proposedBy,'ceo');
 assert.equal(company.priceHistory.at(-1).approvedBy,'board');
 assert.ok(company.demandRatio<0.05);
 assert.ok(company.complaintIndex>=80);
 assert.equal(company.protest.triggered,true);
 assert.ok(world.people.ceo.health<100);
 assert.ok(world.people.ceo.health>=1);
});

test('desk refuses an unreceipted payroll without initializing books or writing a journal',()=>{
 const {s,site,op}=shopWorld();
 op('owner','register');
 const q=s.enterprises[site.id];
 delete q.pnl;
 const before=structuredClone(s.enterprises);
 const pay=(id,extra,spot=desk(site.id))=>enterprise(s,id,s.people[id],
  {id:site.id,op:'payWages',...extra},spot,check);
 for(const request of [{},{amount:17},{price:12},{employee:'other',receipt:'client-only'},{amount:17}]){
  assert.throws(()=>pay('owner',request),/缺少已核验收款人/);
  assert.deepEqual(s.enterprises,before);
 }
 assert.throws(()=>pay('other',{}),/仅经营者/);
 assert.throws(()=>pay('owner',{},null),/服务台/);
 assert.deepEqual(s.enterprises,before);
});

test('P&L ledger balances revenue minus wages and costs across periods',()=>{
 const {s,site,op,license}=shopWorld();
 op('owner','register');
 const q=s.enterprises[site.id];
 s.firms.forEach(f=>{f.stock=20;f.open=true;f.sealed=0});
 op('owner','order');
 const before=structuredClone(q);
 assert.throws(()=>op('owner','payWages',12),/缺少已核验收款人/);
 assert.deepEqual(q,before);
 q.stock=6;q.open=true;
 s.people.rider={health:50,energy:40,funds:200,history:[]};
 // Direct buy through enterprise() keeps desk and stock rules, and posts sale P&L.
 enterprise(s,'rider',s.people.rider,{type:'enterprise',id:site.id,op:'buy',price:license.price},desk(site.id),check);
 let books=enterprisePnl(q);
 assert.equal(books.revenue,license.price);
 assert.equal(books.wages,0);
 assert.equal(books.costs,48+Math.floor(license.price/10));
 assert.equal(books.netProfit,books.revenue-books.wages-books.costs);
 assert.equal(books.balanced,true);

 const firm={cash:1000,price:18,owner:'ceo'};
 settleFirmPeriod(firm,{revenue:180,wages:60,costs:40},1);
 settleFirmPeriod(firm,{revenue:90,wages:60,costs:20},2);
 const firmBooks=enterprisePnl(firm);
 assert.equal(firmBooks.revenue,270);
 assert.equal(firmBooks.wages,120);
 assert.equal(firmBooks.costs,60);
 assert.equal(firmBooks.netProfit,270-120-60);
 assert.equal(firmBooks.periods.length>=1,true);
 const periodSum=firmBooks.periods.reduce((n,row)=>n+row.netProfit,0)+firmBooks.current.netProfit;
 assert.equal(periodSum,firmBooks.netProfit);

 const company=createManagedCompany({id:'meal-co',owner:'ceo',price:18,cash:200,sector:'meal',kind:1});
 manageCompany(company,'ceo',{op:'postOperations',sales:5,price:18,wages:24,costs:16},check,{tick:3});
 manageCompany(company,'ceo',{op:'closePeriod'},check,{tick:3});
 manageCompany(company,'ceo',{op:'postOperations',sales:2,price:18,wages:24,costs:8},check,{tick:4});
 const companyBooks=enterprisePnl(company);
 assert.equal(companyBooks.revenue,5*18+2*18);
 assert.equal(companyBooks.netProfit,companyBooks.revenue-companyBooks.wages-companyBooks.costs);
 assert.equal(companyBooks.balanced,true);
});

test('legacy enterprise records without P&L or price history migrate cleanly',()=>{
 const legacy={owner:'owner',kind:1,open:true,cash:72,price:18,stock:5,sales:3,journal:['旧档']};
 migrateEnterpriseBooks(legacy,{baselinePrice:18});
 assert.equal(legacy.priceHistory.length,1);
 assert.equal(legacy.priceHistory[0].to,18);
 assert.equal(legacy.priceHistory[0].source,'legacy-default');
 assert.equal(Object.isFrozen(legacy.priceHistory[0]),true);
 assert.equal(legacy.pnl.revenue,0);
 assert.equal(legacy.pnl.wages,0);
 assert.equal(legacy.pnl.costs,0);
 assert.equal(legacy.pnl.netProfit,0);
 assert.equal(legacy.pnl.migrated,true);
 assert.deepEqual(legacy.executives,['owner']);
 assert.equal(legacy.cash,72);
 assert.equal(legacy.sales,3);

 const {s,site}=shopWorld();
 s.enterprises={[site.id]:{owner:'owner',number:'legacy',kind:1,open:true,cash:40,price:18,stock:6,sales:1,journal:[]}};
 s.people.owner={health:100,energy:70,funds:200,history:[]};
 const view=enterpriseView(s,'owner')[site.id];
 assert.equal(view.pnl.netProfit,0);
 assert.equal(view.priceHistory[0].source,'legacy-default');
 commerceTick(s);
 const migrated=s.enterprises[site.id];
 assert.ok(Array.isArray(migrated.priceHistory));
 assert.equal(migrated.pnl.netProfit,migrated.pnl.revenue-migrated.pnl.wages-migrated.pnl.costs);
});

test('approved shop fare of 100 collapses NPC demand compared with the licence price',()=>{
 const {s,site,op,license}=shopWorld();
 op('owner','register');
 const q=s.enterprises[site.id];
 q.open=true;q.stock=6;
 for(const p of s.npcs){p.funds=400;p.energy=40;p.health=50}
 const baselineSales=()=>{
  const copySales=q.sales;
  commerceTick(s);
  return q.sales-copySales
 };
 s.tick=1;
 const fair=baselineSales();
 q.lastBooking=null;q.stock=6;
 op('owner','proposePrice',100);
 op('owner','approvePrice');
 assert.equal(q.price,100);
 s.tick=2;
 const shocked=baselineSales();
 assert.ok(fair>=1);
 assert.equal(shocked,0);
 assert.ok((q.complaintIndex??0)>20);
 assert.ok((q.demandRatio??1)<0.2);
});
