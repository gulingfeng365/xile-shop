import {licences,orderCost,openingCapital} from '../../site/city2d-enterprise.js';
import {byDoor} from '../../site/city2d-development.js';
import {mapCities} from '../../site/city2d-cities.js';
import {travelKm} from '../../site/city2d-nation.js';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {originY} from '../../site/city2d-region.js';
import {localDay} from '../../site/city2d-leisure.js';
import {inCustody} from '../../site/city2d-law.js';
import {ownerEnterpriseStaffingReview} from './world63-occupation-market-feedback.mjs';
import {
 applyInjuryHook,demandAcceptsSale,evaluatePricingConsequences,sectorProfile
} from './world63-pricing-reaction.mjs';

const maxPrice=200;
const wageDefault=12;

function entry(q,text){
 q.journal.unshift(text);q.journal.length=Math.min(6,q.journal.length)
}
function money(n){
 return Number.isSafeInteger(n)?n:0
}
function emptyPeriod(){
 return {revenue:0,wages:0,costs:0,netProfit:0}
}
function freezeHistory(row){
 return Object.freeze({...row})
}
function booksNet(books){
 books.netProfit=books.revenue-books.wages-books.costs;
 books.current.netProfit=books.current.revenue-books.current.wages-books.current.costs;
 return books
}
export function emptyPnl(cash=0){
 return {
  revenue:0,wages:0,costs:0,netProfit:0,
  cashOpen:money(cash),period:null,migrated:false,
  current:emptyPeriod(),periods:[]
 }
}
export function migrateEnterpriseBooks(q,{baselinePrice,tick=null}={}){
 if(!q||typeof q!=='object')return q;
 const price=Number.isInteger(q.price)?q.price:(baselinePrice??0);
 if(!Array.isArray(q.priceHistory)||!q.priceHistory.length){
  q.priceHistory=[freezeHistory({
   seq:1,from:null,to:price,proposedBy:q.owner??null,approvedBy:q.owner??null,
   at:null,source:'legacy-default'
  })];
 }else{
  q.priceHistory=q.priceHistory.map((row,i)=>Object.isFrozen(row)?row:freezeHistory({
   seq:row.seq??i+1,from:row.from??null,to:row.to??price,
   proposedBy:row.proposedBy??q.owner??null,approvedBy:row.approvedBy??q.owner??null,
   at:row.at??null,source:row.source??'legacy-default'
  }));
 }
 if(!q.pnl||typeof q.pnl!=='object'){
  q.pnl=emptyPnl(q.cash??0);
  q.pnl.migrated=true;
 }else{
  q.pnl.revenue=money(q.pnl.revenue);
  q.pnl.wages=money(q.pnl.wages);
  q.pnl.costs=money(q.pnl.costs);
  q.pnl.cashOpen=Number.isSafeInteger(q.pnl.cashOpen)?q.pnl.cashOpen:money(q.cash);
  q.pnl.current=q.pnl.current&&typeof q.pnl.current==='object'?{
   revenue:money(q.pnl.current.revenue),wages:money(q.pnl.current.wages),
   costs:money(q.pnl.current.costs),netProfit:0
  }:emptyPeriod();
  q.pnl.periods=Array.isArray(q.pnl.periods)?q.pnl.periods:[];
  booksNet(q.pnl);
 }
 if(!Array.isArray(q.executives))q.executives=q.owner?[q.owner]:[];
 if(!Array.isArray(q.approvers))q.approvers=q.owner?[q.owner]:[];
 if(!Array.isArray(q.journal))q.journal=[];
 if(tick!=null)rollPeriod(q,tick);
 booksNet(q.pnl);
 return q
}
function rollPeriod(q,tick){
 const books=q.pnl;
 if(books.period==null){books.period=tick;return}
 if(books.period===tick)return;
 books.periods.push({
  period:books.period,
  revenue:books.current.revenue,wages:books.current.wages,
  costs:books.current.costs,netProfit:books.current.revenue-books.current.wages-books.current.costs
 });
 books.current=emptyPeriod();
 books.period=tick
}
export function postPnl(q,{revenue=0,wages=0,costs=0,tick=null}={}){
 migrateEnterpriseBooks(q,{tick});
 const books=q.pnl;
 books.revenue+=money(revenue);books.wages+=money(wages);books.costs+=money(costs);
 books.current.revenue+=money(revenue);books.current.wages+=money(wages);books.current.costs+=money(costs);
 return booksNet(books)
}
export function enterprisePnl(q){
 migrateEnterpriseBooks(q);
 const books=q.pnl;
 const periodSum=books.periods.reduce((n,row)=>n+row.netProfit,0)+books.current.netProfit;
 return {
  revenue:books.revenue,wages:books.wages,costs:books.costs,netProfit:books.netProfit,
  balanced:books.netProfit===books.revenue-books.wages-books.costs&&periodSum===books.netProfit,
  cash:q.cash,cashOpen:books.cashOpen,period:books.period,current:{...books.current},
  periods:books.periods.map(row=>({...row}))
 }
}
export function assertPnlBalanced(q){
 const view=enterprisePnl(q);
 if(view.netProfit!==view.revenue-view.wages-view.costs)throw Error('P&L identity broken');
 const periodSum=view.periods.reduce((n,row)=>n+row.netProfit,0)+view.current.netProfit;
 if(periodSum!==view.netProfit)throw Error('P&L periods do not add up');
 return view
}
function isExecutive(q,id){
 return q.owner===id||(q.executives||[]).includes(id)
}
function isApprover(q,id){
 return q.owner===id||(q.approvers||[]).includes(id)
}
function cityCrowd(s,city){
 if(!Number.isInteger(city))return 0;
 const locals=(s.npcs||[]).filter((_,n)=>s.firms?.[Math.floor(n/5)]?.city===city);
 return locals.length||Math.min(48,(s.npcs||[]).length)
}
function reactionFor(s,q,door,{ceoPresent,ceoHealth}={}){
 const parcel=door!=null?byDoor.get(door):null;
 const baseline=q.baselinePrice??(Number.isInteger(q.kind)?licences[q.kind]?.price:q.price)??1;
 const profile=sectorProfile(q.sector??q.kind);
 return evaluatePricingConsequences({
  sector:q.sector??q.kind,kind:q.kind,baselinePrice:baseline,price:q.price,
  previousComplaint:q.complaintIndex??0,
  crowdSize:q.crowdSize??cityCrowd(s,parcel?.city??q.city),
  securityLevel:q.securityLevel??0.25,
  ceoPresent:ceoPresent??false,ceoHealth:ceoHealth??100,
  dependence:q.dependence??profile.dependence,
  elasticity:q.elasticity??profile.elasticity
 })
}
function rememberReaction(q,reaction){
 q.complaintIndex=reaction.complaintIndex;
 q.demandRatio=reaction.demand.ratio;
 q.protest=reaction.protest;
 q.securityNeed=reaction.security;
 q.lastReaction=reaction;
}
function maybeConfront(s,q,reaction,ceoId){
 rememberReaction(q,reaction);
 if(!reaction.injury.apply||!ceoId)return reaction;
 const ceo=s.people?.[ceoId];
 if(!ceo)return reaction;
 applyInjuryHook(ceo,reaction.injury);
 entry(q,'总部抗议升级，负责人受伤');
 return reaction
}
function sale(s,q,channel='到店'){
 migrateEnterpriseBooks(q,{tick:s.tick??null});
 const tax=Math.floor(q.price/10);
 q.stock--;q.sales++;q.cash+=q.price-tax;s.treasury+=tax;
 postPnl(q,{revenue:q.price,costs:tax,tick:s.tick??null});
 entry(q,channel+'成交 '+q.price+' 元，税费 '+tax+' 元')
}
function receive(q,now){
 if(!q.delivery||q.delivery.due>now)return false;
 entry(q,q.delivery.source+' 已交付 6 份物资');
 q.stock+=6;delete q.delivery;return true
}
// Reuse the payroll's city rosters. A meal or treatment requires a local
// customer. Lodging and tuition can also receive a remote reservation.
function customer(pool,key,busy,q,s){
 if(!pool?.length)return;
 const start=(key+s.tick*17)%pool.length,now=s.tick*shiftMs;
 for(let n=0;n<Math.min(pool.length,12);n++){
  const p=pool[(start+n)%pool.length];
  if(busy.has(p)||p.funds<100+q.price||inCustody(p.armory?.case)||p.knockedOutUntil>now||p.tram)continue;
  if(q.kind===2&&(p.health??100)>=100)continue;
  if(q.kind===3&&p.tuitionDay===localDay(now))continue;
  if(q.kind<2&&(p.energy??75)>85)continue;
  return p
 }
}
function npcBuys(q,s,key){
 const baseline=licences[q.kind].price;
 const reaction=evaluatePricingConsequences({
  kind:q.kind,baselinePrice:baseline,price:q.price,
  previousComplaint:q.complaintIndex??0,crowdSize:0,securityLevel:q.securityLevel??0.25
 });
 q.complaintIndex=reaction.complaintIndex;
 q.demandRatio=reaction.demand.ratio;
 const roll=((key+s.tick*13)%100)/100;
 return demandAcceptsSale(reaction,roll)
}
export function commerceTick(s,locals){
 if(!s.enterprises)return;
 const busy=new Set();
 for(const [door,q] of Object.entries(s.enterprises)){
  migrateEnterpriseBooks(q,{baselinePrice:licences[q.kind]?.price,tick:s.tick});
  receive(q,s.tick*shiftMs);
  if(!q.open||!q.stock||q.lastBooking===s.tick)continue;
  const {city,key}=byDoor.get(door);
  if(!npcBuys(q,s,key))continue;
  const pool=locals?.[city]??s.npcs.filter((_,n)=>s.firms[Math.floor(n/5)].city===city);
  let p=customer(pool,key,busy,q,s),remote=false;
  if(!p&&(q.kind===0||q.kind===3)){
   p=customer(s.npcs,key,busy,q,s);
   remote=!!p&&!pool.includes(p)
  }
  if(!p)continue;
  busy.add(p);p.funds-=q.price;
  q.lastBooking=s.tick;
  const field=remote?'remoteBookings':'localBookings';
  q[field]=(q[field]||0)+1;
  sale(s,q,remote?'异地预约':'本市街坊');
  benefit(p,q.kind,s.tick*shiftMs);
  p.memory='预约了'+mapCities[city].name+'的'+licences[q.kind].item
 }
}
export function processDeliveries(s,now){
 let changed=false;
 for(const q of Object.values(s.enterprises||{}))if(receive(q,now))changed=true;
 return changed
}
function benefit(p,kind,now){
 if(kind===2)p.health=Math.min(100,(p.health??100)+12);
 else if(kind===3){
  p.tuitionDay=localDay(now);
  const daily=p.daily??={},school=daily.school??={credits:0};school.credits++
 }else p.energy=Math.min(100,(p.energy??75)+(kind===0?24:12))
}
export function enterpriseView(s,actor){
 if(!s.enterprises)return;
 return Object.fromEntries(Object.entries(s.enterprises).map(([door,q])=>{
  // Keep the existing private book permission. Compute the extra review
  // before the legacy read getter normalizes missing fields.
  const staffing=ownerEnterpriseStaffingReview(s,{door,actor});
  migrateEnterpriseBooks(q,{baselinePrice:licences[q.kind]?.price});
  if(typeof actor==='string'&&actor&&q.owner===actor){
   const {owner,staffingReview:obsoleteReview,...rest}=q;
   return [door,{...rest,mine:true,pnl:enterprisePnl(q),priceHistory:q.priceHistory.map(row=>({...row})),
    ...(staffing?{staffingReview:staffing}:{})}]
  }
  return [door,{kind:q.kind,open:q.open,stock:q.stock,price:q.price,number:q.number}]
 }))
}
function recordApprovedPrice(q,{from,to,proposedBy,approvedBy,at,source}){
 const seq=(q.priceHistory.at(-1)?.seq||0)+1;
 q.priceHistory.push(freezeHistory({seq,from,to,proposedBy,approvedBy,at,source:source||'approved'}));
 q.price=to
}
function proposePrice(q,id,price,check,licensePrice){
 check(isExecutive(q,id),'仅企业高管可以提出调价');
 check(Number.isInteger(price)&&price>=1&&price<=maxPrice,'报价超出可审批范围');
 check(price!==q.price,'报价与现行价格相同');
 q.pendingPrice={price,proposedBy:id,from:q.price,baseline:licensePrice};
 entry(q,'高管提案调价至 '+price+' 元，待审批')
}
function approvePrice(s,q,id,door,p,check,now){
 check(isApprover(q,id),'仅审批人可以核准调价');
 check(q.pendingPrice&&Number.isInteger(q.pendingPrice.price),'当前没有待审批的调价提案');
 if(q.requireSeparateApprover)check(q.pendingPrice.proposedBy!==id,'提案人不能自行审批');
 const pending=q.pendingPrice;
 recordApprovedPrice(q,{
  from:pending.from,to:pending.price,proposedBy:pending.proposedBy,
  approvedBy:id,at:now??s.now??null,source:'approved'
 });
 delete q.pendingPrice;
 const ceoId=q.owner;
 const ceo=s.people?.[ceoId]||p;
 const reaction=reactionFor(s,q,door,{ceoPresent:!!ceo,ceoHealth:ceo?.health??100});
 maybeConfront(s,q,reaction,ceoId);
 entry(q,'已核准新报价 '+q.price+' 元');
 if(reaction.protest.triggered)entry(q,'公众投诉指数 '+reaction.complaintIndex+'，总部出现'+reaction.protest.tierName)
}
function rejectPrice(q,id,check){
 check(isApprover(q,id)||isExecutive(q,id),'仅高管或审批人可以撤回提案');
 check(q.pendingPrice,'当前没有待审批的调价提案');
 delete q.pendingPrice;
 entry(q,'调价提案已撤回')
}

