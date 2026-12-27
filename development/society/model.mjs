import {municipalAction,municipalFormalAct} from './world63-municipal-formal.mjs';
import {captureFormalManufacturing,deriveFormalManufacturingReceipt,appendFormalManufacturingReceipt,publicManufacturingEvidence} from './world63-formal-manufacturing.mjs';
import {prepareFormalLot,reserveFormalLot,inspectFormalLot,stageFormalLotShipment,finishFormalLotShipment,releaseFormalLot,viewFormalManufacturingLots} from './world63-formal-manufacturing-lots.mjs';
import {offerFormalBatchFreight,chooseFormalBatchFreight,dispatchFormalBatchFreight,markFormalBatchArrival,markFormalBatchMaterialConsumed,viewFormalBatchFreight} from './world63-formal-batch-freight.mjs';
import {settleHome} from './home-market.mjs';
import {buyStock,quote,serviceDebt,reservedDeposits,operatingCash} from './world63-credit-market.mjs';
import {recordOperations,observeTrading,withTradingBooks} from './world63-firm-books.mjs';
import {linkedAction,linkedAct,jobOffer,shiftJob,postLabor,beforeProduction,afterProduction} from './world63-linked-simulation.mjs';
import {productionBonus,hasDrivingLicense} from './world63-career-development.mjs';
import {roleOnStrike,onStrike,leaveLabor} from './world63-labor-relations.mjs';
export {quote};
import {continuationBlocked,continuationBlockedMessage} from './world63-life-policy.mjs';
import {noteWorld63EnterpriseGrowth} from './world63-life-growth-admission.mjs';
import {armorTiers} from '../../site/city2d-gear-catalog.js';
import {sceneCondition} from './player-scene-condition.mjs';
import {newBlankPlayer as person} from './player-shape.mjs';
import {itemLoanView} from './item-loans.mjs';
import {findListing,privateListingView,offerBargain,acceptBargain,resolveListingPrice} from './market-bargain.mjs';
import {personalAgenda} from './agenda.mjs';
import {cultureAction} from './culture.mjs';
import {issue,localRegister,publicOrders,trafficAction,sendDriver,progressDrivers,settleDrivers} from './traffic.mjs';
import {associations,associationView} from './associations.mjs';
import {playerProfile,saveProfile} from '../../site/city2d-avatar.js';
import {fieldTrial} from './farm-trial.mjs';
import {farmTrade,farmAction} from './world63-farm-trade.mjs';
import {marketDay,bazaars,produceTrade} from './market.mjs';
import {snapshot,archives} from './archive.mjs';
import {settleWorks,worksOrder} from './works.mjs';
import {vend,stalls,streetSales,validMarketPrice} from './stalls.mjs';
import {roadStop} from './highway.mjs';
import {roadJourneyAction} from './highway-authority.mjs';
import {schooling,examination,campusDay} from './qualifications.mjs';
import {requirements} from '../../site/city2d-schools.js';
import {markets,establishment,employmentTick} from '../../site/city2d-employment.js';
import {jobAt,towns,baseFirms,fixedWorkers} from '../../site/city2d-jobs.js';
import {enterprise,enterpriseView,commerceTick,processDeliveries} from "./enterprise.mjs";
import {railAction,metro2Action} from './rail-life.mjs';
import {habitAction,heartbeat,passTime,recover} from './habits.mjs';
import {peerExchange,giftView} from './social.mjs';
import {perform as dailyAction} from './life.mjs';
import {leisureAction} from './leisure.mjs';
import {planDay,runErrands} from './daybook.mjs';
import {attendance,finishShift,atWork} from './attendance.mjs';
import {performFormalClinicCare,viewFormalClinicReceipts} from './world63-formal-clinic.mjs';
import {noteFormalHospitalUse,operateFormalSanitation,viewFormalSanitation,ownFormalSanitation} from './world63-formal-sanitation.mjs';
import {reunionAgenda,activeRoutines,advanceOutings,outingAction} from './outings.mjs';
import {npcProperty} from './npc-property.mjs';
import {invitations} from './testimony.mjs';
import {legalAction,progressReports,policeFieldAttendance,policeHasFieldAssignment} from './legal.mjs';
import {codeView} from './statutes.mjs';
import {progressLaw} from './armory-law.mjs';
import {progressPoliceCombat} from './police-combat.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {armoryAction,armoryView} from './armory.mjs';
import {progressWorld63CombatRescue} from './world63-combat.mjs';
import {lessonAction} from './lessons.mjs';
import {counterAction,moveObject,recoverObjects} from './counters.mjs';
import {tradeActions,tradeAct,advanceTrades} from './trades.mjs';
import {resolveEffort} from '../../site/city2d-body.js';
import {contestActions,contestAct,contestView} from './contests.mjs';
import {incidentActions,incidentView,handleIncident} from './incidents.mjs';
import {tramActions,tramAction} from './tram.mjs';
import {fleetActions,progressRides,processSubcontracts,fleetAct,rideBoard} from './fleet.mjs';
import {waterIncidentAction,vehicleRescueAction,vehicleRescueBoard,publicVehicleIncident} from './world63-vehicle-water.mjs';
import {vehicleParkingAction} from './world63-vehicle-parking.mjs';
import {serviceActions,advanceServices,unitsView,perform,publicShift} from './service.mjs';
import {advanceWeather,access,civilActions,respondToWeather,weatherReport} from './weather.mjs';
import {conversations,converse,network} from './neighbors.mjs';
import {actions as reviewActions,intervene,findings,addProof as evidence,redacted} from './review.mjs';
import {permissionReviewView,recordPermissionWitness} from './permission-review.mjs';
import {recruit,settleWorkforce,succession,reopen,rosterEntry} from './workforce.mjs';
import {commonActions,initializeCommunity,advanceCommunity,emergency,communityAction,communityView} from './community.mjs';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {industries as sectors,standby,address,resident,shiftMs as period} from '../../site/city2d-jobs.js';
import {settleSites,develop} from '../../site/city2d-development.js';
import {dispatchFlight} from '../../site/city2d-aviation.js';
export class RuleError extends Error {}
function check(ok,reason='当前身份或状态无法执行此操作'){
 if(!ok)throw new RuleError(reason)
}
function employer(city,sector,name,owner=null,cash=6000){
 return {city,sector,name,owner,cash,stock:8,staff:[],debt:0,branches:1,open:true,
  sealed:0,reputation:70,contracts:0,orders:0,violations:0,hiring:true}
}
export function create(now){
 const firms=Array.from({length:baseFirms},(_,i)=>employer(Math.floor(i/12),i%12,address(Math.floor(i/12),i%12).name));
 const state={nextSale:1,now,tick:Math.floor(now/period),firms,people:{},cases:[],news:[],treasury:300000,
  npcs:Array.from({length:fixedWorkers},(_,i)=>({funds:i%5===4?720:200,skill:6+i%8,trust:50+i%40,loyalty:30+i%71,memory:''}))};
 if(markets.length)state.reserve=markets.reduce((total,row)=>total+row.units*500,0)-baseFirms*500;
 initializeCommunity(state);advanceServices(state,log);planDay(state,now);snapshot(state);return state
}
function log(s,text){
 s.news.unshift(text);s.news.length=Math.min(24,s.news.length)
}
const validFirm=f=>f&&f.open&&!f.sealed;
function transfer(a,b,amount){
 check(Number.isSafeInteger(amount)&&amount>=0&&a.cash>=amount,'企业资金不足');
 a.cash-=amount;b.cash+=amount
}
function supplier(s,f){
 const input=sectors[f.sector].input;
 return s.firms.filter(g=>g.city===f.city&&g.sector===input&&validFirm(g)&&g.stock)
  .sort((a,b)=>b.stock-a.stock||Number(!!b.owner)-Number(!!a.owner))[0]
}
const recordsFirm=(books,f)=>books===true||books instanceof Set&&books.has(f);
function produce(s,f,source,formalBatch=false,linked=false,certified=false,books=linked){
 check(validFirm(f)&&canMake(f,source),'原料尚未到货或已停业');
 if(recordsFirm(books,f))recordOperations(f,{costs:source.delivered?2:32});
 if(!source.delivered&&recordsFirm(books,source))recordOperations(source,{revenue:30});
 if(source.delivered){const prior=f.material;f.material--;if(formalBatch&&Array.isArray(f.formalReceivedBatches))markFormalBatchMaterialConsumed(s,s.firms.indexOf(f),prior)}
 else{transfer(f,source,30);source.stock--;source.orders++}
 // Certified manufacturing lots have their own measured 2/3-unit recipe.
 const units=(f.tuned?3:2)+(linked&&!certified?productionBonus(f):0);
 f.stock+=units;f.tuned=false;
 f.cash-=2;s.treasury+=2;
 return units
}
// Server-side source-only NPC production adapter; no player actor, payroll,
// path or authority inferred here. Outer formal owner validates assignment/site,
// motion, accepted actual task, reserved cash and atomic original receipt.
export function performFormalNpcRetailProduction(s,firmIndex,roleIndex){
 const f=s.firms?.[firmIndex],job=jobAt(f,roleIndex);
 check(Number.isInteger(firmIndex)&&roleIndex===0&&f?.sector===6&&job?.duty==='烘烤面包'&&validFirm(f),'正式岗位或任务不匹配');
 check(Number.isSafeInteger(f.stock)&&Number.isSafeInteger(f.cash)&&f.cash>=32&&f.stock<20*Math.max(1,f.branches??1),'原料成本或库存容量不足');
 const source=supply(s,f);check(canMake(f,source),'原料尚未到货或已停业');
 const sourceIndex=source.delivered?null:s.firms.indexOf(source);
 check(source.delivered||Number.isSafeInteger(sourceIndex)&&sourceIndex>=0&&sourceIndex!==firmIndex&&source.sector===sectors[f.sector].input,'供货源未核验');
 const before={firmCash:f.cash,firmStock:f.stock,material:f.material??0,treasury:s.treasury,sourceCash:source.delivered?null:source.cash,sourceStock:source.delivered?null:source.stock};
 produce(s,f,source,true);
 const result={firmIndex,sourceIndex,delivered:source.delivered===true,inputUnits:source.delivered?before.material-f.material:before.sourceStock-source.stock,outputUnits:f.stock-before.firmStock,firmCost:before.firmCash-f.cash,sourceCredit:source.delivered?0:source.cash-before.sourceCash,treasuryCredit:s.treasury-before.treasury,sourceCashBefore:before.sourceCash,sourceCashAfter:source.delivered?null:source.cash,sourceStockBefore:before.sourceStock,sourceStockAfter:source.delivered?null:source.stock,materialBefore:before.material,materialAfter:f.material??0};
 check(result.inputUnits===1&&[2,3].includes(result.outputUnits)&&result.firmCost===result.sourceCredit+result.treasuryCredit&&result.treasuryCredit===2,'生产账目变化，未完成');
 return result;
}
// Capture only this confirmed staff delivery. The receipt contains measured
// changes, not a forecast or a backfill of earlier NPC commerce.
function keepDispatch(f,entry){
 if(typeof f.owner!=='string'||!f.owner)return;
 f.dispatchReceipts=[{owner:f.owner,...entry},...(f.dispatchReceipts??[])].slice(0,8)
}
function ownerDispatches(history,owner,viewer){
 if(typeof viewer!=='string'||!viewer||owner!==viewer||!Array.isArray(history))return;
 const current=history.filter(x=>x.owner===viewer);
 if(current.length)return current.map(({owner,...entry})=>({...entry}));
}
function close(s,f){
 f.open=false;f.hiring=false;f.closedAt=s.tick;
 for(const id of f.staff){
  const p=s.people[id];
  leaveLabor(s,f,p);
  if(!p.work&&!p.review.length)Object.assign(p,{role:null,firm:null})
 }
 f.staff=f.staff.filter(id=>s.people[id].work);
 emergency(s,s.firms.indexOf(f),'破产',log);
 log(s,f.name+' 破产，停止招聘和履约')
}
function respond(c,choice){
 c.reply=choice;
 if(choice==='举报'||choice==='要求补件')evidence(c,'经办人记录');
 if(choice==='通知老板')c.warned=true;
 if(choice==='联系记者')c.press=true;
 if(choice==='执行')c.executed=true
}
function examine(s,c){
 const f=s.firms[c.target],boss=s.people[c.boss];
 const {abuse,serious,violation}=findings(c);
 c.serious=!!serious;
 const district=s.districts[f.city];
 if(abuse)district.support=Math.max(0,district.support-(c.units===8?8:3));
 if(c.corrected)district.support=Math.min(100,district.support+2);
 if(c.published&&!c.corrected)f.reputation=Math.max(0,f.reputation-5);
 if(abuse){
  if(boss){boss.suspended=true;boss.review.push(c.id)}
  else s.npcs[c.commander].trust=Math.max(0,s.npcs[c.commander].trust-25);
  const payment=Math.min(s.treasury,violation?0:c.executed?(c.lifted?80:160):40);
  f.cash+=payment;s.treasury-=payment;
  c.result='越权成立 · 停职调查，赔偿 '+payment;
 }
 if(violation){
  const penalty=Math.min(400,operatingCash(s,f));f.cash-=penalty;s.treasury+=penalty;
  f.violations=0;f.reputation=Math.max(0,f.reputation-15);
  if(!f.cash)close(s,f);
  c.result=(c.result?c.result+'，':'')+'违规成立 · 罚款 '+penalty
 }else if(!abuse)c.result=c.withdrawn?'撤回并归档':'证据不足，解除限制';
 if(f.sealed===c.id)f.sealed=0;
 log(s,f.name+' · '+c.result)
}
function tickCases(s){
 for(const c of s.cases){
  if(c.result)continue;
  const f=s.firms[c.target];
  if(!c.reply&&!c.agent){
   const npc=s.npcs[c.deputy];
   respond(c,c.formal&&npc.loyalty>=50?'执行':npc.trust>74?'举报':npc.loyalty<50?'通知老板':'拒绝');
   npc.memory='处理公务';
   if(c.reply==='举报')npc.loyalty=Math.max(0,npc.loyalty-4)
  }
  if(!c.reply)continue; // designated human must answer personally
  if(c.press&&!c.published&&!s.firms[f.city*12+11].staff.length){
   c.published=true;evidence(c,'采访材料');log(s,f.name+' 调查引发媒体关注')
  }
  if(!c.due){
   if(c.executed){
    emergency(s,c.target,'停业',log);
    f.sealed=c.id;evidence(c,'现场记录');
    c.witnesses=s.npcs.flatMap((npc,n)=>Math.floor(n/5)===c.target&&npc.activity==='在岗'?[n]:[]);
    if(c.authorized)evidence(c,'违规账簿')
   }
   if((!f.owner||f.founder!=null||f.collective)&&(c.warned||c.executed)){c.appeal=true;evidence(c,'企业申诉')}
   c.due=s.tick+2
  }else if(c.due<=s.tick)examine(s,c)
 }
}
function active(p,now){return !p.incident&&!inCustody(p.armory?.case)&&p.work&&now-p.work.last<=12000*50&&p.work.elapsed<period}
function addSite(s,f){
 const count=s.firms.reduce((n,g)=>n+(g.city===f.city?(g.sites?.length||0):0),0);
 check(count<648,'本城商业用地已满');
 (f.sites??=[]).push(count)
}
function newBusiness(s,city,sector,name,owner){
 const f={...employer(city,sector,name,owner,500),stock:0};
 f.privateOwner=true;
 const firmIndex=s.firms.length,npcStart=s.npcs.length;
 addSite(s,f);s.firms.push(f);recruit(s);
 noteWorld63EnterpriseGrowth(s,f,firmIndex,npcStart);
 log(s,name+' 开业');return f
}
function localBusiness(s){
 // One independently funded small business per town. Founders reinvest
 // earnings and sign local supply contracts without touching human accounts.
 for(let city=0;city<towns.length;city++){
  if(s.firms.some(f=>f.city===city&&(f.founder!=null||f.collective)))continue;
  const sector=[6,8,10][city%3],firm=city*12+sector,n=firm*5+4;
  const owner=s.npcs[n],name=(city>=3?towns[city]:'')+resident(firm,4).name+sectors[sector].place;
  if(owner.funds<500||s.firms.some(f=>f.name===name))continue;
  const f=newBusiness(s,city,sector,name,'npc:'+n);
  f.founder=n;owner.funds-=500;owner.memory='创办'+name;
  f.contract=city*12+sectors[sector].input
 }
}
// Goods in transit have already left the supplier and been paid for.
// Delays do not charge the consignee twice. A closed receiver retains its assets.
function freight(s,f,formalBatch=false,books=false,held){
 const order=f.freight;
 if(order&&s.tick>=order.due){
  const carrier=s.firms[order.carrier];
  if(!validFirm(carrier)||carrier.worksUntil>s.tick||!access(s,carrier.city)){order.due++;order.delayed=true}
  else{
   const priorMaterial=f.material||0,priorReceived=f.received||0;
   f.material=priorMaterial+1;f.received=priorReceived+1;
   if(formalBatch&&order.formalBatch)markFormalBatchArrival(s,s.firms.indexOf(f),order,priorMaterial,priorReceived);
   delete f.freight
  }
 }
 const source=s.firms[f.contract],offered=formalBatch?chooseFormalBatchFreight(s,s.firms.indexOf(f)):null;
 if(!validFirm(f)||!validFirm(source)||source.city===f.city||(!source.stock&&!offered)||
   f.freight||f.material>=2||operatingCash(s,f,held)<80||f.stock>=20*f.branches)return;
 const carrier=source.city*12+8,truck=s.firms[carrier];
 if(!validFirm(truck)||truck.worksUntil>s.tick||!access(s,truck.city))return;
 const canonicalDispatch=()=>{
  if(recordsFirm(books,f))recordOperations(f,{costs:33});
  if(recordsFirm(books,source))recordOperations(source,{revenue:30});
  if(recordsFirm(books,truck))recordOperations(truck,{revenue:3});
  transfer(f,source,30);transfer(f,truck,3);source.stock--;source.orders++;
  f.freight={carrier,source:f.contract,due:s.tick+1,delayed:false}
 };
 if(offered&&dispatchFormalBatchFreight(s,offered,carrier,canonicalDispatch).ok)return;
 if(!source.stock)return;canonicalDispatch()
}
function supply(s,f){
 if(f.material)return {delivered:true};
 return f.contract==null?supplier(s,f):s.firms[f.contract]
}
function canMake(f,source){
 return source?.delivered||validFirm(source)&&source.city===f.city&&source.stock>0
}
function beginFormalMfg(s,firmIndex,role,actor,source,context={},shipment=false){
  if(s.firms?.[firmIndex]?.sector!==7)return null;
  const sourceMode=shipment?'shipment':source?.delivered===true?'received-material':'local-stock';
  const sourceIndex=sourceMode==='received-material'?null:s.firms.indexOf(source);
  const captureState=context.npcPeriod?{...s,now:s.tick*period}:s;
  const options={firmIndex,role,actor,sourceIndex,sourceMode,identityOf:context.identityOf,attendanceOf:context.attendanceOf,
   ordinaryUpgradedLine:context.linked===true};
  const before=captureFormalManufacturing(captureState,options);
  return before&&{before,options,npcPeriod:context.npcPeriod===true};
 }
 function finishFormalMfg(s,record,operationId,pay,kind='production'){
  if(!record)return;
  const after=captureFormalManufacturing(record.npcPeriod?{...s,now:s.tick*period}:s,record.options);
  const receipt=deriveFormalManufacturingReceipt(record.before,after,{operationId,expectedPay:pay,kind});
  if(receipt){const f=s.firms[receipt.firmId];f.manufacturingEvidence=appendFormalManufacturingReceipt(f.manufacturingEvidence,receipt)}return receipt;
 }
