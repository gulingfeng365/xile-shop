import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,advance,view} from './model.mjs';
import {processDeliveries,commerceTick,enterpriseView} from './enterprise.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {shopCounter} from '../../site/city2d-enterprise.js';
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


function renderCounter(data,{expand=true}={}){
 const body={textContent:''},title={textContent:''},actions={items:[],
  replaceChildren(){this.items=[];},append(child){this.items.push(child);},contains(c){return this.items.includes(c);}};
 const modal={open:true};
 shopCounter({id:door,kind:1,society:{tradeSnapshot:()=>data,compete:async()=>{assert.fail('read must not issue a mutation');}},
  button:(label,fn)=>({label,fn}),title,body,actions,modal});
 if(expand)actions.items.find(x=>x.label==='查看用工建议（只读）')?.fn();
 return {text:body.textContent,actions:actions.items.map(x=>x.label)};
}

test('actual existing owner book route and counter show bounded staffing advice; public and executives do not gain book access',()=>{
 const x=operatingCycle(5),q=x.s.enterprises[door],before=JSON.stringify(q);
 const ownerData=view(x.s,owner,[city]),m=ownerData.enterprises[door],r=m.staffingReview;
 assert.equal(r.status,'recorded-closed-period');assert.equal(r.observedWindow,0);
 assert.equal(r.recordedNetProfit,37);assert.equal(r.recordedSales,5);assert.equal(r.unfulfilledDemand,null);
 assert.equal(r.roleReference.title,'店员');assert.equal(r.roleReference.wagePerShift,12);
 assert.equal(r.profitReferenceShifts,3);assert.equal(r.approvedWageBudget,null);
 assert.equal(r.approvedPositions,null);assert.equal(r.verifiedStaff,null);assert.equal(r.recommendedHires,null);
 assert.equal(JSON.stringify(q),before);
 const collapsed=renderCounter(ownerData,{expand:false});
 assert.doesNotMatch(collapsed.text,/理论折合|用工与工资预算/);
 assert.ok(collapsed.actions.includes('查看用工建议（只读）'));
 const ownerCard=renderCounter(ownerData);
 assert.match(ownerCard.text,/用工与工资预算（只读建议）/);
 assert.match(ownerCard.text,/已记成交 5 笔/);
 assert.match(ownerCard.text,/参考岗位：店员 · 12 联邦币/);
 assert.match(ownerCard.text,/理论折合 3 个参考工班；非可用预算、非招聘名额/);
 assert.match(ownerCard.text,/岗位上限、现员和批准工资预算未核实/);
 assert.ok(ownerCard.actions.includes('刷新账目')&&ownerCard.actions.includes('发放工资 12 元'));
 assert.equal(ownerCard.actions.some(a=>/招聘|裁员|补员/.test(a)),false);
 const nonOwner='pricing-only-executive';
 q.executives.push(nonOwner);
 const visitorData=view(x.s,nonOwner,[city]);
 assert.equal(visitorData.enterprises[door].mine,undefined);assert.equal(visitorData.enterprises[door].pnl,undefined);
 assert.equal(visitorData.enterprises[door].staffingReview,undefined);
 assert.equal(enterpriseView(x.s,'other-person')[door].staffingReview,undefined);
 assert.doesNotMatch(renderCounter(visitorData).text,/用工与工资预算|净盈亏|理论折合/);
 assert.equal(renderCounter(visitorData).actions.some(a=>/发放工资/.test(a)),false);
 const orphaned={...x.s,enterprises:{[door]:{...q,owner:undefined,staffingReview:{invented:true}}}};
 const unclaimed=enterpriseView(orphaned,undefined)[door];
 assert.equal(unclaimed.mine,undefined);assert.equal(unclaimed.pnl,undefined);assert.equal(unclaimed.staffingReview,undefined);
});
test('native zero recorded sales, missing records and unmeasured demand remain distinct on the owner counter',()=>{
 const x=operatingCycle(0,72,{npcMarket:true}),q=x.s.enterprises[door];
 const byOwner=()=>({enterprises:enterpriseView(x.s,owner)});
 let data=byOwner(),r=data.enterprises[door].staffingReview,card=renderCounter(data);
 assert.equal(r.recordedSales,0);assert.equal(r.revenue,0);assert.equal(r.recordedNetProfit,-48);assert.equal(r.unfulfilledDemand,null);
 assert.match(card.text,/该班已记成交 0 笔/);
 assert.match(card.text,/未满足需求未记录，不能认定没有需求/);
 assert.match(card.text,/先复核亏损和成本，再评估新增岗位/);
 q.pnl.periods=[]; // Missing historical rows are not a measured zero.
 data=byOwner();r=data.enterprises[door].staffingReview;card=renderCounter(data);
 assert.equal(r.status,'no-recorded-closed-period');assert.equal(r.recordedSales,undefined);
 assert.match(card.text,/尚无已记录关账；不能把未观测成交当成0笔/);
 assert.doesNotMatch(card.text,/该班已记成交 0 笔/);
});
test('new-window sales and incomplete legacy books cannot be promoted to verified old-period demand or wages',()=>{
 const x=operatingCycle(5),q=x.s.enterprises[door];
 assert.equal(act(x.s,'a-later-period-customer',{type:'enterprise',id:door,op:'buy',price:18},null,spot),-18);
 const byOwner=()=>({enterprises:enterpriseView(x.s,owner)});
 let data=byOwner(),review=data.enterprises[door].staffingReview;
 assert.equal(q.sales,6);assert.equal(review.recordedSales,null);
 assert.match(renderCounter(data).text,/成交笔数未单独记录，不能使用累计销量替代/);
 q.pnl.migrated=true;
 data=byOwner();review=data.enterprises[door].staffingReview;
 assert.equal(review.coverage,'legacy-postings-only');assert.equal(review.recordedNetProfit,37);
 assert.equal(review.profitReferenceShifts,null);assert.equal(review.approvedWageBudget,null);assert.equal(review.recommendedHires,null);
 assert.match(renderCounter(data).text,/旧账仅覆盖已记录部分/);
 assert.doesNotMatch(renderCounter(data).text,/理论折合/);
});