export function createManagedCompany({
 id,kind='transit',sector='transit',owner,executives,approvers,price=2,baselinePrice,
 cash=0,city=0,securityLevel=0.25,requireSeparateApprover=false,staff=[]
}={}){
 const baseline=baselinePrice??price;
 const company={
  id,kind,sector,owner,city,open:true,cash,price,baselinePrice:baseline,sales:0,
  stock:0,staff:[...staff],securityLevel,requireSeparateApprover,
  executives:[...(executives|| (owner?[owner]:[]))],
  approvers:[...(approvers|| (owner?[owner]:[]))],
  journal:['公司账簿已建立'],priceHistory:[],pnl:emptyPnl(cash),complaintIndex:0
 };
 return migrateEnterpriseBooks(company,{baselinePrice:baseline})
}
export function manageCompany(company,actor,action,check=(ok,reason)=>{if(!ok)throw Error(reason)},world={people:{},npcs:[],firms:[]}){
 migrateEnterpriseBooks(company,{baselinePrice:company.baselinePrice??company.price,tick:world.tick??null});
 const op=action?.op;
 if(op==='proposePrice'){
  check(isExecutive(company,actor),'无权提出调价');
  proposePrice(company,actor,action.price,check,company.baselinePrice??company.price);
  return company
 }
 if(op==='approvePrice'){
  check(isApprover(company,actor),'无权审批调价');
  approvePrice(world,company,actor,null,world.people?.[actor],check,world.now??null);
  return company
 }
 if(op==='rejectPrice'){rejectPrice(company,actor,check);return company}
 if(op==='price')check(false,'报价须经高管提案与审批，不能直接改价');
 if(op==='postOperations'){
  check(isExecutive(company,actor)||company.owner===actor,'无权记账');
  const sales=money(action.sales),unit=Number.isInteger(action.price)?action.price:company.price;
  const revenue=sales*unit,wages=money(action.wages),costs=money(action.costs);
  company.sales+=sales;company.cash+=revenue-wages-costs;
  postPnl(company,{revenue,wages,costs,tick:world.tick??null});
  entry(company,'本期入账 收入 '+revenue+' 工资 '+wages+' 成本 '+costs);
  return company
 }
 if(op==='closePeriod'){
  check(company.owner===actor||isApprover(company,actor),'无权结账');
  rollPeriod(company,(company.pnl.period??0)+1);
  return company
 }
 check(false,'未知公司操作')
}
export function settleFirmPeriod(firm,posting={},tick=null){
 migrateEnterpriseBooks(firm,{baselinePrice:firm.price??firm.baselinePrice,tick});
 const revenue=money(posting.revenue),wages=money(posting.wages),costs=money(posting.costs);
 if(Number.isSafeInteger(firm.cash))firm.cash+=revenue-wages-costs;
 postPnl(firm,{revenue,wages,costs,tick});
 return enterprisePnl(firm)
}