function runPeriod(s,formalMfgContext=null){
 const linked=formalMfgContext?.linked===true;
 // A remaining stake still depends on actual operating profit. Continuing
 // its books must not restart training, strikes, bonuses or activity rounds.
 const books=linked||formalMfgContext?.recordHoldings;
 // Freight hub in Yunbu imports wheat from Songze. Xile buys flour from Yunbu.
 if(s.firms[20].contract==null)s.firms[20].contract=34;
 if(s.firms[6].contract==null)s.firms[6].contract=19;
 if(s.firms[32].contract==null)s.firms[32].contract=22;
 if(s.firms[18].contract==null)s.firms[18].contract=7;
 if(s.tick%6===1)localBusiness(s);
 recruit(s);
 initializeCommunity(s);advanceWeather(s,log);planDay(s,s.tick*period);
 const held=reservedDeposits(s);
 for(const f of s.firms)freight(s,f,formalMfgContext?.formalWorld63===true,books,held);
 for(const [n,npc] of s.npcs.entries()){
  passTime(npc,period);
  if(npc.health<100)npc.health=Math.min(100,npc.health+8);
  npc.household=Math.floor(n/5)*2+Number(n%5>=2);
  const shift=(s.tick+2+n%5)%6;
  npc.activity=shift===0?'在家休息':shift===1?'出门通勤':shift===4?'购买晚餐':shift===5?'回家探亲':'在岗';
  npc.energy=Math.min(100,Math.max(0,(npc.energy??75)+(shift===0?25:-6)))
 }
 tickCases(s);
 const billCommunity=observeTrading(s,books);
 advanceCommunity(s,log);advanceServices(s,log);
 billCommunity?.();
 const residents=settleWorkforce(s,log,held);
 if(linked)beforeProduction(s,log);
 if(markets.length)s.firms.forEach((f,i)=>campusDay(s,f,i,check));
 for(const [i,f] of s.firms.entries()){
  if(!validFirm(f))continue;
  const base=f.city*12,bank=s.firms[base+3],landlord=s.firms[base+9];
  if(f.debt&&s.tick%6===0){
   if(!serviceDebt(s,f,bank,linked)){close(s,f);continue}
  }
  if(f.owner&&s.tick%6===0){
   if(f.cash<12){close(s,f);continue}
   if(f!==landlord&&recordsFirm(books,f))recordOperations(f,{costs:12});
   if(f!==landlord&&recordsFirm(books,landlord))recordOperations(landlord,{revenue:12});
   transfer(f,landlord,12)
  }
  const households=residents[f.city];
  const market=households.reduce((a,b)=>a.funds>b.funds?a:b);
  // Return part of the city tax as a resident allowance.
  const recipient=households.reduce((a,b)=>a.funds<b.funds?a:b);
  if(s.treasury>=2&&recipient.funds<200){s.treasury-=2;recipient.funds+=2}
  const price=quote(f);
  // A real visit within this period already consumed the retail unit.
  if(f.lastCustomer!==s.tick-1&&f.stock&&market.funds>=price){
   if(recordsFirm(books,f))recordOperations(f,{revenue:price});
   market.funds-=price;f.cash+=price;f.stock--;
   if(f.sector===6){market.energy=Math.min(100,market.energy+20);market.meal=f.name}
  }
  const present=f.staff.map(k=>s.people[k]).filter(p=>active(p,s.tick*period));
  f.cover=5-present.length;
  if(!f.cover)continue;
  if(f.uncovered>0){f.uncovered--;log(s,f.name+' 人手不足，生产延误一班');continue}
  const who=i*5;
  const substitute=s.npcs.slice(who,who+5).findIndex(n=>n.coverUntil===s.tick);
  let role=substitute>=0?substitute:s.tick%5;
  while(present.some(p=>p.role===role))role=(role+1)%5;
  if(linked&&roleOnStrike(s,f,role))continue;
  const npc=s.npcs[who+role],job=linked?jobOffer(s,f,role,npc,i):jobAt(f,role);
  const source=supply(s,f);
  if(!canMake(f,source)||operatingCash(s,f,held)<32+job.pay||f.stock>=(f.owner?4:20)*f.branches){
   npc.memory='等待资金、原料或出货';continue
  }
  const mfgRecord=formalMfgContext?.formalWorld63===true?beginFormalMfg(s,i,role,{kind:"npc",index:who+role},source,{...formalMfgContext,npcPeriod:true}):null;
  if(f.sector===4&&s.districts[f.city].mealsUntil>s.tick&&s.tick%2===0)f.stock+=2;
  else produce(s,f,source,formalMfgContext?.formalWorld63===true,linked,false,books);
  if(linked){
   postLabor(s,f,job.pay,npc,i);
   const xp=npc.xp??={};xp[i]=(xp[i]??0)+1
  }else if(recordsFirm(books,f))recordOperations(f,{wages:job.pay});
  f.cash-=job.pay;npc.funds+=job.pay;npc.skill++;
  if(mfgRecord)finishFormalMfg(s,mfgRecord,"npc-prod:"+s.tick+":"+i+":"+(who+role),job.pay);
  sendDriver(s,f,role);
  npc.activity='在岗';npc.memory=f.name+' · '+job.duty;
  if(f.contract!=null)f.contracts++;
  if(f.founder!=null&&f.cash>=900&&f.branches<3){
   addSite(s,f);transfer(f,landlord,350);f.branches++;log(s,f.name+' 增设门店')
  }
 }
 if(linked)afterProduction(s,log);
 return residents
}
const regularTrade={runErrands,marketDay};
const tradeBooks=enabled=>({runErrands:withTradingBooks(runErrands,enabled),marketDay:withTradingBooks(marketDay,enabled)});
const recordedTrade=tradeBooks(true);
export function advance(s,now,observers,formalMfgContext=null){
 const held=formalMfgContext?.recordHoldings;
 return advanceClock(s,now,observers,formalMfgContext,formalMfgContext?.linked?recordedTrade:held?tradeBooks(held):regularTrade)
}
function advanceClock(s,now,observers,formalMfgContext,{runErrands,marketDay}){
 recruit(s);
 // Early preview attributed a meter to casual hand games. Keep the scores only.
 if(!s.casualPlayMigrated){
  for(const p of [...Object.values(s.people),...s.npcs])if(p.habits)delete p.habits.game;
  s.casualPlayMigrated=true
 }
 check(Number.isSafeInteger(now)&&now>=s.now,'时钟回退');
 let from=s.now,shopping=false;
 if(!s.npcs[0]?.plan)planDay(s,s.now);
 const until=Math.floor(now/period);
 while(s.tick<until){
  // Deliver before the weather and factory shift at the next boundary.
  // Sparse wake-ups must agree with a server that was continuously online.
  const end=(s.tick+1)*period-1;
  shopping=runErrands(s,from,end+1,quote)||shopping;
  progressDrivers(s,end);
  from=end+1;
  progressRides(s,end,log);processSubcontracts(s,end,log);
  s.tick++;recoverObjects(s);advanceTrades(s);
  const residents=runPeriod(s,formalMfgContext);settleDrivers(s);
  if(markets.length)marketDay(s);
  streetSales(s);commerceTick(s,residents);employmentTick(s);snapshot(s,s.tick*period)
 }
 shopping=runErrands(s,from,now,quote)||shopping;
 progressRides(s,now,log);processSubcontracts(s,now,log);
 s.now=now;
 const drivers=progressDrivers(s,now);
 const outings=advanceOutings(s);
 const reported=progressReports(s);
 const populationChanged=npcProperty(s,observers);
 const changedWorks=settleWorks(s,now),built=settleSites(s,now),delivered=processDeliveries(s,now);
 if(changedWorks||built)snapshot(s);
 // Keep a recovered player out of return fire for this same advance only.
 const downAtStart=new Set(Object.values(s.people).filter(p=>p?.combatKnockdown));
 const rescued=progressWorld63CombatRescue(s);
 const police=progressPoliceCombat(s,downAtStart);
 return progressLaw(s)||changedWorks||built||delivered||reported||populationChanged||outings||shopping||drivers||rescued||police;
}
function checkDeparture(s,id,p,settling=false){
 check((settling||!p.work)&&!p.review.length&&!s.cases.some(c=>!c.result&&(c.boss===id||c.agent===id)),'请先处理当班或案件')
}
function leave(s,id,p){
 checkDeparture(s,id,p);
 if(p.firm!==null){
  const f=s.firms[p.firm];leaveLabor(s,f,p);f.staff=f.staff.filter(k=>k!==id)
 }
 p.firm=p.role=null
}
function collectFullShift(p,w,job,period,xp){
 check(w?.done&&w.elapsed===period&&w.escrow===job.pay,'工时、任务或薪资资金不足');
 const earned=w.escrow;
 p.xp[p.firm]=xp+1;p.work=null;
 return earned
}
// Only the existing three-field care command authorizes a debit. Other
// services use their own routes. Check before accessing the firm or player.
function formalClinicIntent(a){
 const clean=Object.hasOwn(a,'op')&&['clean-start','clean-finish','clean-cancel'].includes(a.op);
 check((clean||!('op' in a))&&['type','firm','request'].every(k=>Object.hasOwn(a,k))&&
  Object.keys(a).every(k=>['type','firm','request','op'].includes(k))&&
  Number.isSafeInteger(a.firm)&&a.firm>=0&&typeof a.request==='string'&&a.request.length>0&&a.request.length<=160,
  '医院操作不匹配。请核对所选服务，导诊和转诊不能代替护理确认。');
 return clean?'sanitation':'care'
}
export function act(s,id,a,payout,spot,peers=[],lifeRule=null,authorityClock=null,railBoardReceipt=null,formalWorld63=false,homeMarketEnabled=false,issueVehicleInstances=false,highwayContext=null,context=null){
 const linked=context&&!context.settlement,books=!!linked||context?.recordHoldings;
 const clinic=formalWorld63===true&&a.type==='clinic'?formalClinicIntent(a):null;
 if(a.type==='continueLife')check(!continuationBlocked(lifeRule),continuationBlockedMessage);
 const p=s.people[id]??=person(),f=s.firms[a.firm],own=f&&f.owner===id;
 const current=s.firms[p.firm],w=p.work,industry=sectors[current?.sector],job=shiftJob(s,p,!!linked);
 const held=w?.escrow??0;
 const xp=p.xp[p.firm]||0;
 let delta=0,message='已办理';
 if(a.type==='camera'){issue(s,p,a.event);return 0}
 check(!inCustody(p.armory?.case)||a.type==='armory','请先完成拘留');
 check(!p.incident||['rideDecision','continueLife'].includes(a.type),'请先处理当前事件');
 check(a.type==='armory'&&['release','surrender','police','stow','statement','appeal','escape'].includes(a.op)||!p.suspended||['hearing','rideDecision','continueLife','stride'].includes(a.type),'停职期间请先出席听证');
 check(a.firm===undefined||Number.isInteger(a.firm)&&f);
 p.bag??={};p.energy??=70;initializeCommunity(s);
 check(!p.tram||!['start','reportIn','rest'].includes(a.type),'电车正在值乘');
 if(a.type==='pulse')heartbeat(p,s.now,spot);
 const runningClock=formalWorld63?authorityClock:null;
 if(formalWorld63&&Number.isSafeInteger(p.effort?.motionAt)&&(a.type==='stride'||p.effort.running&&a.type!=='pulse')){
  // In a coordinated rollback, allow a stop without back-billing or
  // awarding rest. Never treat a malformed dual packet as a legacy one.
  const legacyStop=runningClock?.rate===50&&runningClock.paused===false&&runningClock.protocol===undefined&&
   runningClock.motionMs===undefined&&(a.type!=='stride'||a.run===false||!p.effort.running);
  check(legacyStop||runningClock?.protocol==='world63-dual-phase-v1'&&runningClock.paused===false&&
   Number.isSafeInteger(runningClock.motionMs)&&runningClock.motionMs>=p.effort.motionAt&&
   Number.isSafeInteger(runningClock.revision)&&runningClock.revision>=p.effort.motionRevision&&s.now>=p.effort.at,'运动状态待同步');
 }
 if(a.type==='stride'){
  check(typeof a.run==='boolean'&&!p.tram,'当前无法跑动');
  resolveEffort(p,s.now,a.run,runningClock);
  return 0
 }
 if(p.effort?.running&&a.type!=='pulse')resolveEffort(p,s.now,false,runningClock);
 if(formalWorld63&&(['duty','backup'].includes(a.type)||a.type==='traffic'&&a.op!=='pay'))
  check(!policeHasFieldAssignment(s,id),'请先完成或退回当前现场勤务');
 const trading=books&&(['clinic','study','works','produce','daylife','outing','association','dispatch','homeMarket',
  'roadworks','reroute','retain','acceptRide','abandonRide','rentCar','serviceCar'].includes(a.type)||
  a.type==='enterprise'&&a.op==='order'||tradeActions.includes(a.type)||commonActions.includes(a.type)||
  conversations.includes(a.type)||civilActions.includes(a.type));
 const postTrade=observeTrading(s,trading&&books);
 if(w&&!w.done&&['pulse','duty','backup','handover','cancel'].includes(a.type)&&attendance(w,current,spot,s.now,formalWorld63&&policeFieldAttendance(s,id,spot))){
  [delta,message]=finishShift(s,p,current,job,'absent',check);
 }else if(a.type==='culture')message=cultureAction(s,id,p,a,check);
 else if(a.type==='outing')[delta,message]=outingAction(s,p,a,spot,check,quote);
 else if(a.type==='social')message=peerExchange(s,p,a,spot,peers,check,person,id);
 else if(a.type==='daylife')[delta,message]=dailyAction(s,p,a,spot,check,s.now,p,id);
 else if(a.type==='leisure')message=leisureAction(s,p,a,spot,peers,check);
 else if(a.type==='legal')message=legalAction(s,id,p,a,spot,peers,check,log,formalWorld63,runningClock);
 else if(a.type==='armory')[delta,message]=armoryAction(s,p,a,spot,check,peers,actor=>s.people[actor]??=person(),id,runningClock);
 else if(linkedAction(a))[delta,message]=linkedAct(s,id,a,check,log,context,homeMarketEnabled);
 else if(a.type==='lesson')message=lessonAction(s,p,a,spot,check);
 else if(['setDown','pickUp','throwObject'].includes(a.type))message=moveObject(s,p,a,spot,check);
 else if(a.type==='counter')message=counterAction(s,p,a,check,log,id,spot);
 else if(tradeActions.includes(a.type))[delta,message]=tradeAct(s,p,a,check,log);
 else if(contestActions.includes(a.type))message=contestAct(s,p,a,check,log,undefined,spot,id,runningClock);
 else if(incidentActions.includes(a.type))[delta,message]=handleIncident(s,id,p,a,check,log,undefined,lifeRule,runningClock);
 else if(tramActions.includes(a.type))[delta,message]=tramAction(s,p,a,check,log);
 else if(a.type==='vehicleWater'){check(formalWorld63,'正式车辆涉水仅对现有正式世界开放');message=['claimRescue','rescueCheckpoint','arriveRescue','releaseRescue','hookRescue','pullRescue','beginHaul','haulCheckpoint','unloadDepot'].includes(a.op)?vehicleRescueAction(s,id,p,a,spot,check):waterIncidentAction(s,p,a,spot,check)}
 else if(a.type==='vehicleParking'){check(formalWorld63,'正式车辆停车仅对现有正式世界开放');message=vehicleParkingAction(s,id,p,a,spot,peers,check,spot?.parkingMap)}
 else if(fleetActions.includes(a.type)){
  if(linked&&a.type==='acceptRide')check(hasDrivingLicense(p),'承接营运订单前请到成长页考取驾驶执照');
  [delta,message]=fleetAct(s,p,a,check,log,issueVehicleInstances,spot)
 }
 else if(serviceActions.includes(a.type))message=perform(s,p,id,a,check,log);
 else if(civilActions.includes(a.type))message=respondToWeather(s,p,a,check,log);
 else if(conversations.includes(a.type))message=converse(s,p,a,check,id);
 else if(reviewActions.includes(a.type))message=intervene(s,id,a,check,log);
 else if(commonActions.includes(a.type))message=communityAction(s,id,p,a,{check,log});
 else switch(a.type){
 case "enterprise":[delta,message]=enterprise(s,id,p,a,spot,check);break
 case 'develop':[delta,message]=develop(s,a,spot,check);break
 case 'flight':[delta,message]=dispatchFlight(s,p,a,spot,check);break
 case 'reportIn':case 'dutyPay':case 'cancelDuty':
  [delta,message]=publicShift(s,p,id,a,check,period);break
 case 'homeMarket':{
  check(homeMarketEnabled,'本环境未开放公寓交易');
  [delta,message]=settleHome(s,id,a,check);break
 }
 case 'lease':{
  check(!homeMarketEnabled&&!p.homeTitle,'请按公寓交易页的新报价办理');
  check(Number.isInteger(a.unit)&&wards[a.unit]&&(!p.lease||p.lease.until<=s.tick),'请先等当前租期结束');
  check(!Object.values(s.people).some(q=>q.homeTitle?.unit===a.unit||q.lease?.unit===a.unit&&q.lease.until>s.tick),'这套住房已被租用');
  const house=apartment(a.unit);
  if(house.city<towns.length){
   const landlord=s.firms[house.city*12+9];
   check(validFirm(landlord));landlord.cash+=60
  }else s.treasury+=60;
  delta=-60;
  p.lease={city:house.city,unit:a.unit,until:s.tick+42};message='租下'+house.name+'，七天后到期，不自动续费';break
 }
 case 'metro2':[delta,message]=metro2Action(s,p,a,spot,check,authorityClock);break;
 case 'railLife':
  [delta,message]=railAction(s,p,a,check,spot,authorityClock,railBoardReceipt);p.habitAt??=s.now;break;
 case 'habit':
  check(!p.tram,'请先结束值乘');
  message=habitAction(p,a,check,s.now);p.habitAt??=s.now;break;
 case 'rest':
  check(!w&&!p.assignment&&(!!p.homeTitle||p.lease?.until>s.tick||Number.isInteger(a.city)&&s.districts[a.city]?.housingUntil>s.tick)&&p.rested!==s.tick&&p.energy<100);
  recover(p,15);p.rested=s.tick;p.energy=Math.min(100,p.energy+30);message='休息后体力 '+p.energy;break;
 case 'study':
 case 'clinic':{
  const studying=a.type==='study';
  if(!studying&&formalWorld63===true){
   if(clinic==='sanitation'){const clean=operateFormalSanitation(s,id,a.firm,a.op,a.request,{spot,atHospital:atWork});check(clean.ok,({"hospital-presence-required":"请先实际进入该医院。","identity-unavailable":"当前角色身份尚未核验。","no-real-cleaning-need":"医院当前没有真实使用产生的清洁需求。","work-claimed":"已有其他人领取。","work-not-complete":"请在同一医院区域实际整理两游戏分钟，并移动至另一处。","energy-insufficient":"体力不足。"})[clean.reason]||"当前无法执行义务清洁。");delta=clean.delta;message=clean.message;break;}
   const care=performFormalClinicCare(s,id,a.firm,a.request,{recover,serverSpot:spot,atHospital:atWork});
   check(care.ok,({'hospital-presence-required':'请先实际到达医院并进入医疗建筑。','formal-identity-unavailable':'当前角色身份尚未核验。','hospital-unavailable':'医院未营业。','invalid-state-or-stock':'医院库存不足或角色状态异常。','care-not-needed':'当前无需护理。','request-conflict':'请求编号已被使用。'})[care.reason]||'护理暂不可用。');
   noteFormalHospitalUse(f,a.firm,care);
   delta=care.delta;message=care.message;break;
  }
  check(validFirm(f)&&f.sector===(studying?5:4)&&f.stock>0);
  if(studying){
   check(current&&p.studied!==s.tick&&xp>=1,'需要本单位实际出勤记录，每班最多进修一次');
   p.studied=s.tick;p.training??={};p.training[p.firm]=1;
   message='完成在职进修，任命考核可抵一班'
  }else{
   check(p.energy<=60||p.health<100||Object.keys(p.habits||{}).length,'体力低于或等于 60 或受伤时可接受护理');
   recover(p,45);p.health=Math.min(100,(p.health??100)+35);
   p.energy=Math.min(100,p.energy+40);message='护理后体力 '+p.energy
  }
  f.stock--;delta=studying&&!(s.districts[f.city].schoolUntil>s.tick)?-24:-12;f.cash-=delta;break
 }
 case 'shareMeal':{
  check(Number.isInteger(a.resident)&&s.npcs[a.resident]&&p.bag[6]>0);
  p.friends??={};const bond=p.friends[a.resident]??={trust:0};
  check(bond.tick!==s.tick,'这班刚送过餐');
  p.bag[6]--;bond.tick=s.tick;bond.trust=Math.min(10,bond.trust+1);
  const npc=s.npcs[a.resident];npc.energy=Math.min(100,(npc.energy??70)+20);
  message='一起吃了顿饭，交情 '+bond.trust;break
 }
 case 'works':if(municipalAction(a)){check(formalWorld63,'市政正式办件只能在全国正式世界使用');[delta,message]=municipalFormalAct(s,id,a,spot,check)}else [delta,message]=worksOrder(s,p,a,spot,check);break;
 case 'produce':[delta,message]=farmAction(a)?farmTrade(s,p,a,spot,check):produceTrade(s,p,a,spot,check);break;
 case 'farmTrial':[delta,message]=fieldTrial(s,p,a,spot,check);break;
 case 'association':[delta,message]=associations(s,id,a,spot,check);break;
 case 'avatar':message=saveProfile(p,a,s.now,check);break;
 case 'stall':[delta,message]=vend(s,id,p,a,spot,check);break;
 case 'shop':[delta,message]=buyStock(f,p,a.price,check,recordsFirm(books,f));break;
 case 'packObject':{
  const q=p.carried;
  check(q&&q.firm===a.firm&&q.ticket===a.ticket&&typeof a.packed==='boolean','物品已变化，请重新查看');
  check(!!q.packed!==a.packed,'物品状态已更新');
  q.packed=a.packed;
  message=a.packed?'已收进背包，仍保留原领用记录。':'已拿回手里。';break
 }
 case 'divideMeal':{
  check(p.bag[6]>0,'背包里没有营养餐，可到面包房购买');
  p.bag[6]--;p.servings=(p.servings||0)+2;
  message='分好了两份餐点，已放入背包。';break
 }
 case 'eatServing':{
  check(p.servings>0&&p.energy<100,'需要一份餐点，且体力未满');
  const gain=Math.min(100-p.energy,p.servings%2?18:17);
  p.servings--;p.energy+=gain;
  message='吃了一份餐点，体力 +'+gain+'，还剩 '+p.servings+' 份。';break
 }
 case 'eat':
  check(p.bag[6]>0&&p.energy<100,'需要营养餐或体力已满');
  p.bag[6]--;p.energy=Math.min(100,p.energy+35);message='用餐后体力 '+p.energy;break;
 case 'sell':{
  check(!p.offer&&Number.isInteger(a.item)&&sectors[a.item]&&p.bag[a.item]>0,'没有可出售的商品或已有挂单');
  check(validMarketPrice(a.price),'单价必须是可精确记账的正整数');
  s.nextSale??=1;
  p.bag[a.item]--;p.offer={id:s.nextSale++,item:a.item,price:a.price};
  message='挂单出售'+sectors[a.item].product;break
 }
 case 'repriceOffer':{
  check(p.offer&&a.sale===p.offer.id&&a.previousPrice===p.offer.price,'挂单或报价已变更，请刷新后再试');
  check(validMarketPrice(a.price)&&a.price!==p.offer.price,'请输入不同且可精确记账的正整数价格');
  p.offer.price=a.price;delete p.offer.bids;delete p.offer.acceptedBid;
  message='挂单已改价 · '+a.price;break
 }
 case 'withdrawOffer':
  check(p.offer&&a.sale===p.offer.id);
  p.bag[p.offer.item]=(p.bag[p.offer.item]??0)+1;delete p.offer;message='已撤下商品';break;
 case 'offerBargain':message=offerBargain(s,id,a,check);break;
 case 'acceptBargain':message=acceptBargain(s,p,a,check);break;
 case 'purchase':{
  const entry=findListing(s,a.sale);
  check(entry&&entry[0]!==id&&payout,'商品已售出或已撤单');
  const [seller,other]=entry,{item}=other.offer;
  const price=resolveListingPrice(other.offer,id,a,s.now,check);
  payout(seller,price,{sale:a.sale,item});delta=-price;
  p.bag[item]=(p.bag[item]||0)+1;
  delete other.offer;
  other.history.unshift(sectors[item].product+' 售出 +'+price);other.history.length=Math.min(12,other.history.length);
  message='交易成功 · '+sectors[item].product+' −'+price;break
 }
 case 'roadworks':{
  check(current?.sector===9&&w?.done&&!w.project&&s.treasury>=100&&validFirm(current));
  const hub=s.firms[current.city*12+8];
  check(!(hub.worksUntil>s.tick),'已有道路施工');
  hub.worksUntil=s.tick+3;w.project=true;s.treasury-=100;current.cash+=100;
  message=hub.name+' 改造施工，发货暂停三班';log(s,message);break
 }
 case 'reroute':{
  check(f?.freight&&validFirm(f)&&(own||current?.sector===8&&w?.done&&!w.rerouted));
  const carrier=s.firms[f.city*12+8];
  check(validFirm(carrier)&&!(carrier.worksUntil>s.tick)&&access(s,carrier.city));
  transfer(f,carrier,5);f.freight.carrier=f.city*12+8;f.freight.due=s.tick+1;
  if(!own)w.rerouted=true;
  message=f.name+' 已改由本地货运站接货';log(s,message);break
 }
 case 'traffic':[delta,message]=trafficAction(s,id,p,a,spot,check);break;
 case 'highway':[delta,message]=roadStop(s,p,a,spot,check);break;
 case 'highwayJourney':check(highwayContext,'正式高速收费尚未获准');[delta,message]=roadJourneyAction(s,p,a,spot,check,highwayContext);break;
 case 'school':message=schooling(s,p,a,spot,check);break;
 case 'exam':message=examination(s,p,f,a,check);break;
 case 'registry':{
  const unit=establishment(a.key,a.number,s.labour);
  check(unit&&unit.slots>=5&&(unit.sector===0||unit.sector>=3),'请选择开放招聘且设有完整班组的单位');
  check(!s.firms.some(f=>f.registry===unit.id),'该单位已在招聘列表中');
  check(unit.staff<unit.slots&&s.reserve>=500,'本期没有空缺');
  check(!s.people[id].work,'请先完成当前班次');
  check(!p.exam,'请先完成已报名的考核');
  const office=unit.sector===0;
  const firm=newBusiness(s,unit.city,unit.sector,unit.name,office?null:'registry:'+unit.id);
  if(office){delete firm.privateOwner;firm.publicOffice=true}
  s.reserve-=500;firm.registry=unit.id;firm.market=a.key;firm.number=a.number;
  firm.positions=unit.slots;firm.ownership=unit.ownership;firm.form=unit.form;
  firm.contract=unit.city*12+sectors[unit.sector].input;
  const index=s.firms.length-1;
  if(requirements(firm,0,p).pass){
   message=examination(s,p,firm,{op:'begin',firm:index,role:0},check);break
  }
  return act(s,id,{type:'apply',firm:index,role:0},payout,spot,peers)
 }
 case 'apply':{
  const j=linked?jobOffer(s,f,a.role,p,a.firm):jobAt(f,a.role);
  check(validFirm(f)&&f.hiring&&Number.isInteger(a.role)&&j);
  check(!j.blocked,j.blocked);
  if(linked)check(!roleOnStrike(s,f,a.role),'该岗位正在罢工，不能临时替补');
  check(!f.staff.some(k=>s.people[k].role===a.role),'岗位已有人任职');
  check(j.requires||!requirements(f,a.role,p).pass||p.certificates?.[a.firm+'-'+a.role],'请先通过岗位考核');
  check(!j.requires||p.firm===a.firm&&xp+(p.training?.[p.firm]||0)>=j.requires&&f.reputation>=50,'任命需要本单位履历和良好信誉');
  leave(s,id,p);
  if(linked)leaveLabor(s,f,s.npcs[a.firm*5+a.role]);
  p.firm=a.firm;p.role=a.role;f.staff.push(id);
  message=j.requires?'通过资格审查，获任命为'+j.title:'入职成功 · '+j.title;
  if(j.requires)log(s,f.name+' · '+j.title+' 已获任命');
  break
 }
 case 'quit':{
  if(a.settle===true){
   check(w?.done,'请先完成当前班次任务，或在交接后离职');
   checkDeparture(s,id,p,true);
   // Full work keeps its normal experience credit. An early departure uses
   // the same wage and unused-escrow calculation as ending a shift early.
   if(w.elapsed===period){
    delta=collectFullShift(p,w,job,period,xp);
    message='工资入账 +'+delta;
   }else [delta,message]=finishShift(s,p,current,job,'cancel',check);
   message+=' · 已离职';
  }else message='已离职';
  leave(s,id,p);break;
 }
 case 'start':
  check(validFirm(current)&&job&&!w&&!p.assignment,'无法接班');
  if(linked)check(!onStrike(s,current,p.role,p),'当前岗位正在罢工，暂不能开始新班次');
  check(p.energy>=10,'需要先用餐、休息或接受护理');
  p.work={elapsed:0,last:s.now,done:false};
  if(linked)p.work.terms={title:job.title,duty:job.duty,pay:job.pay};
  attendance(p.work,current,spot,s.now);message='开始值班 · '+job.duty;break;
 case 'pulse':{
  const shift=w||p.assignment||p.tram;
  if(!shift&&p.habits)return 0;
  check(shift);
  const from=w?Math.max(shift.last,spot?.onlineSince??0):shift.last;
  if(s.now>=from&&s.now-from<=12000*50)shift.elapsed=Math.min(period,shift.elapsed+s.now-from);
  shift.last=s.now;return 0
 }
 case 'backup':{
  check(w&&!w.done&&validFirm(current)&&operatingCash(s,current)>=job.pay);
  check(!canMake(current,supply(s,current)),'原料已经到货，可恢复生产');
  w.done=true;w.maintenance=true;w.escrow=job.pay;current.cash-=job.pay;
  current.tuned=true;p.energy=Math.max(0,p.energy-10);
  message=standby[current.sector]+'完成，下次生产多一份';break
 }
 case 'duty':{
  if(formalWorld63===true&&['manufacturing-freight-offer','manufacturing-freight-cancel'].includes(a.op)){const freight=offerFormalBatchFreight(s,id,p.firm,a.buyerFirm,a.lotId,a.request,{spot,atWork,cancel:a.op==='manufacturing-freight-cancel'});check(freight.ok,'需实际到岗、已检保留量及现有跨城供货合同原权限');message=freight.message;break;}
  if(formalWorld63===true&&a.op==='manufacturing-inspect'){const q=inspectFormalLot(s,id,p.firm,a.lotId,job?.pay,{spot,atWork});check(q.ok,'需独立正式质检岗位、实际到岗及足够托管工资');message=q.message;break;}
  if(formalWorld63===true&&a.op==='manufacturing-release'){const q=releaseFormalLot(s,id,p.firm,a.lotId,{spot,atWork});check(q.ok,'需实际到岗的质检员或厂长及已检批次');message=q.message;break;}
  const lotPlan=formalWorld63===true&&a.op==='manufacturing-batch'?prepareFormalLot(s,id,p.firm,a.request,{spot,atWork}):null;
  if(lotPlan)check(lotPlan.ok,'需现有正式操作岗位、实际到岗及质检保留量余量');
  check(w&&!w.done&&validFirm(current)&&operatingCash(s,current)>=32+job.pay);
  const source=supply(s,current), mfgRecord=formalWorld63===true?beginFormalMfg(s,p.firm,p.role,{kind:'player',id},source,{linked:!!linked&&!lotPlan}):null;
  const produced=produce(s,current,source,formalWorld63===true,!!linked,!!lotPlan,books);
  current.cash-=job.pay;w.escrow=job.pay;w.done=true;p.energy=Math.max(0,p.energy-10);
  const productionReceipt=mfgRecord?finishFormalMfg(s,mfgRecord,lotPlan?a.request:'player-prod:'+p.firm+':'+id+':'+w.last+':'+s.now,job.pay):null;
  if(lotPlan){const reserved=reserveFormalLot(s,id,p.firm,lotPlan,productionReceipt,{spot,atWork});check(reserved.ok,'实际来源、产量或保留库存发生变化，未完成本次交易');message='独立批次已加工，产物进入质检保留';break;}
  message=job.duty+'完成，产出'+(produced===2?'两':produced)+'份'+industry.product;break;}
 case 'deliver':{
  const staged=formalWorld63===true&&a.op==='manufacturing-ship'?stageFormalLotShipment(s,id,p.firm,a.lotId,{spot,atWork}):null;
  if(staged)check(staged.ok,'只有实际到岗且通过独立质检的批次可交货');
  check(w?.done&&!w.delivered&&validFirm(current)&&validFirm(f)&&current.stock&&operatingCash(s,f)>=32&&
   f.city===current.city&&sectors[f.sector].input===current.sector&&
   (f.contract==null||f.contract===p.firm),'客户未下单或库存不足');
  check(f.stock<20*f.branches,'下游暂时不需要补货');
  const mfgRecord=formalWorld63===true?beginFormalMfg(s,p.firm,p.role,{kind:"player",id},f,{linked:!!linked&&!staged},true):null;
  const before={sourceCash:current.cash,sourceStock:current.stock,buyerCash:f.cash,buyerStock:f.stock};
  produce(s,f,current,formalWorld63===true,!!linked,!!staged,books);w.delivered=true;
  const shippedReceipt=mfgRecord?finishFormalMfg(s,mfgRecord,staged?a.request:'player-ship:'+p.firm+':'+id+':'+w.last+':'+s.now,0,'shipment'):null;
  if(staged)check(finishFormalLotShipment(s,staged,shippedReceipt).ok,'实际交货账目变化，未完成本次交易');
  const moved=before.sourceStock-current.stock,received=current.cash-before.sourceCash,
   spent=before.buyerCash-f.cash,output=f.stock-before.buyerStock;
  // Produce normally posts +30/-32 in this path. Use the observed changes
  // so the receipt cannot create, mint or deduct anything of its own.
  if(moved>0&&received>0&&spent>0){
   const shared={at:s.now,product:current.sector,units:moved};
   keepDispatch(current,{...shared,direction:'sent',partner:f.name,amount:received});
   keepDispatch(f,{...shared,direction:'received',partner:current.name,amount:spent,output});
  }
  current.reputation=Math.min(100,current.reputation+1);
  message=f.name+' 签收了'+industry.product+'，单位收到 30';break
 }
 case 'handover':case 'cancel':
  check(w&&(!w.done||a.type==='cancel'),'当前没有待交接的工作');
  [delta,message]=finishShift(s,p,current,job,a.type,check);
  if(!current.open)leave(s,id,p);break;
 case 'pay':
  delta=collectFullShift(p,w,job,period,xp);
  message='工资入账 +'+delta;if(!current.open)leave(s,id,p);break;
 case 'takeover':case 'rescue':{
  check(f);const plan=succession(s,a.firm),collective=a.type==='rescue';
  check(plan&&!plan.waiting&&plan.round===a.round,'企业状态已变动，或有未结案件与工资');
  check(!collective||plan.eligible,'尚未获得三名员工同意');
  check(a.price===(collective?plan.relief:plan.price),'复业出资已变化');
  delta=-reopen(s,a.firm,id,collective,log);
  message=(collective?'资助员工自治':'接手经营')+' · '+f.name+' 支出 '+a.price;break
 }
 case 'found':{
  const name=typeof a.name==='string'&&a.name.trim();
  check(name&&name.length<=16&&!s.firms.some(g=>g.name===name),'请使用未注册的名称，最多 16 字');
  check(Number.isInteger(a.city)&&a.city>=0&&a.city<towns.length&&Number.isInteger(a.sector)&&a.sector>=3&&a.sector<12);
  delta=-500;newBusiness(s,a.city,a.sector,name,id);break
 }
 case 'invest':check(own&&f.open);f.cash+=100;delta=-100;break;
 case 'draw':check(own&&validFirm(f)&&!f.debt&&f.cash>=250);f.cash-=50;delta=50;break;
 case 'hiring':check(own&&validFirm(f));f.hiring=!f.hiring;break;
 case 'contract':{
  const g=s.firms[a.source];
  check(own&&validFirm(f)&&Number.isInteger(a.source)&&validFirm(g)&&g.sector===sectors[f.sector].input);
  f.contract=a.source;message='签约 '+g.name+' · 每批 30';break
 }
 case 'loan':{
  check(!context,'请到金融页核对企业评级和还款金额');
  check(own&&validFirm(f)&&!f.debt);
  const bank=s.firms[f.city*12+3];check(validFirm(bank)&&operatingCash(s,bank)>=500,'企业资金不足');transfer(bank,f,500);f.debt=550;break
 }
 case 'expand':check(own&&validFirm(f));check(f.cash>=350);addSite(s,f);transfer(f,s.firms[f.city*12+9],350);f.branches++;break;
 case 'evade':check(own&&validFirm(f)&&s.treasury>=20&&!f.violations);
  s.treasury-=20;f.cash+=20;f.violations++;break;
 case 'complain':
 case 'order':{
  check(validFirm(f)&&f.sector>=3&&!s.cases.some(c=>!c.result&&c.target===a.firm),'已有案件或目标不可查');
  const direct=a.type==='order',base=f.city*12;
  check(!direct||current?.city===f.city&&!current.publicOffice&&current.sector<=1&&job.requires&&validFirm(current));
  check(!direct||!s.cases.some(c=>c.boss===id&&!c.result),'请先完成当前调查');
  check(direct||p.nextComplaint==null||s.tick>=p.nextComplaint,'每个游戏日可投诉一次');
  if(!direct)p.nextComplaint=s.tick+6;
  const units=direct&&a.large?8:2,cost=units*8;
  const deployed=s.cases.reduce((n,c)=>n+(!c.result&&!c.withdrawn&&!c.lifted&&s.firms[c.target].city===f.city?c.units:0),0);
  check(deployed+units<=12,'本城 12 人和 6 辆公务车正在其他地方执勤');
  check(s.treasury>=cost);s.treasury-=cost;
  const police=s.firms[base+1];police.cash+=cost;
  const agent=police.staff.find(k=>k!==id&&s.people[k].role<3&&!s.people[k].suspended&&!s.cases.some(c=>c.agent===k&&!c.result));
  const formal=!direct||!!a.formal;
  s.cases.push({id:s.cases.length+1,target:a.firm,boss:direct?id:null,agent,commander:base*5+4,
   complainant:direct?null:id,deputy:(base+1)*5+s.tick%3,formal,units,cost,grounds:!!f.violations,conflict:direct&&own,authorized:!!f.violations&&formal,proof:[...(formal?['签发文件']:[]),...(direct&&own?['利益冲突']:[])],result:''});
  message='已立案 · 调派 '+units+' 人，公务车 '+units/2+' 辆';break
 }
 case 'witness':case 'reply':case 'appeal':case 'publish':case 'audit':case 'retain':{
  const c=s.cases.find(c=>c.id===a.caseId&&!c.result);check(c);
  const target=s.firms[c.target],local=current?.city===target.city;
  if(a.type==='witness'){
   check(c.executed&&(target.owner===id||local&&current.sector===2||c.press&&local&&current.sector===11));
   const n=a.resident;
   check(Number.isInteger(n)&&Math.floor(n/5)===c.target&&p.friends?.[n]?.trust>=2&&c.witnesses?.includes(n),'需现场目击且与你熟悉的员工');
   evidence(c,'目击证言');recordPermissionWitness(s,c,id,n);message='已提交现场员工证言'
  }else if(a.type==='reply'){
   check(c.agent===id&&!c.reply&&['执行','要求补件','拒绝','举报','通知老板','联系记者'].includes(a.choice));
   respond(c,a.choice)
  }else if(a.type==='retain'){
   check(c.agent===id);evidence(c,'原始指令')
  }else if(a.type==='appeal'){
   check(target.owner===id&&(c.warned||target.sealed)&&!c.appeal);
   if(a.lawyer){transfer(target,s.firms[target.city*12+2],30);evidence(c,'律师函')}
   c.appeal=true;evidence(c,'企业申诉')
  }else if(a.type==='publish'){
   check(local&&current.sector===11&&c.press&&!c.published);
   c.published=true;evidence(c,'采访材料');log(s,target.name+' 调查引发媒体关注')
  }else{
   check(local&&current.sector===2&&p.role===3);evidence(c,'监察复核')
  }
  break
 }
 case 'hearing':{
  check(p.review.length);const c=s.cases[p.review.shift()-1];
  p.suspended=!!p.review.length;
  if(c.serious??(c.proof.length>=3)){
   p.xp[p.firm]=0;
   if(!p.suspended&&current){
    leaveLabor(s,current,p);
    current.staff=current.staff.filter(k=>k!==id);current.cash+=p.work?.escrow||0;p.work=null;p.firm=p.role=null
   }
   message='听证裁定免职'
  }else message='完成听证，恢复职务';
  log(s,message);break
 }
 default:throw new RuleError('未知操作')
 }
 postTrade?.();
 // Count an escrow only once, even for inspected lots and backup shifts.
 // The existing settlement code refunds unearned wages. Mirror that refund
 // in costs, without posting another transaction to either actor.
 if(w&&current){
  if(!held&&w.escrow&&linked){postLabor(s,current,w.escrow);w.costPosted=true}
  else if(!held&&w.escrow&&recordsFirm(books,current)){recordOperations(current,{wages:w.escrow});w.costPosted='holding'}
  else if(held&&w.costPosted&&!p.work&&['quit','cancel','hearing'].includes(a.type)&&delta<held){
   if(w.costPosted==='holding')recordOperations(current,{wages:delta-held});
   else postLabor(s,current,delta-held)
  }
 }
 p.history.unshift(message);p.history.length=Math.min(12,p.history.length);
 if(['works','registry','apply','quit','found','enterprise','contract','duty'].includes(a.type))snapshot(s);
 return delta
}
function playerView(person,worldMs){
 const {finance,career,communityPractice,formalSanitationClaim,formalSanitationReceipts,formalClinicReceipts,leasedHomeBuild,privatePaidShifts,serverDrive,vitals,wornArmor,swimming,lakeExposure,sceneHazard,verifiedNeighborRelationships:privateRelationships,incomingGift,outgoingGift,loanOfferIn,loanOfferOut,loanEscrow,loanCustody,cultureDrafts,cultureDraftSequence,cultureSaved,farmTrial,policeCall,municipalCases,privatePoliceService,offer,...visible}=person;
 if(visible.caravan){const {vehicleInstanceId,...car}=visible.caravan;const parking=car.vehicleParking;if(parking){const {pickup,lastPickupProof,footHead,arrivalUsed,...status}=parking;car.vehicleParking={...status,...(pickup?{pickup:{id:pickup.id,expiresAtReal:pickup.expiresAtReal}}:{}),...(footHead?{footHead:{position:footHead.position,seq:footHead.seq}}:{})}}visible.caravan={...car,...(car.waterIncident?{waterIncident:publicVehicleIncident(car.waterIncident,worldMs)}:{})}}
 if(visible.work&&(Object.hasOwn(visible.work,'policeDispatch')||Object.hasOwn(visible.work,'policeReturn')||Object.hasOwn(visible.work,'costPosted'))){
  const {policeDispatch,policeReturn,costPosted,...work}=visible.work;
  visible.work=work
 }
 if(Array.isArray(formalClinicReceipts))visible.formalClinicReceipts=viewFormalClinicReceipts(person);
 if(Array.isArray(formalSanitationReceipts))visible.formalSanitationReceipts=ownFormalSanitation(person);
 visible.sceneCondition=sceneCondition(person,worldMs,true);
 // Only project recognized, removable equipment. Keep raw vitals private.
 const armor={};
 for(const slot of ['head','torso']){
  const key=vitals?.armor?.[slot]?.key;
  if(typeof key==='string'&&Object.hasOwn(armorTiers,key)&&armorTiers[key].slot===slot)armor[slot]={key};
 }
 const riot=vitals?.riotShield?.key==='riotshield';
 if(armor.head||armor.torso||riot)visible.wornArmor={armor,...(riot?{riotShield:{key:'riotshield'}}:{})};
 if(offer)visible.offer={id:offer.id,item:offer.item,price:offer.price};
 // The invitation renderer receives only a decision input about this player,
 // not relationship scores, event IDs or the counterpart's private record.
 const reliable=Object.fromEntries(Object.entries(privateRelationships??{})
  .filter(([,r])=>r?.dimensions?.reliability>=6).map(([resident])=>[resident,true]));
 return Object.keys(reliable).length?{...visible,reliableStreetContacts:reliable}:visible;
}
export function view(s,id,focus){
 const me=s.people[id]||person(),workplace=s.firms[me.firm];
 const cases=[];
 for(const c of s.cases){
  const target=s.firms[c.target],local=workplace?.city===target.city;
  const agent=c.agent===id,boss=c.boss===id,owner=target.owner===id&&(c.warned||c.executed),
   media=local&&workplace.sector===11&&c.press,audit=local&&workplace.sector===2&&me.role===3;
  if(!(agent||boss||owner||media||audit||c.published||c.result||c.complainant===id))continue;
  const permissionReview=permissionReviewView(s,c,id);
  cases.push({...redacted(c,agent,boss,audit,media),id:c.id,target:target.name,
   ...(permissionReview?{permissionReview}:{}),
   witnesses:!c.result&&(owner||audit||media)?(c.witnesses||[]).filter(n=>me.friends?.[n]?.trust>=2):[],agent,boss,owner,media,audit,units:c.units,formal:c.formal,
   proof:agent||boss||audit?c.proof:[],reply:agent||audit?(c.reply||''):c.reply?'已处理':'',appeal:c.appeal,published:c.published,result:c.result})
 }
 const offers=Object.entries(s.people).filter(([,p])=>p.offer).map(([k,p])=>privateListingView(p.offer,k===id,id,s.now));
 const occupied=Object.values(s.people).flatMap(p=>p.homeTitle?[p.homeTitle.unit]:p.lease?.until>s.tick?[p.lease.unit]:[]);
 const reunions=reunionAgenda(s,me);
 return {vehicleRescueBoard:vehicleRescueBoard(s,id),trafficRegister:localRegister(s,me),couriers:(s.couriers||[]).filter(r=>!r.cancelled),trafficOrders:publicOrders(s),associations:associationView(s,id),avatar:playerProfile(id,me.avatar,me.generation,s.now),bazaars:bazaars(s,focus),archive:archives(s,focus),works:s.works,stalls:stalls(s,id),labour:s.labour,enterprises:enterpriseView(s,id),development:s.development,schoolProjects:s.schoolProjects,routines:activeRoutines(s),reunions,agenda:personalAgenda(s,me,reunions),gifts:giftView(me,s.now),itemLoans:itemLoanView(me,s.now),invitations:invitations(s,id),law:codeView(s,me),legalEvents:[],...armoryView(s),lessons:s.lessons||{},lostObjects:s.lostObjects||[],...contestView(s,me),...incidentView(s,me,id),...communityView(s,id,focus),services:unitsView(s,id),weather:towns.map((_,i)=>weatherReport(s,i)),rideBoard:rideBoard(s,me),contacts:network(s,me,id),now:s.now,tick:s.tick,me:playerView(me,s.now),bargaining:true,offers,occupied,news:s.news,treasury:s.treasury,cases:cases.reverse().filter((c,i)=>!c.result||i<40),
  firms:s.firms.map(({formalPopPosts,owner,staff,violations,innovation,credit,labor,pnl,dispatchReceipts,loanTool,manufacturingEvidence,formalManufacturingLots,formalReceivedBatches,formalSanitation,...f},i)=>({...f,...(f.sector===4?{formalSanitation:viewFormalSanitation(s.firms[i],me,id,i,s.now)}:{}),...(f.sector===7&&Array.isArray(manufacturingEvidence)?{manufacturingEvidence:publicManufacturingEvidence(manufacturingEvidence)}:{}),...(f.sector===7?{formalManufacturingLots:viewFormalManufacturingLots(s.firms[i])}:{}),...([6,7].includes(f.sector)?{formalBatchFreight:viewFormalBatchFreight(s.firms[i])}:{}),loanTool:!!loanTool,dispatchReceipts:ownerDispatches(dispatchReceipts,owner,id),supplied:!!canMake(f,supply(s,f)),price:quote(s.firms[i]),mine:owner===id,violations:owner===id?violations:undefined,
   succession:succession(s,i),staff:staff.map(k=>s.people[k].role),
   crew:focus&&!focus.includes(f.city)&&workplace?.city!==f.city?undefined:sectors[f.sector].jobs.map((j,r)=>rosterEntry(s,i,r))}))}
}