// Optional Chromium test of the shipped counter module and its real dialog
// markup/CSS. The localhost server receives only actual synthetic fixture
// owner/non-owner projections, never account tokens, real players or writes.
test('real desktop/mobile Chromium counter keeps the owner read-only review collapsible and private',
 {skip:process.env.XILE_ENTERPRISE_BROWSER!=='1'},async t=>{
 const {createServer}=await import('node:http');
 const {readFile}=await import('node:fs/promises');
 const {createRequire}=await import('node:module');
 const imported=createRequire(import.meta.url)('playwright');
 const x=operatingCycle(5);
 const views={
  owner:{enterprises:enterpriseView(x.s,owner),now:x.s.now},
  guest:{enterprises:enterpriseView(x.s,'local-fixture-unrelated'),now:x.s.now}
 };
 const markup='<!doctype html><html lang="zh-CN" data-nation="63"><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<link rel="stylesheet" href="/city2d.css"><dialog id="placeNote" aria-labelledby="title">'+
  '<h2 id="title"></h2><p id="body"></p><div id="rides"></div><a id="visit"></a>'+
  '<form method="dialog"><button autofocus>返回</button></form></dialog>'+
  '<script type="module">import {shopCounter} from "/city2d-enterprise.js";'+
  'const get=id=>document.getElementById(id),modal=get("placeNote"),'+
  'button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b};'+
  'const data=await(await fetch("/fixture"+location.search)).json();window.reviewNetworkCalls=0;'+
  'shopCounter({id:'+JSON.stringify(door)+',kind:1,button,title:get("title"),body:get("body"),actions:get("rides"),modal,'+
  'society:{tradeSnapshot:()=>data,compete:()=>{window.reviewNetworkCalls++;throw Error("no mutation in read-only fixture")}}});'+
  'modal.showModal();window.counterReady=true;</script></html>';
 const server=createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://127.0.0.1');
   if(u.pathname==='/'){res.setHeader('content-type','text/html;charset=utf-8');res.end(markup);return}
   if(u.pathname==='/fixture'){res.setHeader('content-type','application/json');res.end(JSON.stringify(views[u.searchParams.get('actor')==='owner'?'owner':'guest']));return}
   if(/^\/city2d[-\w]*\.(?:js|css)$/.test(u.pathname)){
    const blob=await readFile(new URL('../../site'+u.pathname,import.meta.url));
    res.setHeader('content-type',u.pathname.endsWith('.js')?'text/javascript':'text/css');res.end(blob);return
   }
   res.statusCode=404;res.end();
  }catch{res.statusCode=404;res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 t.after(()=>new Promise(resolve=>{server.closeAllConnections?.();server.close(resolve)}));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await imported.chromium.launch({executablePath:process.env.XILE_CHROMIUM_PATH||'/usr/bin/chromium'});
 t.after(async()=>browser.close());
 for(const viewport of [{width:1280,height:720},{width:360,height:640}]){
  const page=await browser.newPage({viewport});
  await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  await page.goto(base+'/?actor=owner');await page.waitForFunction(()=>window.counterReady===true);
  const body=page.locator('#body'),toggle=page.getByRole('button',{name:'查看用工建议（只读）'});
  assert.equal(await toggle.isVisible(),true);
  assert.doesNotMatch(await body.innerText(),/理论折合/);
  await toggle.click();assert.match(await body.innerText(),/已记成交 5 笔/);
  assert.match(await body.innerText(),/理论折合 3 个参考工班；非可用预算、非招聘名额/);
  assert.match(await body.innerText(),/未满足需求未记录/);
  const measure=await page.locator('#placeNote').evaluate(d=>({left:d.getBoundingClientRect().left,
   right:d.getBoundingClientRect().right,width:d.clientWidth,scrollWidth:d.scrollWidth,vertical:d.scrollHeight> d.clientHeight}));
  assert.ok(measure.left>=-1&&measure.right<=viewport.width+1&&measure.scrollWidth<=measure.width+2,
   'counter horizontal overflow: '+JSON.stringify({viewport,measure}));
  await page.getByRole('button',{name:'刷新账目'}).scrollIntoViewIfNeeded();
  assert.equal(await page.getByRole('button',{name:'刷新账目'}).isVisible(),true);
  await page.getByRole('button',{name:'收起用工建议'}).click();
  assert.doesNotMatch(await body.innerText(),/理论折合/);
  assert.equal(await page.evaluate(()=>window.reviewNetworkCalls),0);
  await page.getByRole('button',{name:'返回',exact:true}).click();
  assert.equal(await page.locator('#placeNote').evaluate(d=>d.open),false);
  await page.goto(base+'/?actor=guest');await page.waitForFunction(()=>window.counterReady===true);
  assert.equal(await page.getByRole('button',{name:'查看用工建议（只读）'}).count(),0);
  assert.doesNotMatch(await page.locator('#body').innerText(),/用工与工资预算|理论折合|净盈亏/);
  assert.equal(await page.evaluate(()=>window.reviewNetworkCalls),0);
  console.log(JSON.stringify({browser:'Chromium',viewport,ownerReviewExpanded:true,guestReviewHidden:true,
   horizontalOverflow:false,readOnlyActionNetworkCalls:0,localFixture:true}));
  await page.close();
 }
});