export function enterprise(s,id,p,a,spot,check){
 const door=a.id,parcel=byDoor.get(door),site=s.development?.[door];
 check(parcel&&site?.phase==='open'&&spot?.room===door+':1'&&Math.hypot(spot.x-420,spot.y-250)<84,'请在已竣工楼内的一楼服务台办理');
 const db=s.enterprises??={},q=db[door],kind=site.kind,license=licences[kind];
 const office=mapCities[parcel.city].id+'/'+license.office;
 if(a.op==='register'){
  check(!q,'该门牌已登记');
  const number=office+'/'+door;
  db[door]={
   owner:id,number,kind,open:false,cash:openingCapital,price:license.price,stock:0,sales:0,
   journal:['登记成功，实缴 '+openingCapital+' 元'],
   executives:[id],approvers:[id],baselinePrice:license.price,securityLevel:0.25,
   priceHistory:[freezeHistory({
    seq:1,from:null,to:license.price,proposedBy:id,approvedBy:id,at:s.now??null,source:'register'
   })],
   pnl:emptyPnl(openingCapital)
  };
  return [-openingCapital,license.desk+'成功 · '+number]
 }
 check(q,'请先办理登记');
 migrateEnterpriseBooks(q,{baselinePrice:license.price,tick:s.tick??null});
 if(a.op==='buy'){
  check(q.open&&q.stock>0&&q.price===a.price,'库存或报价已变化');
  check(kind!==3||p.tuitionDay!==localDay(s.now),'今天已经补习');
  check(kind!==2||(p.health??100)<100,'当前无需康复');
  check(kind>=2||(p.energy??75)<100,'当前体力已满');
  sale(s,q);benefit(p,kind,s.now);return [-q.price,license.benefit]
 }
 const pricing=['price','proposePrice','approvePrice','rejectPrice'].includes(a.op);
 if(pricing)check(isExecutive(q,id)||isApprover(q,id),'仅企业高管或审批人可以办理调价');
 else check(q.owner===id,'仅经营者可以管理此店');
 switch(a.op){
 case 'order':{
  check(!q.delivery&&q.cash>=orderCost&&q.stock<=18,'请检查在途订单、企业余额和仓容');
  const options=s.firms.filter(f=>f.sector===license.input&&f.open&&!f.sealed&&f.stock>=2);
  const km=f=>{
   const {i,j}=address(f.city,f.sector);
   return travelKm(i*840+300,originY(j)+360,parcel)
  };
  const f=options.sort((a,b)=>km(a)-km(b))[0];
  check(f,'上游暂无可供物资');
  const distance=km(f);
  check(Number.isFinite(distance),'暂无可达公路');
  const carrier=s.firms[f.city*12+8];
  check(carrier.open&&!carrier.sealed,'本期承运站暂停营业');
  f.stock-=2;f.cash+=36;q.cash-=orderCost;carrier.cash+=12;
  postPnl(q,{costs:orderCost,tick:s.tick??null});
  q.delivery={source:f.name,carrier:carrier.name,km:+distance.toFixed(1),due:s.now+300000+Math.ceil(distance*60000)};
  entry(q,'订货 36 元，承运 12 元 · '+q.delivery.km+' km');break
 }
 case 'open':case 'close':
  check(q.open!==(a.op==='open'),'营业状态未变');q.open=!q.open;entry(q,q.open?'已开门营业':'已暂停营业');break;
 case 'price':
  check(false,'报价须经高管提案与审批，不能直接改价');break;
 case 'proposePrice':
  proposePrice(q,id,a.price,check,license.price);break;
 case 'approvePrice':
  approvePrice(s,q,id,door,p,check,s.now);break;
 case 'rejectPrice':
  rejectPrice(q,id,check);break;
 case 'payWages':{
  const wages=Number.isInteger(a.amount)?a.amount:Number.isInteger(a.price)?a.price:wageDefault;
  check(wages>0&&q.cash>=wages,'工资资金不足');
  q.cash-=wages;postPnl(q,{wages,tick:s.tick??null});
  entry(q,'发放工资 '+wages+' 元');break
 }
 case 'deposit':
  q.cash+=60;entry(q,'经营者增资 60 元');return [-60,q.journal[0]];
 case 'withdraw':
  check(q.cash>=orderCost+30,'需保留一批进货款');
  q.cash-=30;entry(q,'经营者取回 30 元');return [30,q.journal[0]];
 default:check(false,'未知经营操作')
 }
 return [0,q.journal[0]]
}
