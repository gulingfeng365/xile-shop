import {titleLabel} from './city2d-registered-owner.js';
import {connections} from './city2d-hubs.js';
import {createStrideSync} from './city2d-stride-sync.js';
import {createTrafficClock,departureIssue} from './city2d-traffic-clock.js?v=obliqueCross1340';
import {overviewScopeReadState,createOverviewScopeGuard} from './city2d-rebuild-scope-read.js';
import {courtReviewGuide,createJournalReader,formatLegalJournalRow} from './city2d-personal-journal.js';
import {createWorldSceneClock,readPublicClock,renderWorldCalendar,rentalTerms,rentalTimeText,homeLeaseTiming,homeLeaseTimingText} from './city2d-world-calendar.js';
import {trafficDesk} from './city2d-traffic-desk.js';
import {associationPanel} from './city2d-associations.js';
import {figure} from './city2d-art.js?v=r71';
import {residentProfile,npcAgeElapsed,heightBand,builds,genders,hairstyles,outfits,profileLine,showHeights,toggleHeights} from './city2d-avatar.js';
import {farmPanel} from './city2d-farm-panel.js';
import {municipalPanel} from './city2d-municipal-panel.js';
import {marketCard} from './city2d-market.js';
import {organization,requirements,schoolPanel} from './city2d-schools.js';
import {totals,registryPanel,byCity,scaleOf} from './city2d-employment.js';
import {habits,lights} from './city2d-habits.js';
import {illegalGoods,qualities} from './city2d-law.js';
import {eventAt} from './city2d-life.js';
import {capitals,cityNames} from './city2d-cities.js';
import {publicCandidate,sceneCompaniesFromCrew} from './city2d-routine.js';
import {describe} from './city2d-sport.js';
import {challenges,createEffortDisplay} from './city2d-body.js';
import {incidentDialog} from './city2d-incident.js';
import {groups} from './city2d-catalog.js';
import {automobile} from './city2d-vehicles.js';
import {permitted,specialPermit,modelGroup,fleet,colors,stockPaint,quoteCar,usedValue,secondHand,yuan,parseFleetPlate} from './city2d-fleet.js';
import {branches,calls,post} from './city2d-service.js';
import {resident} from './city2d-jobs.js';
import {wards,villages,apartment} from './city2d-atlas.js';
import {jobAt,industries,standby,towns,cities,shiftMs,address,frontage,isMarketStock} from './city2d-jobs.js';
import {createOwnerEquipmentRead,createOwnerEquipmentLease,createOwnerEquipmentForeground} from './city2d-owner-equipment-refresh.js';
const endpoint='/api/world/society';
const world63ReadOnly=typeof document!=='undefined'&&document.body.hasAttribute('data-world63-auth-readonly');
const world63OwnerPlay=typeof document!=='undefined'&&document.body.hasAttribute('data-world63-owner-play');
// Current city shop offers use exactly the original firm's public quote,
// its single inventory and the original array index accepted by shop. Branch
// names and model-only/advertised inventory are not additional offers.
export function cityShopOfferGroups(firms,city){
 if(!Array.isArray(firms)||!Number.isSafeInteger(city)||!towns[city])return [];
 const groups=new Map();
 firms.forEach((f,index)=>{
  if(!f||f.city!==city||!isMarketStock(f.sector)||f.open!==true||f.sealed)return;
  const stock=Number.isSafeInteger(f.stock)&&f.stock>=0?f.stock:null;
  const price=Number.isSafeInteger(f.price)&&f.price>0?f.price:null;
  const available=stock!==null&&stock>0&&price!==null;
  if(!groups.has(f.sector))groups.set(f.sector,[]);
  groups.get(f.sector).push({index,name:f.name,price,stock,available});
 });
 return [...groups].sort(([a],[b])=>a-b).map(([sector,rows])=>{
  rows.sort((a,b)=>Number(b.available)-Number(a.available)||
   (a.available&&b.available?a.price-b.price:0)||a.index-b.index);
  const lowest=rows[0]?.available?rows[0].price:null;
  const tied=rows.filter(q=>q.available&&q.price===lowest).length>1;
  return {sector,product:industries[sector].product,lowest,
   rows:rows.map(q=>({...q,lowest:q.available&&q.price===lowest,tied:q.available&&q.price===lowest&&tied}))};
 });
}
export function renderCityShopOffers(firms,city,{body,card,action,el}){
 for(const group of cityShopOfferGroups(firms,city)){
  el(body,'h4',group.product+(group.lowest===null?' · 暂无已核实有库存报价':
   ' · 本市已核实有库存最低 '+group.lowest+' 联邦币/份'));
  for(const q of group.rows){
   const stock=q.stock===null?'库存待核实':q.stock===0?'已售罄':'余 '+q.stock+' 份';
   const price=q.price===null?'报价待核实':'报价 '+q.price+' 联邦币/份';
   const recommend=q.lowest?(q.tied?' · 并列最低价':' · 已核实最低价'):'';
   const box=card(q.name,group.product+' · '+stock+' · '+price+recommend);
   // Still a manually chosen original owner-side purchase, with its own
   // up-to-date quote/stock guard; no click or reservation is synthesized.
   if(q.available)action(box,'购买 · '+q.price+' 元','shop',{firm:q.index,price:q.price});
   else el(box,'small','当前不可购买，请稍后刷新报价及库存。');
  }
 }
}
// The original shop command is one manually chosen unit. Do not queue
// another purchase while its result is unsettled, or reuse a stale modal
// selection. A missing receipt permits only a fresh read, never auto-retry.
export function currentCityShopPurchase(snapshot,city,args){
 if(snapshot?.preview!==false||!snapshot.me||snapshot.paused||!Number.isSafeInteger(args?.firm)||args.firm<0||
    !Number.isSafeInteger(args.price)||args.price<=0)return false;
 const f=snapshot.firms?.[args.firm];
 return !!f&&f.city===city&&isMarketStock(f.sector)&&f.open===true&&!f.sealed&&
  Number.isSafeInteger(f.stock)&&f.stock>0&&f.price===args.price;
}
export function homeMarketViewSignature(snapshot,city){
 const me=snapshot?.me;
 if(!me||!snapshot.homeMarket||typeof snapshot.visualReturnScope!=='string'||!me.cid||
    !Number.isSafeInteger(me.generation??snapshot.life?.generation))return null;
 return JSON.stringify([snapshot.visualReturnScope,me.cid,me.generation??snapshot.life?.generation,city,
  snapshot.homeMarket,snapshot.account,me.lease,me.homeTitle,
  me.homeTitle?[snapshot.tick,me.energy,me.rested,!!me.work]:null,
  snapshot.paused,me.suspended,!!me.incident]);
}
export function currentHomeMarketTransaction(snapshot,city,args){
 const me=snapshot?.me,market=snapshot?.homeMarket,account=snapshot?.account;
 if(snapshot?.preview!==false||!me||snapshot.paused!==false||me.suspended||me.incident||account?.frozen||
    !Number.isSafeInteger(account?.deposit)||account.deposit<0||!market||!Number.isSafeInteger(market.revision)||
    market.revision<0||!args||args.revision!==market.revision||!Number.isSafeInteger(args.unit)||args.unit<0||
    !wards[args.unit]||!Number.isSafeInteger(args.price)||args.price<0)return false;
 if(args.op==='sell'){
  return market.sale?.unit===args.unit&&market.sale.price===args.price&&market.sale.serial===args.serial&&
   me.homeTitle?.unit===args.unit&&me.homeTitle.serial===args.serial&&
   (!me.homeTitle.sharedUntil||me.homeTitle.sharedUntil<=snapshot.tick)&&
   Number.isSafeInteger(account.deposit+args.price);
 }
 if(!['rent','buy'].includes(args.op)||me.homeTitle||me.lease?.until>snapshot.tick||account.deposit<args.price)return false;
 return Array.isArray(market.quotes)&&market.quotes.some(q=>q?.[0]===args.unit&&q[args.op==='rent'?1:2]===args.price);
}
// Reuse the original company registry/owner and balances. This is a
// one-confirmation boundary, not a new banking or pricing rule.
export function currentCompanyManagement(snapshot,city,sector,firmIndex,args){
 if(snapshot?.preview!==false||snapshot.paused!==false||!snapshot.me||snapshot.me.suspended||snapshot.me.incident||
    !Array.isArray(snapshot.firms)||!args)return false;
 const f=snapshot.firms[firmIndex],valid=q=>!!q&&q.open===true&&!q.sealed;
 if(!f||f.city!==city||f.sector!==sector)return false;
 if(args.type==='found'){
  const name=typeof args.name==='string'?args.name.trim():'';
  return !!name&&name.length<=16&&args.city===city&&args.sector===sector&&city>=0&&city<towns.length&&
   Number.isSafeInteger(sector)&&sector>=3&&sector<12&&!snapshot.firms.some(q=>q.name===name)&&
   !snapshot.account?.frozen&&Number.isSafeInteger(snapshot.account?.deposit)&&snapshot.account.deposit>=500;
 }
 if(!Number.isSafeInteger(args.firm)||args.firm!==firmIndex||f.mine!==true||!f.open)return false;
 if(args.type==='invest')return !snapshot.account?.frozen&&Number.isSafeInteger(snapshot.account?.deposit)&&snapshot.account.deposit>=100;
 if(!valid(f))return false;
 if(args.type==='draw')return !snapshot.account?.frozen&&!f.debt&&Number.isSafeInteger(f.cash)&&f.cash>=250;
 if(args.type==='hiring')return typeof f.hiring==='boolean'&&args.hiringWas===f.hiring;
 if(args.type==='loan')return !f.debt&&valid(snapshot.firms[city*12+3]);
 if(args.type==='expand')return Number.isSafeInteger(f.cash)&&f.cash>=350;
 if(args.type==='contract'){
  const supplier=snapshot.firms[args.source];
  return Number.isSafeInteger(args.source)&&valid(supplier)&&supplier.sector===industries[sector]?.input&&f.contract!==args.source;
 }
 return false;
}
export function currentStreetStallAction(snapshot,city,args){
 const me=snapshot?.me;
 if(snapshot?.preview!==false||snapshot.paused!==false||!me||me.suspended||me.incident||!args||args.type!=='stall')return false;
 if(args.op==='open')return !me.stall&&Number.isSafeInteger(args.item)&&isMarketStock(args.item)&&
  Number.isSafeInteger(args.amount)&&args.amount>0&&Number.isSafeInteger(me.bag?.[args.item])&&me.bag[args.item]>=args.amount&&
  Number.isSafeInteger(args.price)&&args.price>0;
 if(!Number.isSafeInteger(args.number)||args.number<0)return false;
 if(args.op==='buy'){
  const q=snapshot.stalls?.find(row=>row.number===args.number);
  return !!q&&!q.mine&&q.city===city&&Number.isSafeInteger(q.left)&&q.left>0&&
   Number.isSafeInteger(q.price)&&q.price>0&&args.price===q.price&&
   !snapshot.account?.frozen&&Number.isSafeInteger(snapshot.account?.deposit)&&snapshot.account.deposit>=q.price;
 }
 const q=me.stall;
 if(!q||q.number!==args.number||q.city!==city)return false;
 if(args.op==='restock')return Number.isSafeInteger(me.bag?.[q.item])&&me.bag[q.item]>0;
 if(args.op==='collect'||args.op==='close')return Number.isSafeInteger(q.left)&&q.left>=0&&Number.isSafeInteger(q.till)&&q.till>=0;
 return false;
}
export function createCityShopCheckout({current,isBusy,send,refresh,confirmed,changed=()=>{},feedback=()=>{},prepare=null,
 validate=currentCityShopPurchase,commandFor=(_ticket,args)=>({type:'shop',firm:args.firm,price:args.price}),
 label='购买',details='本址库存、报价或状态',verifyDetails='实际库存、背包及余额'}){

 const unconfirmed=new Set();
 let active=null;
 const role=t=>typeof t?.scope==='string'&&/^[a-f0-9]{64}$/.test(t.scope)&&typeof t.cid==='string'&&t.cid&&
  Number.isSafeInteger(t.generation)&&t.generation>0?JSON.stringify([t.scope,t.cid,t.generation]):null;
 function phase(ticket){
  const key=role(ticket);
  return !key?'unavailable':active?'busy':unconfirmed.has(key)?'verify':'ready';
 }
 async function purchase(ticket,args){
  if(!current(ticket))return false;
  if(phase(ticket)!=='ready'||isBusy()){
   feedback(ticket,'当前交易或其他操作尚在同步，本次未提交新'+label+'。');return false
  }
  if(!validate(ticket.snapshot,ticket.city,args)){
   feedback(ticket,details+'未确认，本次未提交。请刷新账目。');return false
  }
  const key=role(ticket);
  active={key};
  let reply=null,submitted=false;
  try{
   // For a physical counter, an asynchronous original foot-position
   // preflight belongs to the same single flight, and never queues a POST.
   // A failed preflight is not an uncertain transaction: no send occurred.
   if(!prepare||await prepare(ticket,args)&&current(ticket)&&!isBusy()&&validate(ticket.snapshot,ticket.city,args)){
    const command=commandFor(ticket,args);submitted=true;reply=await send(command)
   }
  }catch{}
  finally{active=null}
  if(!submitted){
   feedback(ticket,'本次位置或角色核验未通过，尚未提交'+label+'。');changed(ticket);return false
  }
  if(!confirmed(ticket,reply)){
   unconfirmed.add(key);feedback(ticket,'原'+label+'结果未确认，请先只读刷新核对账目，勿重复提交。');
  }
  changed(ticket);
  return reply;
 }
 async function verify(ticket){
  if(phase(ticket)!=='verify'||isBusy()||!current(ticket))return false;
  const key=role(ticket);active={key};
  let reply=null;
  try{reply=await refresh()}catch{}
  finally{active=null}
  if(confirmed(ticket,reply)){
   unconfirmed.delete(key);feedback(ticket,'已同步当前账目。请先核对'+verifyDetails+'，再决定是否'+label+'。');
  }else feedback(ticket,'原账目暂未核实，请稍后只读刷新。');
  changed(ticket);
  return reply;
 }
 return {phase,purchase,verify};
}
// Automatic national-map UI refresh is not a settlement instruction.
 // Only an actual in-progress work/assignment/tram requires the historic
 // heartbeat. Passive body meters continue to refresh from authoritative GET.
export function automaticSocietyRefresh(data,{officialNational=false,readOnly=false,hidden=false,tramActive=false,dialogOpen=false,tab=null,focusInside=false,syncAfterError=false}={}){
 if(syncAfterError||data?.me?.incident&&!hidden)return 'read';
 const me=data?.me;
 if(me&&!hidden&&!data.paused&&!me.suspended){
  const active=(me.work||me.assignment)?.elapsed<shiftMs||me.work&&!me.work.done||tramActive&&me.tram;
  const passive=!!(data.life?.meters?.length&&!me.armory?.case);
  if(active)return readOnly?'read':'pulse';
  if(passive)return officialNational||readOnly?'read':'pulse';
 }
 if(data&&dialogOpen&&(tab===3||tab===4||tab===6||tab===8||tab===9||tab===10||tab===5&&!focusInside))return 'read';
 return null
}
export function createSocietyAutomaticRefreshTick({readInputs,sync,clearSyncAfterError}){
 return ()=>{
  const {data,busy,...options}=readInputs();
  if(busy)return; // do not clear a pending read recovery while a request is in flight
  const action=automaticSocietyRefresh(data,options);
  if(options.syncAfterError)clearSyncAfterError();
  if(action==='pulse')return sync({type:'pulse'});
  if(action==='read')return sync()
 }
}
const pendingCommandWarning='操作结果未确认，请先刷新记录核对，勿重复提交。';
function responseFormat(response){
 const mime=response?.headers?.get?.('content-type')?.split(';')[0].trim().toLowerCase()??'';
 return mime==='application/json'||mime.endsWith('+json')?'JSON':mime==='text/html'?'HTML':
  mime==='text/plain'?'纯文本':mime?'其他类型':'未知类型';
}
// A malformed/redirected edge response is not a gameplay restriction.
// Never log its body, URL, headers or credentials, and do not retry a write.
export async function readSocietyResponse(response,command=false){
 try{
  const data=await response.json();
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('unexpected response shape');
  return data
 }catch{
  const status=Number.isInteger(response?.status)&&response.status>=0&&response.status<=599?String(response.status):'未知';
  const format=responseFormat(response),redirect=response?.redirected===true?'，发生跳转':'';
  throw Error('共享生活服务返回无法读取的响应（HTTP '+status+'，'+format+redirect+'）。'+
   (command?pendingCommandWarning:'未确认新的角色状态，请刷新记录。'))
 }
}

// Use the clock from the same society response as its exertion record.
// A missing or rejected packet must not inherit an old/default 50× rate.
function strideClockAnchor(snapshot,clockAccepted){
 const processedMs=snapshot.now,clock=clockAccepted?readPublicClock(snapshot.trafficClock):null;
 // A successful read-only GET projects persisted society state without
 // advancing it. Its processed instant may correctly lag the live clock.
 return clock&&Number.isSafeInteger(processedMs)&&processedMs>=0&&processedMs<=clock.worldMs&&clock.paused===snapshot.paused
  ?{worldMs:clock.worldMs,rate:clock.rate,...(clock.epoch?{motionMs:clock.phase,revision:clock.revision}:{})}:{worldMs:processedMs,rate:0}
}
function strideMotionClock(anchor,receivedAt,now){
 if(!Number.isSafeInteger(anchor?.motionMs))return null;
 const dt=anchor.rate?Math.min(30000,Math.max(0,Math.floor(now-receivedAt))):0;
 return {protocol:'world63-dual-phase-v1',revision:anchor.revision,motionMs:anchor.motionMs+dt}
}
function strideWorldTime(serverNow,receivedAt,now,rate){
 // The routine society read runs every 30 seconds. If it cannot refresh,
 // hold at one polling interval instead of simulating offline recovery.
 return serverNow+Math.min(30_000,Math.max(0,now-receivedAt))*rate
}

// Keep one admitted-only target mounted across ordinary society refreshes.
// The card itself is recreated on every sync; a detached target can otherwise
// lose an in-flight lazy GET and leave the replacement target empty.
export function createPopulationLifecycleHost({doc,admitted,load}){
 let wrapper=null,status=null,target=null,retry=null,panel=null,loading=null,hasContext=false,mounted=false;
 function report(event){
  if(!admitted()||!wrapper?.isConnected)return;
  const phase=event?.phase,code=Number.isInteger(event?.status)?event.status:0;
  status.textContent=phase==='ready'?'独立人口试点已连接（HTTP 200）。':phase==='reading'?'正在读取独立人口试点服务器状态…':
   phase==='submitting'?'正在提交已批准的独立试点阶段…':code?'独立人口试点读取失败（HTTP '+code+'）。请重试。':'独立人口试点连接失败。请重试。';
  retry.hidden=phase==='ready'||phase==='reading'||phase==='submitting';
 }
 function create(){
  wrapper=doc.createElement('section');wrapper.dataset.lifecyclePilotHost='';wrapper.style.cssText='margin-top:.7rem;min-width:0;max-width:100%;overflow-wrap:anywhere';
  status=doc.createElement('p');status.dataset.lifecyclePilotStatus='';status.setAttribute('role','status');status.textContent='正在加载独立人口试点…';wrapper.append(status);
  retry=doc.createElement('button');retry.type='button';retry.textContent='重新连接独立人口试点';retry.hidden=true;wrapper.append(retry);
  target=doc.createElement('div');wrapper.append(target);
  retry.onclick=()=>{mounted=false;void start()};
 }
 function start(){
  if(mounted||loading||!admitted()||!wrapper?.isConnected)return loading;
  status.textContent='正在加载独立人口试点…';retry.hidden=true;
  loading=(async()=>{
   try{
    panel??=await load(report);
    if(!admitted()||!wrapper.isConnected)return;
    if(hasContext)await panel.refresh();else {hasContext=true;await panel.mount(target)}
    mounted=admitted()&&wrapper.isConnected;
   }catch{
    if(admitted()&&wrapper.isConnected){status.textContent='独立人口试点组件加载失败。请重新连接。';retry.hidden=false;mounted=true}
   }finally{loading=null}
  })();
  return loading;
 }
 return {
  append(host){
   if(!admitted()){wrapper?.remove();return}
   if(!wrapper)create();
   if(wrapper.parentNode!==host)host.append(wrapper);
   void start();
  },
  detach(){wrapper?.remove();mounted=false}
 };
}

const _incomeDistricts=[["YD-XL-XLC-D05","YD-XL-XLC-D06","YD-XL-XLC-DH","YD-XL-XLC-NW","YD-XL-XLC-SQ","YD-XL-XLC-YX"],["YD-XL-02-D01","YD-XL-02-D02","YD-XL-02-D03","YD-XL-02-D04","YD-XL-02-D05"],["YD-XL-03-D01","YD-XL-03-D02","YD-XL-03-D03","YD-XL-03-D04","YD-XL-03-D05"],["YD-XL-04-D01","YD-XL-04-D02","YD-XL-04-D03","YD-XL-04-D04"],["YD-XL-05-D01","YD-XL-05-D02","YD-XL-05-D03","YD-XL-05-D04"],["YD-XL-06-D01","YD-XL-06-D02","YD-XL-06-D03"],["YD-HT-01-D01","YD-HT-01-D02","YD-HT-01-D03","YD-HT-01-D04","YD-HT-01-D05","YD-HT-01-D06"],["YD-HT-02-D01","YD-HT-02-D02","YD-HT-02-D03","YD-HT-02-D04","YD-HT-02-D05"],["YD-HT-03-D01","YD-HT-03-D02","YD-HT-03-D03","YD-HT-03-D04","YD-HT-03-D05"],["YD-HT-04-D01","YD-HT-04-D02","YD-HT-04-D03","YD-HT-04-D04"],["YD-HT-05-D01","YD-HT-05-D02","YD-HT-05-D03","YD-HT-05-D04"],["YD-HT-06-D01","YD-HT-06-D02","YD-HT-06-D03"],["YD-QL-01-D01","YD-QL-01-D02","YD-QL-01-D03","YD-QL-01-D04","YD-QL-01-D05","YD-QL-01-D06"],["YD-QL-02-D01","YD-QL-02-D02","YD-QL-02-D03","YD-QL-02-D04","YD-QL-02-D05"],["YD-QL-03-D01","YD-QL-03-D02","YD-QL-03-D03","YD-QL-03-D04","YD-QL-03-D05"],["YD-QL-04-D01","YD-QL-04-D02","YD-QL-04-D03","YD-QL-04-D04"],["YD-QL-05-D01","YD-QL-05-D02","YD-QL-05-D03","YD-QL-05-D04"],["YD-YL-01-D01","YD-YL-01-D02","YD-YL-01-D03","YD-YL-01-D04","YD-YL-01-D05","YD-YL-01-D06"],["YD-YL-02-D01","YD-YL-02-D02","YD-YL-02-D03","YD-YL-02-D04","YD-YL-02-D05"],["YD-YL-03-D01","YD-YL-03-D02","YD-YL-03-D03","YD-YL-03-D04","YD-YL-03-D05"],["YD-YL-04-D01","YD-YL-04-D02","YD-YL-04-D03","YD-YL-04-D04"],["YD-YL-05-D01","YD-YL-05-D02","YD-YL-05-D03","YD-YL-05-D04"],["YD-JH-01-D01","YD-JH-01-D02","YD-JH-01-D03","YD-JH-01-D04","YD-JH-01-D05","YD-JH-01-D06"],["YD-JH-02-D01","YD-JH-02-D02","YD-JH-02-D03","YD-JH-02-D04","YD-JH-02-D05"],["YD-JH-03-D01","YD-JH-03-D02","YD-JH-03-D03","YD-JH-03-D04","YD-JH-03-D05"],["YD-JH-04-D01","YD-JH-04-D02","YD-JH-04-D03","YD-JH-04-D04"],["YD-JH-05-D01","YD-JH-05-D02","YD-JH-05-D03","YD-JH-05-D04"],["YD-JC-01-D01","YD-JC-01-D02","YD-JC-01-D03","YD-JC-01-D04","YD-JC-01-D05","YD-JC-01-D06"],["YD-JC-02-D01","YD-JC-02-D02","YD-JC-02-D03","YD-JC-02-D04","YD-JC-02-D05"],["YD-JC-03-D01","YD-JC-03-D02","YD-JC-03-D03","YD-JC-03-D04","YD-JC-03-D05"],["YD-JC-04-D01","YD-JC-04-D02","YD-JC-04-D03","YD-JC-04-D04"],["YD-JC-05-D01","YD-JC-05-D02","YD-JC-05-D03","YD-JC-05-D04"],["YD-JC-06-D01","YD-JC-06-D02","YD-JC-06-D03"],["YD-BC-01-D01","YD-BC-01-D02","YD-BC-01-D03","YD-BC-01-D04","YD-BC-01-D05","YD-BC-01-D06"],["YD-BC-02-D01","YD-BC-02-D02","YD-BC-02-D03","YD-BC-02-D04","YD-BC-02-D05"],["YD-BC-03-D01","YD-BC-03-D02","YD-BC-03-D03","YD-BC-03-D04","YD-BC-03-D05"],["YD-BC-04-D01","YD-BC-04-D02","YD-BC-04-D03","YD-BC-04-D04"],["YD-SY-01-D01","YD-SY-01-D02","YD-SY-01-D03","YD-SY-01-D04","YD-SY-01-D05","YD-SY-01-D06"],["YD-SY-02-D01","YD-SY-02-D02","YD-SY-02-D03","YD-SY-02-D04","YD-SY-02-D05"],["YD-SY-03-D01","YD-SY-03-D02","YD-SY-03-D03","YD-SY-03-D04","YD-SY-03-D05"],["YD-SY-04-D01","YD-SY-04-D02","YD-SY-04-D03","YD-SY-04-D04"],["YD-SY-05-D01","YD-SY-05-D02","YD-SY-05-D03","YD-SY-05-D04"],["YD-FY-01-D01","YD-FY-01-D02","YD-FY-01-D03","YD-FY-01-D04","YD-FY-01-D05","YD-FY-01-D06"],["YD-FY-02-D01","YD-FY-02-D02","YD-FY-02-D03","YD-FY-02-D04","YD-FY-02-D05"],["YD-FY-03-D01","YD-FY-03-D02","YD-FY-03-D03","YD-FY-03-D04","YD-FY-03-D05"],["YD-FY-04-D01","YD-FY-04-D02","YD-FY-04-D03","YD-FY-04-D04"],["YD-FY-05-D01","YD-FY-05-D02","YD-FY-05-D03","YD-FY-05-D04"],["YD-YJ-01-D01","YD-YJ-01-D02","YD-YJ-01-D03","YD-YJ-01-D04","YD-YJ-01-D05","YD-YJ-01-D06"],["YD-YJ-02-D01","YD-YJ-02-D02","YD-YJ-02-D03","YD-YJ-02-D04","YD-YJ-02-D05"],["YD-YJ-03-D01","YD-YJ-03-D02","YD-YJ-03-D03","YD-YJ-03-D04","YD-YJ-03-D05"],["YD-YJ-04-D01","YD-YJ-04-D02","YD-YJ-04-D03","YD-YJ-04-D04"],["YD-YJ-05-D01","YD-YJ-05-D02","YD-YJ-05-D03","YD-YJ-05-D04"],["YD-CG-01-D01","YD-CG-01-D02","YD-CG-01-D03","YD-CG-01-D04","YD-CG-01-D05","YD-CG-01-D06"],["YD-CG-02-D01","YD-CG-02-D02","YD-CG-02-D03","YD-CG-02-D04","YD-CG-02-D05"],["YD-CG-03-D01","YD-CG-03-D02","YD-CG-03-D03","YD-CG-03-D04","YD-CG-03-D05"],["YD-CG-04-D01","YD-CG-04-D02","YD-CG-04-D03","YD-CG-04-D04"],["YD-CG-05-D01","YD-CG-05-D02","YD-CG-05-D03","YD-CG-05-D04"],["YD-CG-06-D01","YD-CG-06-D02","YD-CG-06-D03"],["YD-XL2-01-D01","YD-XL2-01-D02","YD-XL2-01-D03","YD-XL2-01-D04","YD-XL2-01-D05","YD-XL2-01-D06"],["YD-XL2-02-D01","YD-XL2-02-D02","YD-XL2-02-D03","YD-XL2-02-D04","YD-XL2-02-D05"],["YD-XL2-03-D01","YD-XL2-03-D02","YD-XL2-03-D03","YD-XL2-03-D04","YD-XL2-03-D05"],["YD-XL2-04-D01","YD-XL2-04-D02","YD-XL2-04-D03","YD-XL2-04-D04"],["YD-XL2-05-D01","YD-XL2-05-D02","YD-XL2-05-D03","YD-XL2-05-D04"]];
export function appendFormalPhysicalWorksites(host,{city,cityName,endpoint,active,industries,fetcher=globalThis.fetch.bind(globalThis)}){
 const doc=host.ownerDocument||document,make=(p,tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;p.append(n);return n},fmt=x=>Number.isSafeInteger(x)&&x>=0?x.toLocaleString('zh-CN'):'尚无权威记录';
 const details=make(host,'details');details.dataset.formalPhysicalWorksites='1';details.style.cssText='min-width:0;max-width:100%;overflow-wrap:anywhere';make(details,'summary','正式物理工位依据（不是空岗）');
 make(details,'p','核对现有正式单位与地图工作位置。每个位置只计一次，多种职业可能共用；不能当作招工、预算、已到岗。');
 const btn=make(details,'button','读取物理工位依据');btn.type='button';const status=make(details,'p','展开后读取');status.setAttribute('role','status');const select=make(make(details,'label','查看范围 '),'select');select.setAttribute('aria-label','物理工位统计范围');for(const [v,t]of [['all','全国'],['city',cityName]])make(select,'option',t).value=v;const report=make(details,'div');let token=0,packet=null;
 const valid=()=>active()&&details.open&&details.isConnected;
 function clear(){token++;packet=null;report.replaceChildren();btn.disabled=false;status.textContent='展开后读取'}
 const check=x=>x&&['actualUnits','verifiedPhysicalUnits','unverifiedPhysicalUnits','verifiedFloors','verifiedSites','registeredFrontSites','uniqueWorkstations'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)&&x.actualUnits===x.verifiedPhysicalUnits+x.unverifiedPhysicalUnits&&x.verifiedSites>=x.verifiedPhysicalUnits&&x.actualVacancies===null&&x.approvedPayrollBudget===null&&x.currentAttendance===null&&Array.isArray(x.baseRoleStationCompatibility)&&x.baseRoleStationCompatibility.length===5&&x.baseRoleStationCompatibility.every(k=>Number.isSafeInteger(k)&&k>=0&&k<=x.uniqueWorkstations);
 function matches(rows,total,expectedCity){return Array.isArray(rows)&&rows.length===12&&new Set(rows.map(r=>r.sector)).size===12&&rows.every(r=>Number.isInteger(r.sector)&&r.sector>=0&&r.sector<12&&r.city===expectedCity&&check(r))&&['actualUnits','verifiedPhysicalUnits','verifiedSites','uniqueWorkstations'].every(k=>rows.reduce((n,r)=>n+r[k],0)===total[k])}
 function render(){report.replaceChildren();if(!valid()||!packet)return;const a=select.value==='city'?packet.selectedCity:packet.all,rows=select.value==='city'?packet.selectedCitySectors:packet.sectors;make(report,'h4',select.value==='city'?cityName+' · 已核物理工位':'全国 · 已核物理工位');make(report,'p','实际单位 '+fmt(a.actualUnits)+' · 已核单位 '+fmt(a.verifiedPhysicalUnits)+' · 尚缺可信地块/工位依据 '+fmt(a.unverifiedPhysicalUnits)+' · 已核场址 '+fmt(a.verifiedSites)+' · 已登记商业分店场址 '+fmt(a.registeredFrontSites)+' · 已核工作楼层 '+fmt(a.verifiedFloors)+' · 唯一工作位置 '+fmt(a.uniqueWorkstations)+'。');const list=make(report,'ul');list.style.cssText='padding-inline-start:1.2rem;max-width:100%;overflow-wrap:anywhere';for(const row of rows)make(list,'li',(industries[row.sector]?.name??'行业 '+row.sector)+'：已核单位 '+fmt(row.verifiedPhysicalUnits)+'/'+fmt(row.actualUnits)+'，唯一工位 '+fmt(row.uniqueWorkstations)+'；五种基础岗位可兼容工位 '+row.baseRoleStationCompatibility.map(fmt).join(' / ')+'（不相加）');make(report,'p','空岗、实际出勤和获批工资预算仍未知；此处只读，不发岗位、不任用、不发薪。')}
 async function load(){if(!valid())return;clear();const id=token;btn.disabled=true;status.textContent='核对正式单位及现有地图工位…';try{const r=await fetcher(endpoint+'?feed=occupation-physical-worksites&city='+encodeURIComponent(city),{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}}),v=await r.json();if(id!==token||!valid())return;if(!r.ok||v?.domain!=='formal-physical-worksites-read-v1'||v.readOnly!==true||v.writes!==0||v.authorizesPay!==false||v.authorizesEmployment!==false||!check(v.all)||!check(v.selectedCity)||v.selectedCity.city!==city||!matches(v.sectors,v.all)||!matches(v.selectedCitySectors,v.selectedCity,city))throw Error('unverified');packet=v;status.textContent='正式处理版本 '+fmt(v.worldVersion)+' · 仅物理依据';render()}catch{if(id===token&&valid())status.textContent='正式工位资料暂不可核实；没有生成假空岗。'}finally{if(id===token)btn.disabled=false}}
 details.addEventListener('toggle',()=>{if(details.open)void load();else clear()});new MutationObserver(records=>{if(records.some(r=>r.oldValue!==null))clear()}).observe(details,{attributes:true,attributeOldValue:true,attributeFilter:['open']});btn.addEventListener('click',()=>void load());select.addEventListener('change',render);return {node:details,clear:()=>{clear();details.open=false}}
}

// A transfer can leave the viewer, city and firm index unchanged. Drop the
// private panel's cache key as soon as the current snapshot stops claiming
// ownership. The read endpoint still verifies the owner on each request.
export function workforceOwnerFirmKey(city,index,firm){
 return Number.isSafeInteger(index)&&index>=0&&firm?.mine===true&&firm.city===city?String(index):null;
}
export function appendFormalWorkforceCapacity(host,{city,cityName,endpoint,active,industries,firmKey=null,state={},fetcher=globalThis.fetch.bind(globalThis)}){
 const cacheKey=city+'|'+(firmKey??'');if(state.node&&state.key===cacheKey){if(state.node.parentNode!==host)host.append(state.node);return state.node;}state.clear?.();state.node?.remove?.();
 const doc=host.ownerDocument||document,make=(p,tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;p.append(n);return n},fmt=x=>Number.isSafeInteger(x)&&x>=0?x.toLocaleString('zh-CN'):'尚无权威记录';
 const details=make(host,'details');details.dataset.formalWorkforceCapacity='1';details.style.cssText='min-width:0;max-width:100%;overflow-wrap:anywhere';state.key=cacheKey;state.node=details;
 make(details,'summary','正式岗位容量与招聘进度');const box=make(details,'div');make(box,'p','统计已有单位、已核收据、候选和实际任职。旧槽位、招聘标志、存款和模型规划不能直接当作空岗或已发工资。');
 const select=make(make(box,'label','查看范围 '),'select');select.setAttribute('aria-label','正式岗位统计范围');for(const [value,t] of [['all','全国'],['city',cityName]]){const o=make(select,'option',t);o.value=value}
 const btn=make(box,'button','读取正式岗位数据');btn.type='button';const status=make(box,'p','展开后读取');status.setAttribute('role','status');const report=make(box,'div');let serial=0,packet=null;const valid=()=>active()&&details.open&&details.isConnected;
 function render(){report.replaceChildren();if(!valid()||!packet)return;const a=select.value==='city'?packet.selectedCity:packet.all,s=select.value==='city'?packet.selectedCitySectors:packet.sectors;if(!a||!Array.isArray(s)||s.length!==12)return;make(report,'h4',select.value==='city'?cityName+' · 正式单位':'全国 · 正式单位');
 make(report,'p','实际单位 '+fmt(a.units)+' · 营业 '+fmt(a.openUnits)+' · 招聘标志 '+fmt(a.advertisingUnits)+'；已设角色报价 '+fmt(a.configuredRoleQuotes)+'，旧NPC经济槽 '+fmt(a.legacySlotsObserved)+'，登记真人名册 '+fmt(a.verifiedHumanRosterRows)+'。');
 make(report,'p','有明确容量字段单位 '+fmt(a.explicitCapacityUnits)+' · 已核显式容量 '+fmt(a.explicitCapacityTotal)+' · 实际可用空岗 '+fmt(a.actualAvailableVacancies)+' · 正式工资预算 '+fmt(a.approvedPayrollBudget)+'。');
 make(report,'p','已有有效未来岗位收据 '+fmt(a.futureReceiptVerifiedPosts)+' · 已选待任用 '+fmt(a.pendingSelectedCandidates)+' · 收据关联实际任职 '+fmt(a.currentReceiptLinkedAppointments)+'；实际到岗 '+fmt(a.actualOnDuty)+'。');
 if(select.value==='all')make(report,'p','现有全国已核当前职业事件 '+fmt(a.recordedCurrentOccupationEvents)+'；这并非在岗、工资或所有人口就业统计。');
 make(report,'p','近一游戏日有已记贸易观察单位 '+fmt(a.recentObservedTradeUnits)+'；现有入口可继续核验的系统零售单位 '+fmt(a.reviewableEntryRetailUnits)+'，须独立场地、错峰、实际候选资格与授权；不是已发布的招聘岗位。');
 const list=make(report,'ul');list.style.cssText='padding-inline-start:1.2rem;max-width:100%;overflow-wrap:anywhere';for(const r of s)make(list,'li',(industries[r.sector]?.name??'行业 '+r.sector)+'：单位 '+fmt(r.units)+' / 营业 '+fmt(r.openUnits)+' / 招聘标志 '+fmt(r.advertisingUnits)+'；登记真人 '+fmt(r.verifiedHumanRosterRows)+'，旧槽 '+fmt(r.legacySlotsObserved)+'，未来收据 '+fmt(r.futureReceiptVerifiedPosts)+'，待任用 '+fmt(r.pendingSelectedCandidates)+'，实际任职收据 '+fmt(r.currentReceiptLinkedAppointments)+'；已核空岗 '+fmt(r.actualAvailableVacancies));
 make(report,'p','缺完整经营期间、真实服务需求、正式预算和工位证据时，数据保持未知。此读数不会创建岗位、任用或发薪。');
 }
 const physical=appendFormalPhysicalWorksites(box,{city,cityName,endpoint,active:valid,industries,fetcher});
 let forgetOwner=()=>{},ownerButton;
 function invalidate(){
  serial++;packet=null;btn.disabled=false;report.replaceChildren();status.textContent='展开后读取';forgetOwner();physical.clear()
 }
 state.clear=()=>{invalidate();details.open=false};
 function onCollapse(node,clear){
  new MutationObserver(records=>{
   if(records.some(r=>r.oldValue!==null))clear()
  }).observe(node,{attributes:true,attributeOldValue:true,attributeFilter:['open']})
 }
 onCollapse(details,invalidate);
 function matchesScope(rows,total,expectedCity){
  if(!Array.isArray(rows)||rows.length!==12||!Number.isSafeInteger(total?.units))return false;
  const sectors=new Set();
  let units=0;
  for(const row of rows){
   if(!Number.isInteger(row?.sector)||row.sector<0||row.sector>=12||sectors.has(row.sector)||
      row.city!==expectedCity||!Number.isSafeInteger(row.units)||row.units<0)return false;
   sectors.add(row.sector);units+=row.units;
  }
  return units===total.units;
 }
 async function load(){if(!valid())return;invalidate();const token=serial;btn.disabled=true;if(ownerButton)ownerButton.disabled=true;status.textContent='正在读取实际正式单位与岗位收据…';try{const r=await fetcher(endpoint+'?feed=occupation-workforce-capacity&city='+encodeURIComponent(city),{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}}),v=await r.json();if(token!==serial||!valid())return;if(!r.ok||v?.domain!=='formal-workforce-capacity-read-v1'||v?.readOnly!==true||v?.writes!==0||!v?.all||v?.selectedCity?.city!==city||!matchesScope(v.sectors,v.all)||!matchesScope(v.selectedCitySectors,v.selectedCity,city))throw Error('unverified');packet=v;status.textContent='正式处理版本 '+fmt(v.worldVersion)+' · 仅只读统计';render()}catch{if(token===serial&&valid())status.textContent='正式岗位资料暂不可核实；未用模型虚构空岗。'}finally{if(token===serial){btn.disabled=false;if(ownerButton)ownerButton.disabled=false}}}
 details.addEventListener('toggle',()=>{if(details.open){if(packet){render()}else void load()}else invalidate()});btn.addEventListener('click',()=>void load());select.addEventListener('change',render);
 if(firmKey!==null){const own=make(box,'details');make(own,'summary','本人经营单位核验（必须是经营者）');const ob=make(own,'button','读取当前单位');ob.type='button';const output=make(own,'p','未读取');ownerButton=ob;let pending=false,ownerSerial=0;
  forgetOwner=()=>{ownerSerial++;pending=false;ob.disabled=btn.disabled;output.textContent='未读取'};
  onCollapse(own,forgetOwner);
  ob.addEventListener('click',async()=>{
   if(pending||!own.open||!valid()||btn.disabled)return;
   const request=++ownerSerial,current=()=>request===ownerSerial&&own.open&&valid();
   pending=true;ob.disabled=true;output.textContent='正在验证本单位权属…';try{const r=await fetcher(endpoint+'?feed=occupation-workforce-capacity&firm='+encodeURIComponent(firmKey),{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}}),v=await r.json(),o=v?.ownUnit;if(!current())return;if(!r.ok||v?.writes!==0||o?.source!=='same-owner-current-firm-observation'||o.firmKey!==firmKey)throw Error('owner');output.textContent='当前本单位 · 现有登记员工 '+fmt(o.verifiedStaffRows)+'，有效未来岗位收据 '+fmt(o.futureReceiptVerifiedPosts)+'，待任用 '+fmt(o.pendingSelectedCandidates)+'，已核空岗 '+fmt(o.actualAvailableVacancies)+'；资金报价覆盖不代表批准工资。'}catch{if(current())output.textContent='当前账号没有该单位的已核权属，或正式资料暂不可读。'}finally{if(request===ownerSerial){pending=false;ob.disabled=false}}})}
 return details;
}

export function appendFormalInitialIncome(host,{city,cityName,endpoint,active,fetcher=globalThis.fetch.bind(globalThis)}){
 const doc=host.ownerDocument||document,make=(p,tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;p.append(n);return n},fmt=n=>Number.isFinite(n)&&n>=0?n.toLocaleString('zh-CN',{maximumFractionDigits:2}):'未知',pct=n=>Number.isFinite(n)&&n>=0?(n*100).toFixed(2)+'%':'未知';
 const details=make(host,'details');details.dataset.formalInitialIncome='1';details.style.cssText='max-width:100%;min-width:0;overflow-wrap:anywhere';make(details,'summary','全国收入分组与贫富差距');const box=make(details,'div');
 make(box,'p','波兰2025参照的初始收入模型：使用历史人口与整户城乡方案。不是实际工资、钱包、已就业或资产统计。');
 const select=make(make(box,'label','范围 '),'select');select.setAttribute('aria-label','收入分组范围');const option=(s,value,label)=>{const o=make(s,'option',label);o.value=value};option(select,'national','全国');option(select,'city',cityName+' · 全市');for(const district of _incomeDistricts[city]||[])option(select,district,district);
 const area=make(make(box,'label',' 城乡 '),'select');area.setAttribute('aria-label','收入城乡范围');for(const [v,l] of [['all','全部'],['urban','城市'],['rural','农村']])option(area,v,l);
 const btn=make(box,'button','读取收入分组');btn.type='button';const status=make(box,'p','展开后读取');status.setAttribute('role','status');const report=make(box,'div');let serial=0;
 const valid=()=>active()&&details.open&&details.isConnected;
 async function load(){const id=++serial;if(!valid())return;btn.disabled=true;report.replaceChildren();status.textContent='正在核实全国收入模型来源…';const q=new URLSearchParams({feed:'occupation-initial-income',area:area.value});if(select.value==='city')q.set('city',String(city));else if(select.value!=='national')q.set('district',select.value);
 try{const r=await fetcher(endpoint+'?'+q.toString(),{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}}),v=await r.json();if(id!==serial||!valid())return;const a=v?.aggregate,k=v?.nationalCalibration,query=v?.query;
 if(!r.ok||v?.domain!=='world63-c38-initial-income-v1'||v?.model!==true||v?.writes!==0||v?.coverage?.formalIncome!==null||!a||a.groups?.length!==6||!Number.isFinite(k?.gini)||query?.area!==area.value||(select.value==='city'?query.city!==city:select.value==='national'?query.city!==undefined||query.district!==undefined:query.district!==select.value))throw Error('unverified');
 if(a.groups.reduce((s,x)=>s+x.people,0)!==a.people||a.groups.reduce((s,x)=>s+x.households,0)!==a.households||a.singleHouseholds+a.multiHouseholds!==a.households)throw Error('conservation');
 status.textContent='已核实初始收入模型 · 非真实收入流水';make(report,'h4',select.options[select.selectedIndex].text+' · '+area.options[area.selectedIndex].text);make(report,'p','人口 '+fmt(a.people)+' · 家庭 '+fmt(a.households)+' 户（单人户 '+fmt(a.singleHouseholds)+'，多人户 '+fmt(a.multiHouseholds)+'）');
 make(report,'p','全国人加权基尼 '+k.gini.toFixed(3)+' · S80/S20 '+k.s80s20.toFixed(2)+' · 相对贫困率 '+pct(k.poverty));make(report,'p','全国等价收入中位数 '+fmt(k.median)+' 联邦币/游戏月；本范围等价收入平均 '+fmt(a.meanEquivalent)+'，家庭月收入平均 '+fmt(a.meanHousehold)+'，人均 '+fmt(a.meanPerCapita)+' 联邦币。');const list=make(report,'ul');list.style.cssText='padding-inline-start:1.2rem;max-width:100%;overflow-wrap:anywhere';for(const g of a.groups)make(list,'li',g.name+'：'+fmt(g.people)+' 人（'+pct(g.populationShare)+'），'+fmt(g.households)+' 户（单人 '+fmt(g.singleHouseholds)+'／多人 '+fmt(g.multiHouseholds)+'），模型家庭月收入均值 '+fmt(g.meanHousehold)+'，月租参考 '+fmt(g.meanAffordableRent)+' 联邦币');
 make(report,'p','历史工作年龄 '+fmt(a.workingAge)+' · 历史档案就业 '+fmt(a.historicalEmployed)+' · 历史工作年龄未就业 '+fmt(a.historicalAdultNotEmployed)+' · 65岁以上 '+fmt(a.retired)+' · 未成年 '+fmt(a.minor)+'。历史未就业并非当前失业。');
 make(report,'p','真实正式家庭收入、失业率和财富分布：尚无完整权威记录。住房参考月租不构成实际支付能力或交易授权。');
 }catch{if(id===serial&&valid())status.textContent='资料暂不可核实，未用虚构收入替代。'}finally{if(id===serial)btn.disabled=false}}
 details.addEventListener('toggle',()=>{if(details.open)void load();else{serial++;report.replaceChildren();btn.disabled=false}});btn.addEventListener('click',()=>void load());select.addEventListener('change',()=>void load());area.addEventListener('change',()=>void load());return details;
}

function appendFormalEconomicPressure(host,{city,cityName,endpoint,active,industries,fetcher=globalThis.fetch.bind(globalThis)}){
 const make=(p,tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;p.append(n);return n};
 const detail=make(host,'details');detail.dataset.formalEconomicPressure='1';
 make(detail,'summary','全国人口与本城经济供需');const box=make(detail,'div');
 make(box,'p','只读规划：历史名册、正式准入人口和当前单位库存分别列示，不代表实际就职、购买、发薪或承诺供货。');
 const label=make(box,'label','假设每人每周期消费普通餐份数 '),select=make(label,'select');select.setAttribute('aria-label','假设每人普通餐份数');
 for(let i=0;i<=3;i++){const o=make(select,'option',String(i));o.value=String(i);o.selected=i===1}
 const btn=make(box,'button','读取最新正式库存');btn.type='button';const status=make(box,'p','展开后读取');status.setAttribute('role','status');const report=make(box,'div');
 let token=0;
 const fmt=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString('zh-CN'):'尚无权威记录';
 const date=n=>Number.isSafeInteger(n)?new Date(n).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}):'未知';
 const line=(p,t,n)=>make(p,'p',t+'：'+fmt(n));
 async function load(){
  const seq=++token;report.replaceChildren();if(!active()||!detail.open||!detail.isConnected)return;
  btn.disabled=true;status.textContent='正在读取实际正式资源…';
  try{
   const r=await fetcher(endpoint+'?feed=occupation-economic-pressure&city='+encodeURIComponent(city)+'&units='+encodeURIComponent(select.value),{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}});
   const v=await r.json();
   if(seq!==token||!active()||!detail.open||!detail.isConnected)return;
   if(!r.ok||!v?.ok||v.source!=='official-economic-planning-read-v1'||v.city!==city||!v.planningOnly||v.writes!==0||v.nationalScenario?.cohortsOverlap!==true||!Array.isArray(v.selectedCity?.actualUnits)||v.selectedCity.actualUnits.length!==12)throw Error('unverified');
   status.textContent='正式处理版本 '+fmt(v.worldVersion)+' · '+date(v.processedWorldMs);
   make(report,'h4','人口来源（全国）');
   line(report,'历史来源人口',v.history.population);line(report,'历史名册合资格人数，不代表当前登记',v.history.historicalEligible);
   const admission=v.admitted,cityRange=v.selectedCity.admissionRange;
   if(!Number.isSafeInteger(admission?.registeredRangePopulation)||admission.registeredRangePopulation!==admission.firstBatchPopulation+admission.appendRangePopulation||admission.population!==admission.activeRangePopulation||!cityRange||cityRange.activeRangePopulation!==v.selectedCity.admittedPopulation)throw Error('unverified unified range');
   line(report,'全国正式准入总范围（含保留）',admission.registeredRangePopulation);
   line(report,'其中原首批范围',admission.firstBatchPopulation);line(report,'其中追加正式范围',admission.appendRangePopulation);
   line(report,'当前允许新物化范围',admission.activeRangePopulation);line(report,'原首批实际物化',admission.firstRangeMaterializedRows);line(report,'新增范围实际物化',admission.appendMaterializedRows);
   make(report,'p','历史范围和正式准入范围重叠，不能相加。准入并不证明实际存活、任职或消费。'+(admission.appendRevoked?'追加范围已暂停新物化，历史身份和已有状态仍保留。':''));
   make(report,'small','原首批源年龄快照：'+date(admission.firstBatchAgeSnapshot?.asOfWorldMs)+'，仅限原首批；全国当前年龄与实际存活未知。');
   const nationwide=make(report,'details');make(nationwide,'summary','全国12行业现有单位与库存');const nationalList=make(nationwide,'ul');for(const row of v.actualIndustryCapacity||[])make(nationalList,'li',(industries[row.sector]?.name??'行业 '+row.sector)+' · 单位 '+fmt(row.units)+' · 营业 '+fmt(row.openUnits)+' · 库存 '+fmt(row.openStock));
   make(report,'h4',cityName+' · 源人口与实际供应');
   line(report,'本城历史人口',v.selectedCity.population);line(report,'本城正式准入总范围（含保留）',cityRange.registeredRangePopulation);line(report,'本城原首批',cityRange.firstBatchPopulation);line(report,'本城追加范围',cityRange.appendRangePopulation);line(report,'本城当前允许新物化范围',cityRange.activeRangePopulation);line(report,'本城实际物化（首批及追加）',cityRange.firstRangeMaterializedRows+cityRange.appendMaterializedRows);
   const ageNames=['0–5岁','6–11岁','12–14岁','15–17岁','18–22岁','23–59岁','60岁以上'];
   make(report,'small','本城历史档案年龄（'+date(v.selectedCityHistoricalAgeBands?.asOfWorldMs)+'），不是当前年龄。');
   const ages=make(report,'ul');(v.selectedCityHistoricalAgeBands?.bands||[]).slice(0,7).forEach((n,i)=>make(ages,'li',ageNames[i]+' '+fmt(n)));
   const districts=make(report,'details');make(districts,'summary','本城分区正式准入与物化');const districtList=make(districts,'ul');
   for(const row of v.selectedCityDistrictRanges||[])make(districtList,'li',row.originDistrict+' · 正式范围 '+fmt(row.registeredRangePopulation)+'（首批 '+fmt(row.firstBatchPopulation)+'、追加 '+fmt(row.appendRangePopulation)+'）· 当前开放 '+fmt(row.activeRangePopulation)+' · 实际物化 '+fmt(row.firstRangeMaterializedRows+row.appendMaterializedRows));
   const list=make(report,'ul');for(const row of v.selectedCity.actualUnits){let name=industries[row.sector]?.name??industries[row.sector]?.title??'行业 '+row.sector;make(list,'li',name+' · 已有单位 '+fmt(row.units)+' · 营业 '+fmt(row.openUnits)+' · 开放库存 '+fmt(row.openStock)+' · 招聘中的单位 '+fmt(row.hiringUnits)+'（不等于空缺岗位）')}
   make(report,'h4','情景推演（不是实际需求或交易）');
   const c=v.selectedCity.scenarios.currentAdmitted,n=v.nationalScenario;
   line(report,'全国当前开放范围假设消费量',n.admittedMeals);line(report,'全国原首批假设消费量',n.firstBatchMeals);line(report,'全国当前开放追加范围假设消费量',n.activeAppendMeals);
   line(report,'本城当前开放范围假设消费量',c.mealDemandUnits);line(report,'本城当前正式总范围（含保留）假设消费量',v.selectedCity.scenarios.registeredRange?.mealDemandUnits);
   line(report,'本城现有营养餐库存',c.mealStockFloor);line(report,'本城当前开放范围情景缺口',c.unmetScenarioMeals);
   line(report,'本城原首批情景缺口',v.selectedCity.scenarios.firstBatch?.unmetScenarioMeals);line(report,'本城追加开放范围情景缺口',v.selectedCity.scenarios.activeAppend?.unmetScenarioMeals);
   make(report,'small','各情景均单独与相同的真实库存比较，缺口不能相加；未预留库存，也不是实际销量。');
   const trades=v.recordedTradeEvidence;
   if(trades?.scope==='existing-committed-actor-trade-receipts-since-epoch-v1'&&trades.currency==='联邦币'){
    make(report,'h4','实际已提交交易凭证（有限口径，自现行世界纪元）');
    for(const [kind,label] of [['shop-purchase','普通商店购买'],['market-purchase','菜场购买'],['farm-seed-purchase','农场种苗购买'],['farm-delivery-sale','农场作物收购']]){
     const all=trades.national?.[kind],local=trades.selectedCity?.[kind];if(!all||!local)continue;
     make(report,'p',label+'：全国 '+fmt(all.receipts)+' 笔 · '+fmt(all.amount)+' 联邦币；本城 '+fmt(local.receipts)+' 笔 · '+fmt(local.amount)+' 联邦币');
    }
    make(report,'small','仅包含已提交且金额核对一致的这四类角色请求凭证；不包含所有NPC内部交易，也不证明实际消费、企业总销量、利润。');
   }
   make(report,'p','全国实际空缺、在职人数、可承诺工资预算、实际购买力、全量销售与消费：尚无权威统计。未创建岗位、发放工资、预留库存或产生交易。');
  }catch{if(seq===token&&active()&&detail.open&&detail.isConnected)status.textContent='正式人口或库存资料暂不可核实，未用虚构数据替代。';}
  finally{if(seq===token)btn.disabled=false;}
 }
 detail.addEventListener('toggle',()=>{if(detail.open)void load();else{token++;btn.disabled=false;report.replaceChildren()}});
 btn.addEventListener('click',()=>void load());select.addEventListener('change',()=>void load());
 return detail;
}

function districtSupplyNote({data,previous,scope,city,firm,crew,scene,traffic,now,towns,record}){
 const natural=n=>Number.isSafeInteger(n)&&n>=0;
 const key=v=>typeof v==='string'&&v.length>0&&v.length<=160;
 const actor=data?.me;
 if(!actor||typeof actor!=='object'||Array.isArray(actor)||actor.deceased||actor.lifeStatus==='deceased'||actor.incident?.stage==='dead')return null;
 const legacy=previous?.generation===1&&previous.cid===undefined&&actor.cid===undefined&&!('cid' in actor)&&
  (!('generation' in actor)||actor.generation===1);
 if(!data||data.formal===false||data.simulationOnly||data.synthetic||data.readOnly!==true||data.preview!==false||data.paused!==false||
    data.trafficClock?.paused!==false||!natural(data.worldVersion)||data.worldVersion===0||
    !natural(data.tick)||data!==previous?.snapshot||scope!==previous.scope||scope!==data.visualReturnScope||
    typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||!legacy&&(actor.cid!==previous.cid||!key(previous.cid)||!previous.cid.trim())||
    !natural(previous.generation)||previous.generation===0||
    (actor.generation??data.life?.generation)!==previous.generation||data.life?.generation!=null&&data.life.generation!==previous.generation||
    previous.city!==city||previous.crew!==crew||previous.scene!==scene||previous.traffic!==traffic||
    !Number.isFinite(now)||!Number.isFinite(previous.at)||now<previous.at||now-previous.at>30000||
    !natural(city)||city>=63||firm!==city*12+6||!Array.isArray(data.firms))return null;
 // A fresh result may be captured for the local card. Human navigation
 // can take longer than 750 ms. Never infer new facts from an older GET.
 const explain=message=>{
  if(now-previous.at<=750)return message;
  if(record?.overview!==previous||record.tick!==data.tick||record.version!==data.worldVersion||record.message!==message)return null;
  return '第 '+data.tick+' 班记录 · '+message;
 };
 const bakery=data.firms[firm];
 if(bakery?.sector!==6||bakery.city!==city||bakery.open!==true||bakery.sealed||!natural(bakery.stock))return null;
 const primary=(id,sector)=>{
  const f=data.firms[id];
  return natural(id)&&natural(f?.city)&&f.city<63&&id===f.city*12+sector&&f.sector===sector?f:null;
 };
 const receipts=q=>q?.formal===true&&q.transportEvidence==='existing-timed-freight'&&q.vehicleRouteVerified===false;
 const order=bakery.freight;
 const received=bakery.formalBatchFreight;
 const row=!order&&receipts(received)&&Array.isArray(received.received)&&received.received.length<=32?
  received.received.at(-1):null;
 const sourceId=order?order.source:row?.sourceFirmId;
 const source=primary(sourceId,7);
 if(!source||source.city===city||!key(towns?.[source.city]))return null;
 const origin=towns[source.city];
 // Use the source recorded on the dispatch even if a later contract changed.
 if(order){
  const carrier=primary(order.carrier,8);
  if(!carrier||![city,source.city].includes(carrier.city)||typeof order.delayed!=='boolean'||
     !natural(order.due)||order.due<=data.tick)return null;
  if(order.formalBatch==null)return explain('本批面粉从'+origin+'发出，到货后还需加工才能补充营养餐库存。');
 }
 const tag=order?.formalBatch??row;
 const history=source.formalBatchFreight;
 if(!key(tag?.lotId)||!receipts(history)||!Array.isArray(history.supplied)||history.supplied.length>32)return null;
 const matched=history.supplied.filter(x=>x?.lotId===tag.lotId&&x.buyerFirmId===firm&&
   (order?'freight:'+firm+':'+x.dispatchTick+':'+tag.lotId===tag.transferId:x.arrivalTick===row.arrivedTick));
 if(matched.length!==1)return null;
 const proof=matched[0];
 if(proof.quantity!==1||proof.vehicleRouteVerified!==false||!natural(proof.dispatchTick)||proof.dispatchTick>data.tick)return null;
 if(order){
  if(tag.schema!=='world63-formal-batch-freight-v1'||tag.sourceFirmId!==sourceId||tag.buyerFirmId!==firm||
     tag.quantity!==1||proof.status!=='in-transit'||proof.arrivalTick!==null)return null;
  return explain('本批已检面粉从'+origin+'发出，到货后还需加工才能补充营养餐库存。');
 }
 if(row.vehicleRouteVerified!==false||!natural(row.arrivedTick)||row.arrivedTick<=proof.dispatchTick||
    row.arrivedTick>data.tick||!natural(bakery.received)||bakery.received===0)return null;
 const result=row.status==='received'&&proof.status==='arrived'&&natural(bakery.material)&&bakery.material>0?
  '尚待加工':row.status==='consumed'&&proof.status==='consumed'?'已投入加工':null;
 return result?explain(origin+'的已检面粉于第 '+row.arrivedTick+' 班到货，'+result+'。'):null;
}

export function world63RecentOverviewCanWait(v){
 // This only reorders a not-yet-sent optional read. It never cancels an
 // active read or gives an action a new permission.
 return v.owner===true&&v.readOnly===false&&v.open===true&&v.visible===true&&
  !v.rejected&&!v.busy&&!v.uncertain&&!v.wakePending&&!v.asleep&&v.clockReady===true&&
  (v.tab===0||v.tab===6)&&v.snapshot===v.previous?.snapshot&&
  v.previous?.scope===v.scope&&typeof v.scope==='string'&&/^[a-f0-9]{64}$/.test(v.scope)&&
  Number.isSafeInteger(v.snapshot?.worldVersion)&&v.snapshot.worldVersion>0&&
  Number.isSafeInteger(v.generation)&&v.generation>0&&v.generation===v.previous.generation&&
  v.snapshot?.paused===false&&v.snapshot?.trafficClock?.paused===false&&
  v.snapshot?.visualReturnScope===v.scope&&v.snapshot?.me&&typeof v.snapshot.me.cid==='string'&&
  !!v.snapshot.me.cid.trim()&&v.snapshot.me.cid===v.previous.cid&&!v.snapshot.me.incident&&
  !v.snapshot.me.deceased&&!v.snapshot.me.work&&!v.snapshot.me.assignment&&!v.snapshot.me.tram&&
  !v.snapshot.me.caravan&&!v.snapshot.me.effort?.running&&
  v.previous.city===v.city&&v.previous.crew===v.crew&&v.previous.scene===v.scene&&v.previous.traffic===v.traffic&&
  Number.isFinite(v.now)&&Number.isFinite(v.previous.at)&&v.now>=v.previous.at&&v.now-v.previous.at<=750;
}
export function createWorld63OverviewGrace({canWait,active,busy,refresh,schedule=setTimeout,cancel=clearTimeout}){
 let ticket=null;
 const clear=()=>{if(ticket)cancel(ticket.timer);ticket=null;};
 function flush(){
  if(!ticket?.due)return;
  if(!active()){clear();return;}
  if(busy())return; // preserve original command/wake priority; next finally tries again
  clear();refresh();
 }
 function request(){
  if(!canWait()){clear();refresh();return false;}
  if(ticket)return true; // don't extend the deadline on repeated opens
  const q={due:false,timer:null};ticket=q;
  q.timer=schedule(()=>{if(ticket===q){q.due=true;flush();}},250);
  return true;
 }
 return Object.freeze({request,flush,clear});
}
export function createWorld63VolunteerPending({current}){
 const rows=new Map();
 const paint=(row,stage)=>{
  const c=row.control;
  if(!c?.button?.isConnected||!c.note?.isConnected||!current(row.scope))return;
  const text=stage==='queued'?'同步队列繁忙，尚未发起本次操作。请勿重复点击。':stage==='sent'?'请求已发起，正在等待游戏确认。':'';
  c.note.textContent=text;c.note.hidden=!text;
  c.button.disabled=!!text||c.disabled;
  c.button.setAttribute('aria-busy',String(!!text));
 };
 function existing(key){
  const row=rows.get(key);
  if(row&&!current(row.scope)){rows.delete(key);return null;}
  return row??null;
 }
 function attach(key,control){
  const row=existing(key);
  if(row){row.control=control;paint(row,row.stage);}
 }
 function begin(key,command,scope,control){
  if(existing(key)||!current(scope))return null;
  const row={key,command,scope,control,stage:'queued'};rows.set(key,row);paint(row,'queued');return row;
 }
 function sent(command){
  for(const row of rows.values())if(row.command===command&&current(row.scope)){row.stage='sent';paint(row,row.stage);}
 }
 function finish(row){
  if(!row||rows.get(row.key)!==row)return;
  rows.delete(row.key);paint(row,'');
 }
 return Object.freeze({attach,begin,sent,finish});
}

// The existing player recruitment owner uses the actual firm index and a
// configured role. A model unit/slot, NPC plan, hiring sign or projected wage
// budget is not a confirmed appointment. Recommendations never submit apply.
export function recruitmentHousingCity(snapshot){
 const me=snapshot?.me;
 if(!me||snapshot.preview!==false)return null;
 const read=q=>Number.isSafeInteger(q?.unit)&&q.unit>=0&&wards[q.unit]?.city===q.city&&towns[q.city]?q.city:null;
 const title=me.homeTitle?read(me.homeTitle):null;
 if(me.homeTitle&&title===null)return null;
 if(me.lease){
  const clock=homeLeaseTiming(snapshot);
  if(!clock)return null;
  if(clock.active){
   const lease=read(me.lease);
   return lease===null||me.homeTitle&&me.lease.unit!==me.homeTitle.unit?null:lease;
  }
 }
 return title;
}
// This is an advisory view of the exact original apply/qualification guards.
// The original owner must still authorize the actual manually chosen command.
export function originalAppointmentAvailability(firm,index,role,me){
 const j=jobAt(firm,role);
 if(!j||!Number.isSafeInteger(j.requires)||j.requires<=0)return null;
 if(!me||me.firm===undefined)return {eligible:false,known:false,condition:'当前任职单位待核实'};
 if(me.firm!==index)return {eligible:false,known:true,condition:'本单位内部任命，须先在本单位任职并积累履历'};
 if(!me.xp||typeof me.xp!=='object'||Array.isArray(me.xp))return {eligible:false,known:false,condition:'原本单位履历待核实'};
 const experience=Object.hasOwn(me.xp,index)?me.xp[index]:0,training=me.training&&Object.hasOwn(me.training,index)?me.training[index]:0;
 if(!Number.isSafeInteger(experience)||experience<0||!Number.isSafeInteger(training)||training<0||
    !Number.isSafeInteger(experience+training)||!Number.isFinite(firm.reputation))
  return {eligible:false,known:false,condition:'任命履历或单位信誉待核实'};
 if(experience+training<j.requires)return {eligible:false,known:true,
  condition:'本单位履历 '+(experience+training)+' / '+j.requires+' 班，尚未满足任命条件'};
 if(firm.reputation<50)return {eligible:false,known:true,condition:'单位信誉 '+firm.reputation+'，任命要求至少50'};
 return {eligible:true,known:true,condition:'当前已同步本单位履历及信誉初筛通过，仍须原任命审查'};
}
export function originalExamAvailability(snapshot,index,role){
 const me=snapshot?.me;
 if(!me)return {eligible:false,known:false,refresh:true,condition:'当前考核记录待核实'};
 if(me.exam)return {eligible:false,known:true,refresh:false,condition:'先完成原在途考核'};
 const retry=me.retry?.[index+'-'+role];
 if(retry===undefined)return {eligible:true,known:true,refresh:false,condition:''};
 if(!Number.isSafeInteger(retry)||retry<0||!Number.isSafeInteger(snapshot.now)||snapshot.now<0)
  return {eligible:false,known:false,refresh:true,condition:'原补考时间待正式世界同步'};
 if(retry>snapshot.now)return {eligible:false,known:true,refresh:true,
  condition:'截至同步补考还需 '+Math.ceil((retry-snapshot.now)/60000)+' 游戏分钟，刷新后核对'};
 return {eligible:true,known:true,refresh:false,condition:''};
}
const jobChoiceOrder={direct:0,appointment:1,exam:2,blocked:3,unknown:4,current:5};
export function formalRecruitmentChoices(snapshot,{city=null,sort='conditions'}={}){
 const me=snapshot?.me,firms=snapshot?.firms;
 if(!me||snapshot.preview!==false||!Array.isArray(firms)||city!==null&&(!Number.isSafeInteger(city)||!towns[city]))return [];
 const home=recruitmentHousingCity(snapshot),rows=[];
 const busy=!!(snapshot.paused||me.work||me.assignment||me.incident||me.suspended||me.review?.length);
 firms.forEach((firm,index)=>{
  if(!firm||!Number.isSafeInteger(firm.city)||!towns[firm.city]||city!==null&&firm.city!==city||
     firm.open!==true||firm.hiring!==true||firm.sealed||!Number.isSafeInteger(firm.sector)||!industries[firm.sector])return;
  const jobs=industries[firm.sector].jobs;
  const staffKnown=Array.isArray(firm.staff)&&firm.staff.every(role=>Number.isSafeInteger(role)&&role>=0&&role<jobs.length);
  const relation=home===null?null:home===firm.city?'same-city':'other-city';
  jobs.forEach((_,role)=>{
   const job=jobAt(firm,role);if(!job)return;
   const pay=Number.isSafeInteger(job.pay)&&job.pay>0?job.pay:null;
   const mine=me.firm===index&&me.role===role;
   let status='unknown',condition='当前公示条件待核实';
   if(mine){status='current';condition='当前任职'}
   else if(!staffKnown){condition='原岗位任职情况待核实'}
   else if(firm.staff.includes(role)){status='blocked';condition='原岗位已有任职'}
   else if(busy){status='blocked';condition='先完成本人当前班次、事件或审查'}
   else if(job.requires>0){
    const q=originalAppointmentAvailability(firm,index,role,me);
    if(q){status=q.eligible?'appointment':q.known?'blocked':'unknown';condition=q.condition}
   }else if(job.requires===0){
    let rule;try{rule=requirements(firm,role,me)}catch{}
    if(rule&&Number.isSafeInteger(rule.pass)&&rule.pass>=0){
     if(rule.pass>0&&!me.certificates?.[index+'-'+role]){
      const q=originalExamAvailability(snapshot,index,role);
      if(!q.eligible){status=q.known?'blocked':'unknown';condition=q.condition}
      else{status='exam';condition='须通过原岗位考核（答对 '+rule.pass+' / '+rule.questions+' 题）'}
     }else{status='direct';condition='当前公示条件初筛可直接应聘'}
    }
   }
   rows.push({firm:index,role,city:firm.city,sector:firm.sector,name:firm.name,title:job.title,pay,status,condition,
    housingRelation:relation,commuteMinutes:null});
  });
 });
 const conditions=(a,b)=>jobChoiceOrder[a.status]-jobChoiceOrder[b.status];
 const wages=(a,b)=>a.pay===null?b.pay===null?0:1:b.pay===null?-1:b.pay-a.pay;
 const housing=(a,b)=>Number(b.housingRelation==='same-city')-Number(a.housingRelation==='same-city')||
  Number(a.housingRelation===null)-Number(b.housingRelation===null);
 return rows.sort((a,b)=>(sort==='pay'?wages(a,b)||conditions(a,b)||housing(a,b):
  sort==='housing'?housing(a,b)||conditions(a,b)||wages(a,b):conditions(a,b)||wages(a,b)||housing(a,b))||
  a.firm-b.firm||a.role-b.role);
}
export function renderRecruitmentChoiceRows(host,rows,{el,button,openChoice}){
 for(const q of rows){
  const row=el(host,'article');
  el(row,'strong',towns[q.city]+' · '+q.name+' · '+q.title);
  const pay=q.pay===null?'每班报价待核实':q.pay+' 联邦币/班（公示报价）';
  const relation=q.housingRelation==='same-city'?'与登记住房同城':q.housingRelation==='other-city'?'与登记住房异城':'登记住房所在城市待核实';
  el(row,'p',pay+' · '+q.condition+' · '+relation+'；实际通勤耗时待核实。');
  button(row,'查看原岗位',()=>openChoice(q));
 }
}

export function connect(travel,clear,syncMap,online,dispatchCar,cab,resumeOuting,localCity,follow,unitAt){
 const dialog=document.querySelector('#society'),body=dialog.querySelector('section');
 const status=dialog.querySelector('output'),notice=dialog.querySelector('footer');
 const citySelect=dialog.querySelector('select'),tabs=dialog.querySelector('nav');
 const workforceCapacityReadState={};
 dialog.addEventListener('close',()=>workforceCapacityReadState.clear?.());
 let occupationPacket=null, occupationOpenKey=null, loadOccupation=null;
 const jobChoiceState={open:false,area:'city',sort:'conditions',page:0};
 function appendCurrentJobChoices(host){
  if(!world63OwnerPlay||world63ReadOnly||data?.preview!==false||sessionRejected||!data?.me)return;
  const snapshot=data,selectedCity=city,ticket=volunteerScope();
  if(snapshot.visualReturnScope!==ticket.scope||!volunteerCurrent(ticket))return;
  const group=el(host,'details');group.dataset.currentRecruitmentChoices='1';
  el(group,'summary','按工资、条件与登记住房比较现有岗位');
  group.open=jobChoiceState.open;
  // A read-only list can render from the accepted snapshot during a normal
  // foreground refresh; choosing a different original view still waits.
  const current=()=>group.isConnected&&group.open&&tab===1&&city===selectedCity&&data===snapshot&&volunteerCurrent(ticket);
  const canOpen=()=>current()&&!busy&&!visualReturnPending&&!sceneWakePending&&!sceneAsleep;
  el(group,'p','只比较已同步的实际单位原岗位入口。每班公示报价不等于承诺发薪；招聘标志不等于全国正式空缺数。住房同城不代表实测通勤，实际路程与耗时未核实。点击只查看原岗位，由你选择是否应聘。');
  const area=el(group,'select');area.setAttribute('aria-label','岗位推荐范围');
  for(const [value,text] of [['city','当前城市'],['all','全国已有单位']])el(area,'option',text).value=value;
  area.value=jobChoiceState.area;
  const sorting=el(group,'select');sorting.setAttribute('aria-label','岗位比较顺序');
  for(const [value,text] of [['conditions','公示条件优先，再按工资'],['pay','每班报价从高到低'],['housing','登记住房同城优先（非通勤时长）']])el(sorting,'option',text).value=value;
  sorting.value=jobChoiceState.sort;
  const list=el(group,'div'),page=el(group,'p'),paging=el(group,'div');
  let ranked=null,rankKey=null;
  function draw(){
   if(!current())return;
   list.replaceChildren();paging.replaceChildren();
   const key=jobChoiceState.area+':'+jobChoiceState.sort;
   if(!ranked||rankKey!==key){rankKey=key;ranked=formalRecruitmentChoices(snapshot,
    {city:jobChoiceState.area==='city'?selectedCity:null,sort:jobChoiceState.sort})}
   const rows=ranked,size=8,last=Math.max(0,Math.ceil(rows.length/size)-1);
   jobChoiceState.page=Math.min(jobChoiceState.page,last);
   page.textContent=rows.length?(jobChoiceState.page+1)+' / '+(last+1)+' 页 · '+rows.length+' 个原岗位入口（含暂不可申请）':'当前范围无已同步招聘单位岗位入口。';
   renderRecruitmentChoiceRows(list,rows.slice(jobChoiceState.page*size,(jobChoiceState.page+1)*size),{el,button,openChoice:q=>{
    if(!canOpen()){if(current())notice.textContent='招聘状态仍在同步，请稍候在当前推荐页重新选择。';return}
    const f=snapshot.firms[q.firm],job=jobAt(f,q.role);
    if(!f||f.city!==q.city||f.sector!==q.sector||job?.title!==q.title||!industries[f.sector])return;
    at(f);show(1);
    body.querySelector('[data-recruitment-role="'+q.role+'"]')?.scrollIntoView?.({block:'start'});
   }});
   button(paging,'上一页',()=>{if(current()){jobChoiceState.page--;draw()}},jobChoiceState.page===0);
   button(paging,'下一页',()=>{if(current()){jobChoiceState.page++;draw()}},jobChoiceState.page>=last);
  }
  area.onchange=()=>{if(current()){jobChoiceState.area=area.value;jobChoiceState.page=0;draw()}};
  sorting.onchange=()=>{if(current()){jobChoiceState.sort=sorting.value;jobChoiceState.page=0;draw()}};
  group.ontoggle=()=>{if(group.isConnected){jobChoiceState.open=group.open;if(group.open)draw()}};
  if(group.open)draw();
 }

 const popPilotQuery=new URLSearchParams(location.search);
 const popPilotRequested=world63OwnerPlay&&popPilotQuery.getAll('pop-pilot').length===1&&popPilotQuery.get('pop-pilot')==='1';
 let occupationPilotLoader=null;
 let pilotHostDiagnosticSeen=false;
 function appendOccupationPilot(host){
  if(!pilotHostDiagnosticSeen&&popPilotQuery.getAll('pop-pilot').length===1&&popPilotQuery.get('pop-pilot')==='1'){
   pilotHostDiagnosticSeen=true;console.warn('[POP pilot]','host-entry',popPilotRequested&&!sessionRejected?'eligible':'not-eligible');
  }
  if(!popPilotRequested||sessionRejected)return;
  const target=el(host,'div');
  occupationPilotLoader??=import('./city2d-occupation-pilot.js?v=world63-pop-pilot-v4-academic-payroll')
   .then(m=>m.createOccupationPilotPanel({admitted:()=>popPilotRequested&&!sessionRejected&&dialog.open}))
   .catch(error=>{occupationPilotLoader=null;throw error});
  occupationPilotLoader.then(pilot=>{
   if(target.isConnected&&dialog.open&&!sessionRejected)return pilot.mount(target)
  }).catch(()=>{console.warn('[POP pilot]','module-or-mount','failed')});
 }
 dialog.addEventListener('close',()=>{occupationPilotLoader?.then(p=>p.clear()).catch(()=>{})});
 const servicePilotKind=document.body?.dataset?.world63PopServicePilot;
 const servicePilotFlag=servicePilotKind==='clinic'?'pop-clinic-pilot':servicePilotKind==='cleaning'?'pop-cleaning-pilot':null;
 const servicePilotOther=servicePilotKind==='clinic'?'pop-cleaning-pilot':'pop-clinic-pilot';
 const servicePilotRequested=world63OwnerPlay&&!!servicePilotFlag&&popPilotQuery.getAll(servicePilotFlag).length===1&&popPilotQuery.get(servicePilotFlag)==='1'&&!popPilotQuery.has(servicePilotOther)&&!popPilotQuery.has('pop-pilot')&&!popPilotQuery.has('pop-service-pilot');
 let occupationServicePilotLoader=null;
 function appendOccupationServicePilot(host){
  if(!servicePilotRequested||sessionRejected)return;
  const target=el(host,'div');
  occupationServicePilotLoader??=import('./city2d-occupation-service-pilot.js?v=world63-pop-service-v1')
   .then(m=>m.createOccupationServicePilotPanel({admitted:()=>servicePilotRequested&&!sessionRejected&&dialog.open}))
   .catch(error=>{occupationServicePilotLoader=null;throw error});
  occupationServicePilotLoader.then(p=>{if(target.isConnected&&dialog.open&&!sessionRejected)return p.mount(target)}).catch(()=>{});
 }
 dialog.addEventListener('close',()=>{occupationServicePilotLoader?.then(p=>p.clear()).catch(()=>{})});
 const lifecycleAdmitted=()=>{const q=new URLSearchParams(location.search);return document.body?.hasAttribute('data-world63-owner-play')&&document.body?.dataset?.world63PopLifecyclePilot==='1'&&q.getAll('pop-lifecycle-pilot').length===1&&q.get('pop-lifecycle-pilot')==='1'&&!['pop-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-service-pilot','pop-market-pilot'].some(k=>q.has(k))&&!sessionRejected&&dialog.open};
 const lifecyclePilotHost=createPopulationLifecycleHost({doc:document,admitted:lifecycleAdmitted,
  load:report=>import('./city2d-population-lifecycle-pilot.js?v=world63-pop-lifecycle-v2')
   .then(m=>m.createPopulationLifecyclePanel({admitted:lifecycleAdmitted,onStatus:report}))});
 function appendPopulationLifecyclePilot(host){lifecyclePilotHost.append(host)}
 dialog.addEventListener('close',()=>lifecyclePilotHost.detach());
 const marketPilotRequested=world63OwnerPlay&&document.body?.dataset?.world63PopMarketPilot==='1'&&popPilotQuery.getAll('pop-market-pilot').length===1&&popPilotQuery.get('pop-market-pilot')==='1'&&!['pop-pilot','pop-service-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-lifecycle-pilot'].some(k=>popPilotQuery.has(k));
 let occupationMarketTarget=null,occupationMarketPanel=null,occupationMarketLoader=null,occupationMarketGeneration=0;
 const marketPanelAdmitted=()=>marketPilotRequested&&!sessionRejected&&dialog.open;
 function appendOccupationMarketPilot(host){
  if(!marketPanelAdmitted()){
   if(sessionRejected&&occupationMarketTarget){
    occupationMarketGeneration++;occupationMarketPanel?.remove();occupationMarketTarget.remove();
    occupationMarketTarget=occupationMarketPanel=occupationMarketLoader=null;
   }
   return;
  }
  if(!occupationMarketTarget){
   occupationMarketTarget=document.createElement('div');
   occupationMarketTarget.dataset.occupationMarketHost='1';
  }
  const target=occupationMarketTarget;
  if(target.parentNode!==host)host.append(target);
  if(occupationMarketPanel||occupationMarketLoader)return;
  target.textContent='正在加载独立劳动市场…';
  const generation=occupationMarketGeneration;
  const loader=import('./city2d-occupation-market-pilot.js?v=world63-pop-market-v2');
  occupationMarketLoader=loader;
  const stillCurrent=()=>generation===occupationMarketGeneration&&target===occupationMarketTarget;
  const showError=()=>{
   if(!stillCurrent()||!marketPanelAdmitted()||!target.isConnected)return;
   target.textContent='独立劳动市场加载失败。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载劳动市场';
   b.onclick=()=>{if(stillCurrent()&&target.parentNode)appendOccupationMarketPilot(target.parentNode)};
   target.append(b);
  };
  loader.then(m=>{
   if(!stillCurrent()||!marketPanelAdmitted()||!target.isConnected)return;
   target.replaceChildren();
   occupationMarketPanel=m.mountNamedMarketPilot(target,{admitted:true});
   if(!occupationMarketPanel)showError();
  }).catch(showError).finally(()=>{if(occupationMarketLoader===loader)occupationMarketLoader=null});
 }
 dialog.addEventListener('close',()=>{occupationOpenKey=null});
 const occupationHeaders={'X-Xile-Map-Mode':'national-63'};
 function appendOccupation(host,recruitment,focus){
  const selectedCity=city, selectedSector=sector, currentFirm=recruitment?data?.firms?.[firm]:null;
  const viewKey=JSON.stringify([recruitment,selectedCity,recruitment?selectedSector:null,currentFirm?.name??null]);
  const group=el(host,'details');group.dataset.occupationDirectory=viewKey;
  group.open=occupationOpenKey===viewKey;
  const summary=el(group,'summary','全职业与用工统计');summary.style.minHeight='2.75rem';
  const content=el(group,'div');
  let opened=false;
  const open=()=>{
   if(opened)return;
   opened=true;
   content.textContent='正在加载职业目录…';
   loadOccupation??=import('./city2d-occupation-panel.js?v=world63-pop-ui-v4-public-services707v1')
    .then(m=>({mount:m.createOccupationDirectory(),buildModel:m.cityOccupationModel}))
    .catch(error=>{loadOccupation=null;throw error});
   loadOccupation.then(({mount,buildModel})=>{
    if(!group.isConnected||!group.open){opened=false;return}
    content.replaceChildren();
    const controls=mount(content,{
     city:selectedCity,cityName:towns[selectedCity],cityNames:towns,sector:selectedSector,context:recruitment?'recruitment':'city',
     industries,officialOnly:world63OwnerPlay||world63ReadOnly,readout:occupationPacket,
     model:buildModel(byCity[selectedCity],r=>scaleOf(r,data?.labour)),
     firmName:currentFirm?.city===selectedCity?currentFirm.name:null,
     readCitySummary:(world63OwnerPlay||world63ReadOnly)?async()=>{
      if(sessionRejected||!dialog.open||!group.isConnected||!group.open||selectedCity!==city)return null;
      const response=await fetch(endpoint+'?feed=occupation-city&city='+encodeURIComponent(selectedCity),
       {credentials:'same-origin',cache:'no-store',headers:occupationHeaders});
      if(!response.ok||sessionRejected||!dialog.open||!group.isConnected||!group.open||selectedCity!==city)return null;
      const result=await response.json();
      return !sessionRejected&&dialog.open&&group.isConnected&&group.open&&selectedCity===city?result?.occupationCitySummary:null;
     }:null,
     openRecruitment:recruitment?null:k=>{
      if(city!==selectedCity||!group.isConnected)return;
      const i=data?.firms?.findIndex(f=>f.city===selectedCity&&f.sector===k)??-1;
      if(i<0)return;
      at(data.firms[i]);show(1);
     }
    });
    if(focus?.key===viewKey&&dialog.open&&document.activeElement===document.body){
     const target=focus.tag==='INPUT'?controls.input:controls.select;
     target?.focus({preventScroll:true});
    }
    if((world63OwnerPlay||world63ReadOnly)&&!sessionRejected&&dialog.open){
     const url=endpoint+'?feed=occupation&city='+encodeURIComponent(selectedCity);
     fetch(url,{credentials:'same-origin',cache:'no-store',headers:occupationHeaders})
      .then(r=>r.ok?r.json():null).catch(()=>null)
      .then(reply=>{
       if(!group.isConnected||!group.open||!dialog.open||selectedCity!==city||sessionRejected)return;
       const packet=reply?.occupationReadout;
       const current=packet?.city===selectedCity&&packet.scope==='official'?packet:null;
       occupationPacket=current;
       controls.updateSnapshot(current);
      });
    }
   }).catch(()=>{
    if(group.isConnected)content.textContent='职业目录暂时无法读取；现有招聘仍可使用。';
    opened=false;
   });
  };
  group.ontoggle=()=>{
   if(!group.isConnected)return;
   if(group.open){occupationOpenKey=viewKey;open()}
   else if(occupationOpenKey===viewKey){occupationOpenKey=null}
  };
  if(group.open)open();
  if((world63OwnerPlay||world63ReadOnly)&&!sessionRejected)appendFormalEconomicPressure(host,{city:selectedCity,cityName:towns[selectedCity],endpoint,active:()=>dialog.open&&!sessionRejected&&city===selectedCity,industries});
  if((world63OwnerPlay||world63ReadOnly)&&!sessionRejected)appendFormalInitialIncome(host,{city:selectedCity,cityName:towns[selectedCity],endpoint,active:()=>dialog.open&&!sessionRejected&&city===selectedCity});
  if((world63OwnerPlay||world63ReadOnly)&&!sessionRejected)appendFormalWorkforceCapacity(host,{city:selectedCity,cityName:towns[selectedCity],endpoint,active:()=>dialog.open&&!sessionRejected&&city===selectedCity,industries,firmKey:workforceOwnerFirmKey(selectedCity,firm,currentFirm),state:workforceCapacityReadState});
 }
 const associationPage={index:0};
 let studentId='self',reading,endTimer,fleetGroup=0,offer;
 const commandQueue=[];
 let lastVerifiedOverview=null;
 let bakeryReadRecord=null;
 let selectedStand,fieldMode=false,data,city=0,sector=0,tab=0,firm=0,busy=false,last=0,pending,syncAfterError=false;
 let ownerEquipmentLastRead=-Infinity,ownerEquipSeen=false;
 const ownerLease=createOwnerEquipmentLease({now:()=>performance.now(),hidden:()=>document.hidden,storage:()=>world63OwnerPlay?sessionStorage:null});
 let officialNutritionAllowed=false,officialShelf={state:'idle'},officialFarm=null,visualReturnScope=null,visualReturnPending=world63OwnerPlay,npcAgeOrigin=null;
 let sessionRejected=false,boardingIssue='正在同步正式世界状态，请稍候。',mapScopeReadState='initial';
 const observeMapScopeRead=createOverviewScopeGuard();
 const ambientRoadClock=createTrafficClock();
 let trafficFocusEpoch=0,sceneWakeEpoch=0,sceneWakePending=false,sceneAsleep=false,enterpriseClockAccepted=false;
 // A background page may miss a speed/pause change. Reuse the ordinary
 // society GET on return, even for a pedestrian with no active work/gear.
 // A GET already sent before hiding does not satisfy this read.
 const armSceneWake=()=>{sceneWakeEpoch++;sceneWakePending=true;sceneAsleep=true;enterpriseClockAccepted=false};
 const readSceneOnWake=()=>{
  if(sceneWakePending&&!sceneAsleep&&!document.hidden&&!busy)void sync()
 };
 document.addEventListener("visibilitychange",()=>{trafficFocusEpoch++});
 const resumeScene=()=>{if(!document.hidden){sceneAsleep=false;readSceneOnWake()}};
 const sceneClock=createWorldSceneClock();
 const overviewCrew=()=>city+','+(localCity?.()??city);
 const roleGeneration=result=>result?.me?.generation??result?.life?.generation;
 // Waiting never queues a command. The guide can only join an ordinary
 // foreground GET, or await one pulse before its own explicit read.
 let clinicFlight=null;
 function clinicReadGate(){
  const task=clinicFlight,scope=visualReturnScope,scene=sceneWakeEpoch,traffic=trafficFocusEpoch;
  const generation=roleGeneration(data),crew=overviewCrew();
  const current=()=>world63OwnerPlay&&!world63ReadOnly&&!sessionRejected&&!pending&&!commandQueue.length&&
   !visualReturnPending&&!syncAfterError&&!document.hidden&&!sceneAsleep&&!sceneWakePending&&sceneClock.ready()&&
   !!scope&&scope===visualReturnScope&&generation===roleGeneration(data)&&crew===overviewCrew()&&
   scene===sceneWakeEpoch&&traffic===trafficFocusEpoch;
  if(!current()||busy&&!task||task&&(task.scope!==scope||task.scene!==scene||task.traffic!==traffic))return null;
  if(task&&!task.done)task.done=new Promise(resolve=>{task.release=resolve});
  return {wait:task?.done,overview:task?.overview,ready:()=>!busy&&current()}
 }
 const overviewGrace=createWorld63OverviewGrace({
  canWait:()=>world63RecentOverviewCanWait({owner:world63OwnerPlay,readOnly:world63ReadOnly,open:dialog.open,visible:!document.hidden,
   rejected:sessionRejected,busy,uncertain:!!pending||visualReturnPending,wakePending:sceneWakePending,asleep:sceneAsleep,clockReady:sceneClock.ready(),
   tab,snapshot:data,previous:lastVerifiedOverview,scope:visualReturnScope,generation:roleGeneration(data),city,crew:overviewCrew(),
   scene:sceneWakeEpoch,traffic:trafficFocusEpoch,now:performance.now()}),
  active:()=>dialog.open&&!document.hidden,busy:()=>busy,refresh:()=>void sync()});
 const volunteerScope=()=>({scope:visualReturnScope,cid:data?.me?.cid,generation:roleGeneration(data),scene:sceneWakeEpoch,traffic:trafficFocusEpoch});
 const volunteerCurrent=ticket=>world63OwnerPlay&&typeof ticket?.scope==='string'&&/^[a-f0-9]{64}$/.test(ticket.scope)&&
  visualReturnScope===ticket.scope&&typeof ticket.cid==='string'&&!!ticket.cid&&data?.me?.cid===ticket.cid&&
  Number.isSafeInteger(ticket.generation)&&roleGeneration(data)===ticket.generation&&sceneWakeEpoch===ticket.scene&&
  trafficFocusEpoch===ticket.traffic&&dialog.open&&!document.hidden&&!sessionRejected;
 const volunteerPending=createWorld63VolunteerPending({current:volunteerCurrent});
 const cityShopRoleCurrent=ticket=>mapScopeReadState==='confirmed'&&volunteerCurrent(ticket)&&data?.visualReturnScope===ticket.scope;
 const cityShopViewCurrent=ticket=>cityShopRoleCurrent(ticket)&&data===ticket.snapshot&&tab===5&&city===ticket.city&&
  !visualReturnPending&&!sceneWakePending&&!sceneAsleep;
 const cityShopCheckout=createCityShopCheckout({current:cityShopViewCurrent,isBusy:()=>busy||commandQueue.length>0,
  send:command=>sync(command),refresh:()=>sync(),
  confirmed:(ticket,reply)=>mapScopeReadState==='confirmed'&&reply?.me&&data===reply&&reply.visualReturnScope===ticket.scope&&
   reply.me.cid===ticket.cid&&roleGeneration(reply)===ticket.generation,
  changed:ticket=>{if(cityShopRoleCurrent(ticket)&&tab===5)render()},
  feedback:(ticket,text)=>{if(cityShopRoleCurrent(ticket)&&tab===5)notice.textContent=text}
 });
 const homeMarketViewCurrent=ticket=>cityShopRoleCurrent(ticket)&&ticket.snapshot===data&&tab===5&&
  city===ticket.city&&ticket.anchor?.isConnected&&body.contains(ticket.anchor)&&ticket.signature!==null&&
  homeMarketViewSignature(data,city)===ticket.signature&&!visualReturnPending&&!sceneWakePending&&!sceneAsleep;
 const homeMarketCheckout=createCityShopCheckout({current:homeMarketViewCurrent,isBusy:()=>busy||commandQueue.length>0,
  validate:currentHomeMarketTransaction,label:'住房交易',details:'住房权属、报价或账户状态',
  verifyDetails:'原租约、产权及银行余额',commandFor:(ticket,args)=>({type:'homeMarket',op:args.op,unit:args.unit,
   price:args.price,revision:args.revision,scope:ticket.scope,...(args.op==='sell'?{serial:args.serial}:{})}),
  send:command=>sync(command),refresh:()=>sync(),
  confirmed:(ticket,reply)=>mapScopeReadState==='confirmed'&&reply?.me&&data===reply&&reply.visualReturnScope===ticket.scope&&
   reply.me.cid===ticket.cid&&roleGeneration(reply)===ticket.generation,
  changed:ticket=>{if(cityShopRoleCurrent(ticket)&&tab===5)render()},
  feedback:(ticket,text)=>{if(cityShopRoleCurrent(ticket)&&tab===5)notice.textContent=text}
 });
 const companyViewCurrent=ticket=>cityShopRoleCurrent(ticket)&&ticket.snapshot===data&&tab===2&&
  city===ticket.city&&sector===ticket.sector&&firm===ticket.firm&&ticket.anchor?.isConnected&&body.contains(ticket.anchor)&&
  !visualReturnPending&&!sceneWakePending&&!sceneAsleep;
 const companyCheckout=createCityShopCheckout({current:companyViewCurrent,isBusy:()=>busy||commandQueue.length>0,
  validate:(snapshot,city,args)=>currentCompanyManagement(snapshot,city,args.viewSector,args.viewFirm,args),
  label:'经营操作',details:'公司权属、状态、原报价或账户',verifyDetails:'当前公司资产、合同、人员和本人余额',
  commandFor:(_ticket,{viewSector,viewFirm,hiringWas,...args})=>args,
  send:command=>sync(command),refresh:()=>sync(),
  confirmed:(ticket,reply)=>mapScopeReadState==='confirmed'&&reply?.me&&data===reply&&reply.visualReturnScope===ticket.scope&&
   reply.me.cid===ticket.cid&&roleGeneration(reply)===ticket.generation,
  changed:ticket=>{if(cityShopRoleCurrent(ticket)&&tab===2)render()},
  feedback:(ticket,text)=>{if(cityShopRoleCurrent(ticket)&&tab===2)notice.textContent=text}
 });
 const stallOtherModal=()=>Array.from(document.querySelectorAll('dialog[open]')).some(sheet=>sheet!==dialog&&sheet.matches(':modal'));
 const streetStallViewCurrent=ticket=>cityShopRoleCurrent(ticket)&&ticket.snapshot===data&&tab===5&&city===ticket.city&&
  ticket.anchor?.isConnected&&body.contains(ticket.anchor)&&!stallOtherModal()&&!visualReturnPending&&!sceneWakePending&&!sceneAsleep;
 async function prepareStreetStall(ticket){
  let interrupted=false;
  const inspect=()=>{if(!streetStallViewCurrent(ticket))interrupted=true};
  const interrupt=()=>{interrupted=true};
  document.addEventListener('visibilitychange',inspect);document.addEventListener('focusin',inspect);
  dialog.addEventListener('close',interrupt);window.addEventListener('xile-npc-communication-scope',interrupt);
  try{
   if(!streetStallViewCurrent(ticket)||busy)return false;
   const refreshed=await online.refresh();
   return !interrupted&&streetStallViewCurrent(ticket)&&!busy&&!!refreshed&&online.confirmedFooting()===true;
  }finally{
   document.removeEventListener('visibilitychange',inspect);document.removeEventListener('focusin',inspect);
   dialog.removeEventListener('close',interrupt);window.removeEventListener('xile-npc-communication-scope',interrupt);
  }
 }
 const streetStallCheckout=createCityShopCheckout({current:streetStallViewCurrent,isBusy:()=>busy||commandQueue.length>0,
  validate:currentStreetStallAction,prepare:prepareStreetStall,label:'街摊交易',details:'原摊位、库存、报价或角色状态',
  verifyDetails:'原摊位货款、库存、背包及银行余额',commandFor:(_ticket,args)=>args,
  send:command=>sync(command),refresh:()=>sync(),
  confirmed:(ticket,reply)=>mapScopeReadState==='confirmed'&&reply?.me&&data===reply&&reply.visualReturnScope===ticket.scope&&
   reply.me.cid===ticket.cid&&roleGeneration(reply)===ticket.generation,
  changed:ticket=>{if(cityShopRoleCurrent(ticket)&&tab===5)render()},
  feedback:(ticket,text)=>{if(cityShopRoleCurrent(ticket)&&tab===5)notice.textContent=text}
 });
 dialog.addEventListener('close',()=>overviewGrace.clear());
 const trafficTime=()=>ambientRoadClock.phase(performance.now());
 const roadVisualTime=()=>ambientRoadClock.visualPhase(performance.now());
 const npcWorldTime=()=>world63OwnerPlay||world63ReadOnly?sceneClock.worldMs(performance.now()):incident.time();
 const residentAgeTime=()=>{
  if(!world63OwnerPlay&&!world63ReadOnly)return incident.time();
  const raw=npcWorldTime();
  return raw===null?0:npcAgeElapsed(raw,npcAgeOrigin)
 };
 const journal=world63OwnerPlay?createJournalReader((path,options)=>fetch(path,options)):null;
 let journalScope=null;
 function journalIdentity(){
  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||!data?.me||
   typeof visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(visualReturnScope)||
   data.visualReturnScope!==visualReturnScope||typeof data.me.cid!=='string'||!data.me.cid||
   !Number.isSafeInteger(roleGeneration(data)))return null;
  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])
 }
 const journalCurrent=ticket=>!!ticket&&ticket===journalIdentity()&&dialog.open&&tab===3;
 function bindJournalScope(){
  const next=journalIdentity();
  if(next!==journalScope||!next){journal.reset();journalScope=next}
  return next
 }
 function loadOwnJournal(ticket){
  if(!journalCurrent(ticket)||bindJournalScope()!==ticket)return;
  return journal.load(()=>{
   if(journalCurrent(ticket)&&journalScope===ticket){render();return}
   if(journalScope===ticket){journal.reset();journalScope=null}
  })
 }
 function renderJournal(){
  const ticket=bindJournalScope();
  const box=card('正式个人记录','仅当前账号可见，按各类别由近到远。记录查询不会代办。');
  box.dataset.personalJournal='';
  if(!journalCurrent(ticket)){el(box,'p','等待核对当前角色，暂不显示个人记录。');return}
  const snapshot=journal.state();
  const birth=data?.me?.birthHome;
  if(birth)el(box,'p','出生住宅 · '+birth.floor+'楼 '+birth.room+'室');
  if(birth||data?.life?.generation===1||data?.me?.generation===1){
   const offer=()=>{
    if(!journalCurrent(ticket)||!box.isConnected)return;
    const link=el(box,'a',birth?'查看出生登记和楼层':'首次出生登记 · 选择出生地');
    link.href='/open-world/birth-trial';link.target='_blank';link.rel='noopener';
    link.onclick=e=>{if(!journalCurrent(ticket)||!box.isConnected)e.preventDefault()}
   };
   if(birth)offer();
   else fetch('/open-world/birth-trial?eligibility',{cache:'no-store'})
    .then(r=>r.ok?r.json():null).then(r=>{if(r?.eligible)offer()}).catch(()=>{})
  }
  const guide=visualReturnScope&&data?.visualReturnScope===visualReturnScope&&!document.hidden
   ?courtReviewGuide(data.ownCourtReview,data.trafficClock,data.calendar,npcWorldTime()):null;
  if(guide){
   const review=el(box,'section');review.setAttribute('data-court-review','');
   el(review,'h4',guide.title);el(review,'p',guide.detail);
   if(guide.deadline)el(review,'small',guide.deadline);
   button(review,'刷新办理状态',()=>sync());
  }
  if(snapshot.status==='error')el(box,'p','暂时无法读取个人记录。');
  if(snapshot.status==='ready'){
   const {visits,jobs,lineage,legal}=snapshot.data;
   if(!visits.length&&!jobs.length&&!lineage.length&&!legal.length)el(box,'p','暂无已留存的记录。');
   if(visits.length)el(box,'h4','街坊约定');
   for(const row of visits)el(box,'p',row.name+' · '+(row.status==='kept'?'已赴约':'已取消'));
   if(jobs.length)el(box,'h4','工作履历');
   for(const row of jobs){
    const f=data.firms[row.firm];
    const role=f&&jobAt(f,row.role)?.title;
    const kind={'job.started':'入职','work.paid':'领薪','job.left':'离职'}[row.kind];
    el(box,'p',(f?.name??'单位 #'+row.firm)+(role?' · '+role:'')+' · '+kind+
     (row.amountMinor===undefined?'':' · '+(row.settlement==='early'?'提前结算 ':'工资 ')+row.amountMinor+' 元'));
   }
   if(lineage.length)el(box,'h4','角色接续');
   for(const row of lineage)el(box,'p','第 '+row.fromGeneration+' 代 → 第 '+row.generation+' 代 · '+(row.method==='new'?'新角色':'亲属接续'));
   if(legal.length){
    el(box,'h4','本人游戏案件与违规记录');
    el(box,'small','只列最近已保存的记录。事件记载不等于最终判决。');
    const cases=el(box,'ul');
    for(const row of legal)el(cases,'li',formatLegalJournalRow(row,data.trafficClock,data.calendar));
    if(legal.some(row=>row.category==='traffic')){
     el(box,'p','交通罚单在「城市生活 → 交警」核对或由本人缴纳。目前没有线上罚单申诉入口。');
     button(box,'去交警页核对罚单',()=>show(13));
    }
   }
  }
  button(box,snapshot.status==='busy'?'正在读取个人记录…':snapshot.status==='ready'?'刷新个人记录':'读取个人记录',
   ()=>{if(box.isConnected&&journalCurrent(ticket))return loadOwnJournal(ticket)},snapshot.status==='busy');
 }
 if(journal){
  dialog.addEventListener('close',resetPersonalView);
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden){resetPersonalView();if(dialog.open&&tab===3)render()}
  });
 }
 let municipalDutySnapshot=null;
 let currentListing=null;
 function clearListing(){
  currentListing?.node.remove();
  currentListing=null
 }
 function resetPersonalView(){
  if(world63OwnerPlay){drafting=null;draftingScope=null}
  workforceCapacityReadState.clear?.();
  clearListing();
  municipalDutySnapshot=null;
  journal?.reset();
  officialShelf={state:'idle'};
  body.querySelector('[data-personal-shelf]')?.remove();
  body.querySelector('[data-personal-journal]')?.remove()
 }
 function observePersonalScope(next){
  const changed=next!==visualReturnScope;
  if(changed)resetPersonalView();
  visualReturnScope=next;
  if(changed&&world63OwnerPlay)window.dispatchEvent(new Event('xile-npc-communication-scope'))
 }
 function renderOfficialShelf(){
  const shelf=card('官网背包','这里仅查看。要吃喝，请打开地图上的「背包与装备」，会直接使用官网库存；其他物品不复制到地图背包。');
  shelf.dataset.personalShelf='';
  if(world63OwnerPlay&&(!visualReturnScope||document.hidden)){
   el(shelf,'p','等待确认当前角色。');return
  }
  if(officialShelf.state==='error')el(shelf,'p','官网背包暂不可用，未将它当成空背包。');
  if(officialShelf.state==='ready'){
   if(!officialShelf.items.length)el(shelf,'p','当前没有可用的官网商品。');
   for(const row of officialShelf.items)el(shelf,'p',row.name+' × '+row.quantity);
   if(officialShelf.truncated)el(shelf,'small','仅显示前 100 种，不能视作完整背包。');
  }
  button(shelf,officialShelf.state==='busy'?'正在读取官网背包…':'读取官网背包', async()=>{
   const scope=visualReturnScope;
   if(!shelf.isConnected||document.hidden||world63OwnerPlay&&!scope)return;
   const pending=officialShelf={state:'busy'};
   const current=()=>officialShelf===pending&&scope===visualReturnScope&&!document.hidden&&dialog.open&&tab===3; if(dialog.open&&tab===3)render();
   try{
    const r=await fetch(endpoint+'/official-backpack',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(4500)});
    if(!r.ok)throw Error('official backpack unavailable');
    const value=await r.json();
    if(value?.source!=='official-owned-sku'||value?.access!=='read-only'||typeof value.truncated!=='boolean'||
       !Array.isArray(value.items)||value.items.length>100||
       value.items.some(p=>typeof p?.id!=='string'||typeof p?.name!=='string'||
        !Number.isSafeInteger(p?.quantity)||p.quantity<=0))throw Error('official backpack invalid');
    if(!current())return;
    officialShelf={state:'ready',items:value.items,truncated:value.truncated};
   }catch{if(!current())return;officialShelf={state:'error'}}
   if(dialog.open&&tab===3)render()
  },officialShelf.state==='busy');
 }
 const el=(root,tag,value='')=>{
  const x=document.createElement(tag);x.textContent=value;root.append(x);return x
 };
 const button=(root,label,fn,disabled=false)=>{
  const b=el(root,'button',label);b.onclick=fn;b.disabled=disabled;return b
 };
 const card=(name,detail)=>{
  const box=el(body,'article');el(box,'b',name);el(box,'p',detail);return box
 };
 let drafting,draftingScope=null;
 function avatarEditorScope(){
  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||
   !dialog.open||tab!==3||!data?.me||data?.visualReturnScope!==visualReturnScope||
   typeof visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(visualReturnScope)||
   typeof data.me.cid!=='string'||!data.me.cid||!Number.isSafeInteger(roleGeneration(data)))return null;
  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])
 }
 function showProfile(box){
  const current=data.avatar;
  if(!current)return;
  const editorScope=world63OwnerPlay?avatarEditorScope():null;
  if(world63OwnerPlay&&(!editorScope||draftingScope!==editorScope)){drafting=null;draftingScope=null}
  if(world63OwnerPlay&&!editorScope){el(box,'p','等待核对当前角色，暂不编辑人物资料。');return}
  el(box,'p',profileLine(current));
  const heights=button(box,'街头显示身高',()=>{
   toggleHeights();refreshHeights()
  });
  function refreshHeights(){
   heights.setAttribute('aria-pressed',String(showHeights));
   heights.textContent='街头显示身高 · '+(showHeights?'开':'关')
  }
  refreshHeights();
  const panel=el(box,'details');
  panel.className='avatarEditor';
  el(panel,'summary','人物资料与外形');
  if(drafting?.generation!==data.life.generation)drafting=null;
  panel.open=!!drafting;
  const draft=drafting||{...current,generation:data.life.generation};
  const currentEditor=()=>panel.isConnected&&(!world63OwnerPlay||editorScope===avatarEditorScope()&&
   draft.generation===roleGeneration(data));
  panel.ontoggle=()=>{
   if(!currentEditor())return;
   drafting=panel.open?draft:null;
   if(world63OwnerPlay)draftingScope=panel.open?editorScope:null
  };
  const art=el(panel,'canvas');
  art.width=504;art.height=288;
  art.setAttribute('aria-label','街坊和本人按同一比例站立');
  const context=art.getContext('2d');
  const fields={};
  for(const [key,label,options] of [['gender','性别',genders],['age','年龄'],['height','身高（厘米）'],['build','体型',builds],['hair','发型',hairstyles],['outfit','服装',outfits]]){
   const row=el(panel,'label',label);
   const field=fields[key]=el(row,options?'select':'input');
   field.name=key;
   if(options)options.forEach((name,i)=>el(field,'option',name).value=key==='gender'?name:i);
   else{
    field.type='number';field.inputMode='numeric';
    if(key==='age'){field.min=6;field.max=100}
   }
   field.value=draft[key]??0;
   field.oninput=()=>{
    if(world63OwnerPlay&&!currentEditor())return;
    draft[key]=key==='gender'?field.value:Number(field.value);
    if(key==='age'&&field.validity.valid){
     const [lo,hi]=heightBand(draft.age);
     fields.height.value=draft.height=Math.max(lo,Math.min(hi,draft.height))
    }
    draw()
   }
  }
  const note=el(panel,'small');
  const save=button(panel,'保存人物资料',()=>{
   if(world63OwnerPlay){
    if(!currentEditor()||!panel.open||save.disabled||data.paused)return;
    if(busy||pending||syncAfterError){notice.textContent='正在核对人物资料，请待同步完成后重新保存。';return}
   }
   return sync({type:'avatar',...draft})
  });
  function draw(){
   const [lo,hi]=heightBand(draft.age);
   fields.height.min=lo;fields.height.max=hi;
   save.disabled=data.paused||!draft.age||!draft.height||!fields.age.validity.valid||!fields.height.validity.valid||world63OwnerPlay&&!currentEditor();
   note.textContent='仅填写虚构角色信息。身高范围 '+lo+'–'+hi+' 厘米，每 365 个游戏日长一岁。';
   if(save.disabled)return;
   const c=context;
   c.save();c.scale(2,2);
   c.fillStyle='#faedd1';c.fillRect(0,0,252,144);
   c.fillStyle='#e4c590';c.fillRect(0,109,252,35);
   c.font='bold 11px sans-serif';c.textAlign='center';
   for(const cm of [100,150,200]){
    const y=115-cm*32*2.45/170;
    c.fillStyle='#dfc9a3';c.fillRect(34,y,210,1);c.fillStyle='#7d563a';c.fillText(cm,18,y+4)
   }
   for(const [x,avatar,label,color] of [[87,current,'当前','#43877a'],[184,draft,'预览','#2468b6']]){
    c.save();c.translate(x,115);c.scale(2.45,2.45);
    figure(c,0,0,color,0,false,0,{avatar});c.restore();
    c.fillStyle='#214d40';c.fillText(label+' '+avatar.height+' cm',x,136)
   }
   c.restore()
  }
  draw()
 }
 function displayCar(row,i){
  const canvas=document.createElement('canvas');
  canvas.width=360;canvas.height=244;canvas.className='dealerCar';
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');ctx.scale(2,2);
  automobile(ctx,90,85,.58,colors[stockPaint(i)],false,fleet[i][4],{time:320});
  row.prepend(canvas)
 }
 function clinicCareReadout(f,city){
  const known=f&&f.city===city&&f.sector===4&&typeof f.open==='boolean'&&Number.isSafeInteger(f.stock)&&f.stock>=0;
  if(!known)return {blocked:true,note:'护理资料尚未核实，暂不可提交。'};
  if(f.sealed)return {blocked:true,note:'医院查封中，暂不可办理护理。'};
  if(!f.open)return {blocked:true,note:'医院已停业，暂不可办理护理。'};
  if(!f.stock)return {blocked:true,note:'护理物资暂缺，暂不可办理护理。'};
  return {blocked:false,note:'本院现有护理物资 '+f.stock+' 份；物资数量不代表候诊人数、医生接诊容量或住院床位。'};
 }
 const careerShiftDisplay=(function createCareerShiftDisplay(readClock,shiftMs){
 const duration=ms=>{
  if(!Number.isFinite(ms)||ms<0)return null;
  let seconds=Math.ceil(ms/1000),h=Math.floor(seconds/3600);seconds-=h*3600;
  const m=Math.floor(seconds/60);seconds-=m*60;
  return [h?h+' 小时':'',m?m+' 分钟':'',seconds||!h&&!m?seconds+' 秒':''].filter(Boolean).join(' ');
 };
 function timing(snapshot,elapsed,{official=false,accepted=false}={}){
  if(!Number.isSafeInteger(shiftMs)||shiftMs<=0||!Number.isSafeInteger(elapsed)||elapsed<0||typeof snapshot?.paused!=='boolean')return null;
  const remaining=Math.max(0,shiftMs-elapsed);
  if(!remaining)return {remaining,realMs:0,paused:snapshot.paused,rate:null};
  // A missing/mismatched/unaccepted formal clock must never inherit 50x.
  const verified=official?accepted&&readClock(snapshot.trafficClock):{paused:snapshot.paused,rate:snapshot.paused?0:50};
  const clock=verified&&verified.paused===snapshot.paused?verified:null;
  const rate=clock&&!clock.paused&&Number.isFinite(clock.rate)&&clock.rate>0?clock.rate:null;
  return {remaining,realMs:rate?Math.ceil(remaining/rate):null,paused:!!clock?.paused,rate};
 }
 function remainingText(t){
  if(!t)return '工时暂未核实，请同步正式记录。';
  if(!t.remaining)return '剩余 0 秒（游戏工时）';
  const text='截至同步，剩余 '+duration(t.remaining)+'（游戏工时）';
  if(t.paused)return text+' · 世界已暂停';
  if(t.realMs===null)return text+' · 当前倍速待核实';
  return text+' · 若连续在岗约 '+duration(t.realMs)+'（现实时间，'+t.rate+' 倍）';
 }
 function terms(t){
  const pre='每班 '+duration(shiftMs)+'（游戏工时）';
  const suffix='。离线暂停计时。';
  if(t?.paused)return pre+' · 世界已暂停'+suffix;
  if(t?.realMs==null)return pre+' · 当前倍速待核实'+suffix;
  return pre+'，持续在岗约 '+duration(t.realMs)+'（现实时间，'+t.rate+' 倍）'+suffix;
 }
 const pulseDelay=t=>t&&t.remaining>0&&!t.paused&&t.realMs!==null&&t.realMs>0&&t.realMs<=12000?t.realMs+30:null;
 return {timing,remainingText,terms,pulseDelay};
})(readPublicClock,shiftMs);
 const careerTiming=elapsed=>careerShiftDisplay.timing(data,elapsed,{official:world63OwnerPlay||world63ReadOnly,accepted:enterpriseClockAccepted});
 const action=(root,label,type,args={},disabled=false)=>{
  if(!world63OwnerPlay||tab!==6||type!=='volunteer')return button(root,label,()=>sync({type,...args}),disabled||data.paused);
  const key=args.project,control={disabled:disabled||data.paused};
  control.button=button(root,label,()=>{
   const command={type,...args},ticket=volunteerScope(),row=volunteerPending.begin(key,command,ticket,control);
   if(!row){
    // Unknown identity retains the existing server path; duplicate protected
    // clicks already have their own disabled current control.
    if(!control.button.disabled&&!volunteerCurrent(ticket))return sync(command);
    return
   }
   return sync(command).finally(()=>volunteerPending.finish(row))
  },control.disabled);
  control.note=el(root,'small','');control.note.hidden=true;control.note.setAttribute('role','status');
  volunteerPending.attach(key,control);
  return control.button
 };
 const incident=incidentDialog(sync,q=>travel(q,false,'incident'),clear);
 const canDrive=i=>permitted(i,data?.me,data?.firms[data?.me.firm]);
 function restricted(row,model){
  if(canDrive(model))return false;
  el(row,'p','特种车辆 · 限'+specialPermit(model).label+'使用，当前身份不可购买、租借或驾驶。');
  return true
 }
 const at=f=>{city=f.city;sector=f.sector;firm=data.firms.indexOf(f)};
 function show(n=tab){
  if(n!==tab)resetPersonalView();
  offer=null;
  tab=n;body.scrollTop=0;render()
 }
 function visit(c,k){dialog.close();travel(address(c,k))}
 // The action guard is also the visible state of the controls. A pending
 // sync never schedules a navigation, even if the next GET succeeds.
 let updateIndustryControls;
 function industryRefresh(list,eligible){
  const reload=button(list,'刷新企业目录',()=>{
   if(list.open&&list.isConnected&&reload.isConnected&&!reload.hidden&&eligible()&&!busy&&!pending&&!visualReturnPending)
    void sync()
  });
  reload.type='button';reload.style.minHeight='44px';
  return {reload,eligible}
 }
 function watchIndustryControls(hint,controls,valid,readyText,refresh){
  hint.setAttribute('role','status');
  updateIndustryControls=()=>{
   const waiting=busy||!!pending||visualReturnPending;
   const ready=!waiting&&valid();
   // A shift pulse can replace data without re-rendering this tab.
   // Keep stale links inert and offer one explicit overview read in place.
   const stale=refresh?.eligible()===true;
   if(refresh){
    refresh.reload.hidden=!stale;
    refresh.reload.disabled=!stale||waiting;
   }
   const next=stale?(waiting?'正在同步，请稍后刷新企业目录。':'资料已更新，请刷新企业目录。'):
    ready?readyText:waiting?'正在同步企业资料，完成后可操作。':'资料已更新，请重新打开全国页。';
   if(hint.textContent!==next)hint.textContent=next;
   for(const control of controls)control.disabled=!ready;
  };
  updateIndustryControls();
 }
 // #1000, localEmployers only. Reuse the ordinary signed-in overview.
 // No roster simulation, new request, business operation or admission.
 function cityIndustryDirectory(root,expanded){
  const pilot={0:['喜乐城','商业中心',3],3:['澄岭市','文旅街',11],12:['青岚市','产业园',7],15:['岚桥市','仓储区',8]};
  const selected=city,area=pilot[selected],snapshot=data;
  if(!Number.isInteger(selected)||!area||towns[selected]!==area[0]||!Array.isArray(snapshot?.firms))return;
  const ticket=volunteerScope(),version=snapshot.worldVersion;
  // Original first-life players can have no CID. Authorize only directory
  // navigation from their same signed-in, epoch- and life-scoped GET.
  const legacyCurrent=()=>world63OwnerPlay&&ticket.generation===1&&roleGeneration(data)===1&&
   ticket.cid===undefined&&data?.me&&typeof data.me==='object'&&!Array.isArray(data.me)&&!('cid' in data.me)&&
   (!('generation' in data.me)||data.me.generation===1)&&!data.me.deceased&&data.me.lifeStatus!=='deceased'&&
   data.me.incident?.stage!=='dead'&&typeof ticket.scope==='string'&&/^[a-f0-9]{64}$/.test(ticket.scope)&&
   ticket.scope===visualReturnScope&&ticket.scene===sceneWakeEpoch&&ticket.traffic===trafficFocusEpoch&&
   dialog.open&&!document.hidden&&!sessionRejected;
  const sameView=()=>!world63ReadOnly&&selected===city&&tab===0&&(volunteerCurrent(ticket)||legacyCurrent())&&
   !sceneWakePending&&!sceneAsleep&&sceneClock.ready();
  const current=()=>sameView()&&snapshot===data&&snapshot.readOnly===true&&snapshot.preview===false&&
   snapshot.paused===false&&snapshot.trafficClock?.paused===false&&snapshot.visualReturnScope===ticket.scope&&
   Number.isSafeInteger(version)&&version>0&&snapshot.worldVersion===version;
  if(!current())return;
  const labels={3:'写字楼',7:'工厂',8:'仓库',11:'传媒文旅'};
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const rows=[];
  for(const k of new Set([area[2],8,7,3,11])){
   const index=selected*12+k,f=snapshot.firms[index],line=industries[k];
   if(f?.city!==selected||f.sector!==k||!line||typeof f.name!=='string'||!f.name.trim()||f.sites?.length||
      typeof f.open!=='boolean'||typeof f.hiring!=='boolean'||!(typeof f.sealed==='boolean'||count(f.sealed)))continue;
   const target=address(selected,k);
   if(target?.id!=='district-'+selected+'-'+k||target.name!==area[0]+line.place)continue;
   const state=f.sealed?'查封中':!f.open?'停业':f.hiring?'招聘中':'暂停招聘';
   const stock=k!==3&&count(f.orders)&&count(f.stock)?' · 已供货 '+f.orders+' 批 · '+line.product+'库存 '+f.stock:'';
   rows.push({index,k,f,line,state,stock});
  }
  if(!rows.length)return;
  const list=el(root,'details');
  list.dataset.cityIndustry=String(selected);list.open=expanded;
  list.style.cssText='margin:.6rem 0;overflow-wrap:anywhere';
  const head=el(list,'summary',area[1]+' · 产业与招聘');
  head.style.cssText='min-height:44px;line-height:2.75rem;font-weight:600;cursor:pointer';
  const hint=el(list,'small'),links=[];
  const refresh=industryRefresh(list,()=>list.isConnected&&sameView()&&snapshot!==data&&
   data?.me&&!data.me.deceased&&data.me.lifeStatus!=='deceased'&&data.me.incident?.stage!=='dead'&&
   data.paused===false&&data.trafficClock?.paused===false&&data.preview===false&&
   data.readOnly===undefined&&data.visualReturnScope===undefined&&data.worldVersion===undefined);
  for(const {index,k,f,line,state,stock} of rows){
   const row=el(list,'div');row.dataset.industry=String(k);
   row.style.cssText='display:grid;gap:.3rem;padding:.65rem 0;border-top:1px solid #8297ab55';
   el(row,'strong',labels[k]+' · '+f.name);
   el(row,'small',state+stock);
   const controls=el(row,'div');
   controls.style.cssText='display:flex;flex-wrap:wrap;gap:.4rem';
   const allowed=()=>list.isConnected&&list.open&&current()&&!busy&&!pending&&!visualReturnPending&&
    snapshot.firms[index]===f&&f.city===selected&&f.sector===k;
   const link=(label,select)=>{
    const b=button(controls,label,()=>{if(allowed())select();else updateIndustryControls?.()});
    links.push(b);
    b.type='button';b.style.minHeight='44px';b.setAttribute('aria-label',f.name+' · '+label)
   };
   link('查看企业',()=>{at(f);show(2)});
   link('规划到'+line.place,()=>visit(selected,k));
  }
  watchIndustryControls(hint,links,()=>current()&&rows.every(({index,f})=>data.firms[index]===f),
   '按本次同步显示，岗位是否空缺请在招聘页确认。',refresh);
 }
 async function loadMunicipalDuty(selectedCity,scope){
  if(sessionRejected||!world63OwnerPlay||!scope||scope!==visualReturnScope||city!==selectedCity||sector!==0||tab!==1||!dialog.open||document.hidden)return;
  const ticket={city:selectedCity,scope,state:'loading',report:municipalDutySnapshot?.city===selectedCity&&municipalDutySnapshot.scope===scope?municipalDutySnapshot.report:null};
  municipalDutySnapshot=ticket;render();
  try{
   const response=await fetch(endpoint+'?feed=municipal-duty&city='+encodeURIComponent(selectedCity),{credentials:'same-origin',cache:'no-store',headers:occupationHeaders,signal:AbortSignal.timeout(8000)});
   const body=await response.json();
   if(municipalDutySnapshot!==ticket)return;
   if(!response.ok||body?.municipalDutyCoverage?.city!==selectedCity){ticket.state='error';ticket.report=null;}
   else{ticket.state='ready';ticket.report=body.municipalDutyCoverage;}
  }catch{if(municipalDutySnapshot===ticket){ticket.state='error';ticket.report=null}}
  if(municipalDutySnapshot===ticket&&scope===visualReturnScope&&city===selectedCity&&sector===0&&tab===1&&dialog.open&&!document.hidden)render()
 }
 function render(){
  updateIndustryControls=null;
  citySelect.value=city;
  [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
  const occupationFocus=document.activeElement?.closest?.('[data-occupation-directory]');
  const previousOccupationFocus=occupationFocus&&['INPUT','SELECT'].includes(document.activeElement.tagName)?{key:occupationFocus.dataset.occupationDirectory,tag:document.activeElement.tagName}:null;
  if(tab!==0)lifecyclePilotHost.detach();
  const industryExpanded=tab===0&&!!body.querySelector('[data-city-industry="'+city+'"][open]');
  body.replaceChildren();body.classList.remove("associationPage");
  const title=capitals[city].theme;
  if(tab===0||!data){
   if(towns.length>3&&data){
    const summary=totals(city,data.labour);
    const live=data.firms.filter(f=>f.city===city&&f.open&&!f.sealed);
    const box=card(towns[city]+' · 就业与经营',summary.units.toLocaleString()+' 家单位（模型估算） · 就业 '+summary.workers.toLocaleString()+' 人（模型） · 模型岗位 '+summary.slots.toLocaleString()+' 个');
    el(box,'small','其中 '+live.length+' 家已逐店结算，逐店名单含新设企业。选招聘可查询各区单位。');
    button(box,'查看本市招聘',()=>show(1));
    cityIndustryDirectory(box,industryExpanded);
    // A pulse response is not a signed read-only overview. Let the user
    // request a regular GET without requiring another city selection.
    if(!updateIndustryControls&&world63OwnerPlay&&!world63ReadOnly&&[0,3,12,15].includes(city)&&
       !sessionRejected&&data.me&&!data.me.deceased&&data.me.lifeStatus!=='deceased'&&
       data.paused===false&&typeof visualReturnScope==='string'&&/^[a-f0-9]{64}$/.test(visualReturnScope)){
     const scope=visualReturnScope,place=city,epoch=sceneWakeEpoch,focus=trafficFocusEpoch;
     const valid=()=>dialog.open&&box.isConnected&&tab===0&&city===place&&scope===visualReturnScope&&
      !document.hidden&&!sceneWakePending&&!sceneAsleep&&!sessionRejected&&epoch===sceneWakeEpoch&&focus===trafficFocusEpoch;
     const note=el(box,'small');
     const reload=button(box,'刷新企业目录',()=>{
      if(valid()&&!busy&&!pending&&!visualReturnPending)void sync()
     });
     reload.type='button';
     watchIndustryControls(note,[reload],valid,'请刷新后查看本市企业。');
    }
    appendOccupation(box,false,previousOccupationFocus);
    appendOccupationPilot(box);
    appendOccupationServicePilot(box);
    appendOccupationMarketPilot(box);
    appendPopulationLifecyclePilot(box);
   }
   const r=card(towns[city],title+'　｜　地图已开放 '+capitals.length+' / '+cities.length+' 城，产业与就业联动');
   const center=q=>({...q,landmark:q.name,name:cityNames[q.city]+'市中心',kind:'city-center'});
   if(world63OwnerPlay){
    button(r,'规划到市中心',()=>{dialog.close();travel(center(capitals[city]))});
    button(r,'自驾导航',()=>{dialog.close();travel(center(capitals[city]),true)});
   }else{
    button(r,'搭车到市中心',()=>visit(city,([0,9,10][city]??0)));
    button(r,'自驾导航',()=>{dialog.close();travel(address(city,([0,9,10][city]??0)),true)});
   }
   const grid=el(body,'div');grid.className='sectors';
   industries.forEach((s,k)=>{
    const b=button(grid,s.place,()=>visit(city,k));
    el(b,'small',s.name)
   });
   const network=card(capitals.length===63?'全国远行':'十城远行',world63OwnerPlay?'按实际位置规划；有车次才安排乘车。机场和车站可在「找地点」查看。':'到市中心后步行进楼，或在交通里查找机场和高铁站。');
   const select=el(network,'select');select.setAttribute('aria-label','远行城市');
   capitals.forEach(q=>el(select,'option',cityNames[q.city]+' · '+q.theme).value=q.city);
   select.value=String(city);
   button(network,'到所选城市',()=>{dialog.close();travel(world63OwnerPlay?center(capitals[Number(select.value)]):capitals[Number(select.value)])});
   const guide=card('街区和乡镇',world63OwnerPlay?'选择街区或乡镇后，从实际位置规划路线。':'选择站点可直达，交通菜单提供逐站换乘。');
   const region=el(guide,'select');region.setAttribute('aria-label','选择街区');
   const areas=[...wards,...villages].filter(w=>w.city===city);
   areas.forEach((w,i)=>el(region,'option',w.name).value=i);
   button(guide,world63OwnerPlay?'规划到所选街区':'到站下车',()=>{dialog.close();travel(areas[region.value])});
   if(!data)return;
   const weather=data.weather[city];
   button(r,weather.sky+' · '+weather.consequence,()=>show(6));
   const district=data.districts[city];
   if(district.delayUntil>data.now){
    const row=card('有轨电车临时调整','乘客候车时间延长。'+(district.rides?.[13]===data.tick?'接驳已派单。':'有 4 个以上客座的营运车可以支援。'));
    button(row,'查看接驳委托',()=>show(9))
   }
   if(district.shuttleRiders)el(r,'p','接驳车累计接送 '+district.shuttleRiders+' 人次');
   const active=data.projects.filter(x=>x.city===city&&!x.finished);
   button(body,active.length?'街坊求助 · '+active.map(p=>p.title).join('、'):'发起街坊活动',()=>show(6));
   const localNotices=data.communityBulletins?.[city]??[];
   if(localNotices.length){
    const notes=card(towns[city]+'社区公告','来源：街坊议事登记 · 不公布参与者身份');
    const timestamp=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    for(const item of localNotices)
     el(notes,'p',timestamp.format(item.publishedAt)+' · '+item.name+' · '+(item.success?'已完成':'未达标')+'：'+item.summary);
   }
   el(body,'h3','城市消息');
   for(const item of data.news.slice(0,8))el(body,'p',item);
   if(!data.news.length)el(body,'p','各行各业正在营业，可以到招聘栏挑选工作。');
   return
  }
  const {me,firms,cases}=data,employer=firms[me.firm],work=me.work;
  if(tab===13||tab===11&&towns.length===3)return trafficDesk({data,card,el,button,sync});
  if(tab===12)return associationPanel({body,card,el,button,city,data,dialog,travel,sync,refresh:()=>show(12),page:associationPage,follow});
  if(tab===11)return schoolPanel({el,body,button,action,card,data,city,travel,dialog,show,person:studentId,setPerson:id=>studentId=id});
  if(tab===1&&me.exam){
   const e=me.exam,q=e.question;
   const box=card(firms[e.firm].name+' · 第 '+(e.done+1)+' / '+e.total+' 题',q.title);
   q.choices.forEach((label,answer)=>action(box,label,'exam',{op:'answer',firm:e.firm,role:e.role,answer,ticket:q.ticket}));
   action(box,'放弃考核','exam',{op:'cancel',firm:e.firm})
  }
  if(tab===10){
   const code=data.law;
   card('法典 · 第 '+code.revision+' 版',code.canEnact?'在任市长可签发或废止条文。':'查看当前生效的游戏条文。');
   for(const law of code.statutes){
    const row=card(law.name,law.enabled?law.classification+' · 已生效':'未生效');
    if(code.canEnact)action(row,law.enabled?'废止条文':'签发条文','legal',
     {op:'enact',statute:law.id,enabled:!law.enabled,revision:code.revision});
   }
   return
  }
  if(tab===9){
   const q=me.tram;
   const train=card(towns[q?.city??city]+' · 有轨电车值乘',q?
    '往返 '+q.leg+'/14 站 · '+q.riders+' 人次 · 还需在线值乘 '+Math.ceil((shiftMs-q.elapsed)/50000)+' 秒':
    '往返八站，交通从业者 20 元，其他居民 14 元。消耗 8 点体力，须在驾驶室累计四小时。');
   if(q){
    button(train,q.leg===14?'回驾驶室交班':'进入驾驶室',()=>{dialog.close();cab.start(q)},data.paused);
    action(train,'领取值乘津贴 '+q.amount,'linePay',{number:q.number},q.leg<14||q.elapsed<shiftMs);
    action(train,'放弃津贴并交班','releaseLine',{number:q.number})
   }else action(train,'接班驾驶电车','takeLine',{city},me.energy<8||!!me.work||!!me.assignment);
   const car=me.caravan,ride=me.ride;
   if(!car){
    const funds=data.account?.deposit||0;
    card(towns[city]+' · 汽车交易中心','按国内同级车型估价，计价单位为元。购车含首年保险和上牌。'+rentalTerms);
    const used=data.districts[city].preowned||[];
    if(used.length){
     el(body,'h3','本城二手车 · '+used.length+' 辆');
     for(const car of used){
      const q=secondHand(car,data.now),ref='used/'+city+'/'+car.listing+'/'+q.total;
      const row=card(fleet[car.model][0]+' · '+yuan(q.asking),'车龄 '+q.age+' 天 · 车况 '+car.condition+'% · 历史营运 '+car.priorTrips+' 单');
      if(world63OwnerPlay)el(row,'p',titleLabel(car,city));
      displayCar(row,car.model);
      if(restricted(row,car.model))continue;
      el(row,'p','过户 '+yuan(q.transfer)+' · '+(q.insurance?'续保 '+yuan(q.insurance):'原保险随车转入'));
      if(offer===ref){
       action(row,'确认过户 '+yuan(q.total),'buyUsed',{city,listing:car.listing,price:q.total},funds<q.total||!!data.account?.frozen);
       button(row,'取消',()=>{offer=null;render()})
      }else button(row,'购买二手车 '+yuan(q.total),()=>{offer=ref;render()},data.paused||funds<q.total||!!data.account?.frozen)
     }
     el(body,'h3','新车和日租')
    }
    const list=el(body,'select');list.setAttribute('aria-label','营运车型分类');
    groups.forEach((name,i)=>list.add(new Option(name,i)));
    list.value=String(fleetGroup);list.onchange=()=>{fleetGroup=Number(list.value);offer=null;render()};
    fleet.forEach(([name,,,,,seats,boxes],model)=>{
     if(modelGroup(model)!==fleetGroup)return;
     const q=quoteCar(model);
     const row=card(name+' · '+yuan(q.retail),q.category+' · '+seats+' 位乘客 · '+boxes+' 箱货');
     row.dataset.listing=model;displayCar(row,model);
     if(restricted(row,model))return;
     el(row,'small','购置税 '+yuan(q.tax)+'　首年保险 '+yuan(q.insurance)+'　上牌 '+yuan(q.registration)+'　常规保养 '+yuan(q.service));
     const short=q.total-funds;
     el(row,'p','落地 '+yuan(q.total)+(short>0?'，还差 '+yuan(short):''));
     for(const [type,label,price] of [['registerCar','全款购车',q.total],['rentCar','日租',q.daily]]){
      const ref=[city,model,type,price].join('/');
      if(offer===ref){
       el(row,'p',towns[city]+' · '+name+' · '+label+'，扣款后存款 '+yuan(funds-price));
       if(world63OwnerPlay)el(row,'p',type==='rentCar'?'车主仍为'+address(city,8).name+'，日租只取得使用权。':'购入后登记为本人家庭车辆。');
       action(row,'确认支付 '+yuan(price),type,{model,price,city},funds<price||!!data.account?.frozen);
       button(row,'取消',()=>{offer=null;render()})
      }else button(row,label+' '+yuan(price),()=>{offer=ref;render();body.querySelector('[data-listing="'+model+'"]').scrollIntoView({block:'nearest'})},data.paused||funds<price||!!data.account?.frozen)
     }
    });return
   }
   const [name,,,,,seats,boxes]=fleet[car.model];
   const rental=!!car.rentedUntil,expired=car.rentedUntil<=data.now,insurance=car.insuredUntil<=data.now;
   // Keep the saved value unchanged. A historic invalid prefix is not a verified plate.
   const displayPlate=parseFleetPlate(car.plate)?.city===car.city?car.plate:(car.plate||'无记录')+'（旧牌待核验）';
   const intro=card(displayPlate+'　'+name,towns[car.city]+' · '+seats+' 位 / '+boxes+' 箱 · 车况 '+car.condition+'% · '+car.deliveries+' 单 · 已收 '+car.income+' 元');
   if(world63OwnerPlay)el(intro,'p',titleLabel(car));
   displayCar(intro,car.model);
   const wet=car.waterIncident;
   if(world63OwnerPlay&&wet&&['wading','stalled','rescue-requested'].includes(wet.stage)){
    el(intro,'p',wet.stage==='rescue-requested'?(wet.depotRecoveredAt!=null?'车辆已实际回库，待维修':wet.shoreRecoveredAt!=null?'车辆已实际拖出水，待拖运回库及维修':wet.dispatch?.stage==='pulling'?'清障车正在实际牵引':wet.dispatch?.stage==='arrived'?'清障车已到干岸，等待实际回收':wet.dispatch?.stage==='enroute'?'清障车实际行驶途中':wet.dispatch?.stage==='claimed'?'救援单已认领，待清障车出发':'待实际救援 · 车辆仍停在原水域'):'车辆涉水 · 已停驶，保留真实耐久损失');
    el(intro,'p',wet.shoreRecoveredAt!=null?'车辆当前停在实际干岸位置，车况未自动恢复。':'请安全下车并步行或游泳回到入水点干岸。已登记申请不会自动移动车辆。');
    if(wet.stage!=='rescue-requested')button(intro,'申请车辆水域救援',async()=>{
     const scope=visualReturnScope;if(!scope||!await online.refresh()||scope!==visualReturnScope)return;
     const result=await sync({type:'vehicleWater',op:'requestRescue',plate:car.plate,purchased:car.purchased,revision:wet.revision,scope});
     if(result?.error)notice.textContent=result.error;
    },data.paused);
    button(intro,wet.depotRecoveredAt!=null?'导航至实际车库接收车位':wet.shoreRecoveredAt!=null?'导航至实际干岸停靠处':'导航至入水干岸',()=>{dialog.close();dispatchCar(car.model)});
    if(wet.depotRecoveredAt!=null){const type=rental?'returnCar':'serviceCar',price=quoteCar(car.model).service;
     button(intro,rental?'现场办理还车，不退当日租金':'现场维修 '+yuan(price),async()=>{const scope=visualReturnScope;if(!scope||!await online.refresh()||scope!==visualReturnScope)return;const result=await sync({type,plate:car.plate,...(rental?{}:{price})});if(result?.error)notice.textContent=result.error},data.paused);
    }
    return
   }
   if(rental)el(intro,'p',rentalTimeText(car.rentedUntil,data,{
    official:world63OwnerPlay||world63ReadOnly,offline:navigator.onLine===false
   }));
   else if(car.invoice)el(intro,'p',(car.paid?'二手车 · 过户总价 ':'自有车 · 购入总价 ')+yuan(car.paid??car.invoice.total)+' · '+(insurance?'保险到期':'保险剩余 '+Math.ceil((car.insuredUntil-data.now)/86400000)+' 天'));
   if(world63OwnerPlay&&fleet[car.model]?.[4]==='v-tow'){
    for(const q of data.vehicleRescueBoard??[]){
     const row=card('水域救援 · '+q.plate,q.stage==='waiting'?'等待清障车认领':q.stage==='hauling'?'实际干地拖运途中':q.stage==='shore-recovered'?'车辆已拖回干岸，待回库':q.stage==='pulling'?'已经连接 · 实际牵引途中':q.stage==='arrived'?'清障车已到干岸 · 尚未拖离':q.stage==='enroute'?'实际行驶途中':'已认领，待出发');
     const targetPoint=q.depot??q.entry;
     button(row,q.depot?'标记实际接收车位':'标记救援干岸',()=>{dialog.close();travel({name:q.depot?'已核验车辆接收车位':'涉水车辆救援干岸',x:targetPoint.x,y:targetPoint.y},true,'vehicle-rescue')});
     const submit=op=>async()=>{const scope=visualReturnScope;if(!scope||!await online.refresh()||scope!==visualReturnScope)return;const result=await sync({type:'vehicleWater',op,plate:q.plate,purchased:q.purchased,revision:q.revision,scope});if(result?.error)notice.textContent=result.error};
     if(q.stage==='waiting')button(row,'驾驶清障车认领',submit('claimRescue'),data.paused);
     else {if(q.stage==='arrived')button(row,q.shoreRecoveredAt!=null?'核验登记车库并开始拖运':'连接被救车辆',submit(q.shoreRecoveredAt!=null?'beginHaul':'hookRescue'),data.paused);else if(q.stage==='pulling')button(row,'小步行驶后确认牵引',submit('pullRescue'),data.paused);else if(q.stage==='shore-recovered')button(row,'核验登记车库并开始拖运',submit('beginHaul'),data.paused);else if(q.stage==='hauling'){button(row,'小步行驶后确认拖运',submit('haulCheckpoint'),data.paused);button(row,'确认实际进入车库车位',submit('unloadDepot'),data.paused)}else{button(row,'记录当前行驶位置',submit('rescueCheckpoint'),data.paused);button(row,'确认实际到达干岸',submit('arriveRescue'),data.paused)}button(row,'退回救援单',submit('releaseRescue'),data.paused)}
    }
   }
   if(!ride){
    if(!restricted(intro,car.model))button(intro,world63OwnerPlay?'导航去提车':'驾驶营运车',()=>{dialog.close();dispatchCar(car.model)},expired||insurance);
    if(rental)action(intro,'还车，不退当日租金','returnCar',{plate:car.plate});
    else{
     const {service}=quoteCar(car.model),minimum=usedValue(car,data.now);
     if(insurance)action(intro,'续保一年 '+yuan(car.invoice.insurance),'insureCar',{plate:car.plate});
     action(intro,'保养 '+yuan(service),'serviceCar',{plate:car.plate,price:service},car.condition===100);
     if(offer===car.plate){
      action(intro,'确认转让 '+yuan(minimum),'sellCar',{plate:car.plate,minimum});
      button(intro,'取消',()=>{offer=null;render()})
     }else button(intro,'转让收回 '+yuan(minimum),()=>{offer=car.plate;render()});
     el(intro,'p','车行按原始裸车价、车龄、车况和接单次数估价。税费和保险不退。')
    }
    el(body,'p','签约后由车队自动执行，包括离线期间。每班更新货源，物流从业者节省两成时间。专用车辆还可承接本城公共委托。');
    for(const q of data.rideBoard){
     const row=card(q.title+' · '+q.pay+' 元',(q.effect==='shuttle'?'交通枢纽 · '+q.seats+' 位乘客':firms[q.origin].name+' → '+firms[q.destination].name)+' · '+(q.service|| (q.boxes?q.boxes+' 箱':q.client+' 等 '+q.seats+' 人')));
     const fits=q.seats<=seats&&q.boxes<=boxes;
     action(row,fits?'接单 · 约 '+Math.ceil(q.seconds*(employer?.sector===8?.8:1))+' 秒':'运力不足','acceptRide',{tick:q.tick,kind:q.kind,disruption:q.disruption},!fits||car.condition<10)
    }
   }else{
    const row=card(ride.title,ride.received?'已签收':ride.delayed?'天气影响，等待放行':'车队在途 · 预计 '+Math.max(0,Math.ceil((ride.due-data.now)/50000))+' 秒后签收');
    button(row,'前往收货单位',()=>visit(car.city,ride.destination%12));
    if(ride.received)action(row,'收取运费 '+ride.escrow,'claimRide');
    else action(row,'将订单和运费转给货运站','abandonRide')
   }
   return
  }
  if(tab===8){
   for(const q of data.streetAlerts||[])if(q.city===city&&!q.mine){
    const scene=card('有轨电车 · 现场求助','有乘客干扰驾驶，可协助现场处置。');
    if(!q.team)action(scene,'协助疏导 · 5 体力','interveneRide',{number:q.number,help:'team'});
    if(!q.aid)action(scene,'联系急救 · 5 体力','interveneRide',{number:q.number,help:'aid'})
   }
   const {units,call:q}=data.services[city],u=me.unit;
   const intro=card(towns[city]+' · 联合勤务',u?towns[u.city]+branches[u.branch].name+' · '+branches[u.branch].posts[u.role]+' · 成功协作 '+(me.record[u.branch]||0)+' 次':'队籍独立于本职工作。居民也能参与，专长影响体力和效率。参与行动前报到可领取勤务津贴。');
   if(u){
    const a=me.assignment;
    if(a){
     el(intro,'p',(a.done?'协作已完成':'请参与本队行动')+' · '+careerShiftDisplay.remainingText(careerTiming(a.elapsed)));
     action(intro,'领取勤务津贴 '+a.amount,'dutyPay',{},!a.done||a.elapsed<shiftMs);
     action(intro,'放弃本次津贴','cancelDuty')
    }else if(u.city===city&&q&&!q.result&&!q.mine&&q.progress[u.branch]<2){
     action(intro,'报到值勤 · 四小时 '+(14+u.role*2),'reportIn',{},!!work||me.energy<5)
    }
    if(u.role!==4)action(intro,'申请任命 · 需三次协作','appoint',{},!(me.record[u.branch]>=3));
    action(intro,'离队','resign',{},!!a)
   }
   if(q){
    const d=calls[q.kind],args={call:q.id,city};
    const box=card(d.name+' · '+(q.result||'剩余 '+(q.due-data.tick)+' 班'),d.story);
    button(box,'前往'+industries[d.sector].place,()=>visit(city,d.sector));
    q.progress.forEach((n,b)=>{
     const row=el(box,'div');el(row,'small',branches[b].name+' '+n+'/2');
     if(q.result||n===2)return;
     if(!q.mine&&(u?.city!==city||u.branch===b))
      action(row,d.actions[b],'assist',{...args,branch:b});
     if(u?.city===city&&u.role===4&&q.priority==null)
      action(row,'优先调车 18','dispatch',{...args,team:b})
    });
    if(!q.result&&q.assigned&&!q.mine)action(box,'拒绝调派','decline',args);
    if(q.mine)el(box,'p',q.mine.declined?'已拒绝':'你的贡献 '+q.mine.points);
    for(const line of q.lines)el(box,'small',line)
   }
   branches.forEach((b,i)=>{
    const box=card(b.name,'主管 · '+units[i].leader);
    button(box,'前往'+b.name,()=>{
     if(!i)return visit(city,1);
     dialog.close();travel(post(city,i))
    });
    if(!u)for(let k=0;k<4;k++)action(box,'报名'+b.posts[k],'enlist',{city,branch:i,role:k})
   });
   return
  }
  if((tab===3||tab===7)&&me.outing){
   const q=me.outing;
   const walk=card('与'+q.name+'同行','约好在'+q.destination+'见面 · 还剩 '+Math.max(0,Math.ceil((q.until-data.now)/50000))+' 秒');
   button(walk,'继续跟上',()=>{dialog.close();resumeOuting(q.id)});
   action(walk,'提前道别','outing',{op:'leave',resident:q.id})
  }
  if(tab===7){
   const format=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
   if(data.reunions?.total){
    const schedule=card('街坊约定','使用世界时间；到了约定时间仍需当面赴约。');
    for(const q of data.reunions.entries){
     const row=el(schedule,'div');
     el(row,'p',q.name+' · '+format.format(q.at)+' · '+(q.state==='ready'?'可以赴约':'还未到时间'));
     if(q.state==='ready')button(row,'去找'+q.name,()=>{dialog.close();resumeOuting(q.resident)});
     action(row,'取消约定','outing',{op:'cancelReunion',resident:q.resident,at:q.at});
    }
    if(data.reunions.total>data.reunions.entries.length)
     el(schedule,'small','先显示最早的 '+data.reunions.entries.length+' 项，共 '+data.reunions.total+' 项。');
   }
   if(data.appointmentHistory?.length){
    const recent=card('近期街坊约定','仅自己可见 · 按处理时间从近到远');
    for(const q of data.appointmentHistory)
     el(recent,'p',q.name+' · 原约 '+format.format(q.at)+' · '+(q.status==='kept'?'已赴约':'已取消'));
   }
   if(me.letter){
    const q=me.letter,box=card(q.by+'托你给'+q.name+'带话',q.line);
    button(box,'去找'+q.name,()=>{dialog.close();resumeOuting(q.to)});
    button(box,'去找委托人',()=>{dialog.close();resumeOuting(q.from)})
   }
   if(me.letterJournal?.length){
    const delivered=card('带话记录','仅自己可见 · 不保存原口信正文');
    for(const q of me.letterJournal)
     el(delivered,'p',q.by+' → '+q.name+' · '+format.format(q.at)+' · '+(q.status==='delivered'?'已转告':'已告知无法代转'));
   }
   if(me.routineSightings?.length){
    const sightings=card('街坊见闻','仅自己可见 · 这是见面时的记录，不代表对方现在在哪里。');
    for(const q of me.routineSightings)
     el(sightings,'p',q.name+' · '+format.format(q.at)+' · '+q.activity+(q.job?' · 职业档案：'+q.job:''));
   }
   const memories=Object.entries(me.streetBonds||{}).filter(([,q])=>q.memory&&q.name)
    .sort((a,b)=>b[1].at-a[1].at).slice(0,6);
   if(memories.length){
    const notes=card('街坊近况','最近来往的街坊 · 见面时可以接着聊');
    for(const [,q] of memories)el(notes,'p',q.name+' · 交情 '+q.trust+'　'+q.memory);
   }
   if(me.railHistory?.length){
    const itinerary=card('已完成的铁路行程','仅自己可见 · 世界时间');
    for(const q of me.railHistory){
     const mode=connections.find(l=>l.name===q.line&&['普通铁路','高铁'].includes(l.mode)&&
      l.path.includes(q.from)&&l.path.includes(q.to))?.mode??'铁路';
     el(itinerary,'p',mode+' · '+q.line+' · '+q.from+' → '+q.to+' · '+format.format(q.arrivedAt)+' 到站');
    }
   }
   const passengers=Object.entries(me.railContacts||{}).sort((a,b)=>b[1].at-a[1].at);
   if(passengers.length){
    const cabin=card('旅途相识','每位乘客都有自己的安排，去程或返程都有可能重逢。');
    for(const [route,n] of passengers)el(cabin,'p',(n.line?n.line+' '+n.from+' → '+n.to:route.split('/')[0])+' · '+n.name+' · 交情 '+n.trust+'　'+n.memory)
   }
   const matches=card('街坊约赛 · 90 秒','应约后，由发起人确认开赛。争物赛双方各持一件同类物品，胜者取得对方的一件。');
   const available=data.challenges||[];
   if(!available.some(q=>q.mine||q.joined)){
    for(const kind of ['race','tug'])action(matches,'约'+challenges[kind].name,'issueChallenge',{kind,city});
    for(const [i,n] of Object.entries(me.bag||{}))if(n>0&&industries[i])
     action(matches,'争物赛 · '+industries[i].product,'issueChallenge',{kind:'seize',city,item:Number(i)})
   }
   button(matches,'刷新约赛',()=>sync());
   for(const q of available){
    const args={number:q.number,kind:q.kind,item:q.item};
    const label=towns[q.city]+' '+challenges[q.kind].name+(q.item==null?'':' · '+industries[q.item].product);
    if(q.mine){
     if(q.pending)action(matches,'确认开赛 · '+label,'acceptChallenge',args);
     action(matches,'取消 · '+label,'cancelChallenge',args)
    }else if(q.joined)action(matches,'退出 · '+label,'declineChallenge',args);
    else action(matches,'应约 · '+label,'joinChallenge',args)
   }
   const welcome=card('通讯录 · '+data.contacts.length+' 位熟人','在招聘栏或当面认识新街坊。每天一件家事，一人办妥就会通知其他熟人。');
   button(welcome,'认识同事',()=>show(1));
   for(const q of data.contacts){
    const box=card(q.name+' · '+q.mentor+'　交情 '+q.trust,q.cityName+' · '+firms[q.firm].name+' · '+(q.activity||'休息中'));
    box.className='contact';
    el(box,'small',profileLine(residentProfile('civic-'+q.index,residentAgeTime())));
    const args={resident:q.index};
    el(box,'blockquote',q.done?'今天这件家事已经办妥。':q.story);
    if(!q.done){
     const trained={school:5,clinic:4,resume:11,garden:10,errand:8}[q.kind]===employer?.sector;
     action(box,trained?q.label.split(' · ')[0]+' · 专长 5 体力':q.label,'helpNeighbor',{...args,day:q.day,kind:q.kind})
    }
    if(me.bag?.[6])action(box,'一起用餐','shareMeal',args,me.friends[q.index].tick===data.tick);
    if(q.trust>=2||q.mealFavorAvailable){
     if(q.trust>=2&&q.kin&&!q.met)action(box,'认识家人 '+q.kin,'introduceFriend',args);
     if(q.cooldown)el(box,'small',q.cooldown+' 班后可再请托');
     else{
      if(q.mealFavorAvailable??q.trust>=2)action(box,'请街坊一起吃饭','askFavor',args,!!work||me.energy>80);
      if(q.trust>=2&&me.firm===q.firm)action(box,'请教工作','hireMentor',args)
     }
     if(q.tip)button(box,q.tip.text,()=>{at(firms[q.tip.target]);show(1)})
    }
   }
   el(body,'h3','收到的口信');
   for(const letter of me.letters||[])el(body,'p',letter);
   return
  }
  if(tab===6){
   const d=data.districts[city],projects=data.projects.filter(x=>x.city===city);
   const intro=card(towns[city]+' · 街坊议事','社区信心 '+d.support+' / 100　我的志愿履历 '+(me.service||0)+' 次');
   const q=data.weather[city];
   const post=card(q.sky+' · '+q.kind,q.consequence+(d.buildDue?' · '+d.improvement+'施工中':''));
   button(post,'去货运站',()=>visit(city,8));
   if(q.alert&&q.need){
    const args={city,start:q.start};
    el(post,'p','应急准备 '+(5-q.need)+'/5 · 物流、营造和农业职工一次可做三份');
    action(post,'支援现场 · 10 体力','prepareRoad',args,me.energy<10||me.emergency===data.tick);
    if(me.bag?.[6])action(post,'送一份餐 · 进度 +2','supplyDepot',args)
   }
   if(employer?.city===city&&employer.sector===9&&work?.done&&!work.project&&!d.buildDue&&!q.built)
    action(post,'申请财政改造 300 · 两周通行','buildBypass',{city});
   for(const [until,title] of [['fairUntil','周末街市营业中'],['schoolUntil','夜校学费减半'],['mealsUntil','夜班食堂供餐中'],['housingUntil','临时床位开放']])
    if(d[until]>data.tick)el(intro,'small',title+' · 剩余 '+(d[until]-data.tick)+' 班');
   if(d.housingUntil>data.tick)action(intro,'去安置点休息','rest',{city},!!work||me.rested===data.tick||me.energy>=100);
   const nightSchoolTexts=(box,x)=>{
    if(x.kind!=='library')return;
    for(const r of data.culture?.nightReadings?.filter(q=>q.project===x.id)??[]){
     if(r.adopted){
      const section=el(box,'details');
      el(section,'summary','自选读物 · 《'+r.title+'》 · '+r.pen);
      const copy=el(section,'p',r.body);copy.style.whiteSpace='pre-wrap';copy.style.overflowWrap='anywhere';
      el(section,'small','第 '+r.revision+' 版 · '+r.rights+'。自选阅读，不计课程学分。');
     }else if(r.mayAdopt)
      action(box,'选入自选读物 · 《'+r.title+'》','culture',{op:'adoptReading',project:x.id,number:r.number,confirm:'night-school-choice'});
    }
   };
   for(const x of projects.filter(p=>!p.finished)){
    const box=card(x.title+' · '+x.contact+' 联络',x.why+'。剩余 '+(x.due-data.tick)+' 班。');
    const bar=el(box,'progress');bar.max=x.goal;bar.value=x.progress;
    el(box,'small','进度 '+x.progress+' / '+x.goal+'　我的贡献 '+x.contributed);
    const args={project:x.id};
    button(box,'去现场',()=>visit(city,x.sector));
    if(!x.volunteered){
     action(box,'当志愿者','volunteer',args,me.energy<10);
     if(x.kind==='library'&&(employer?.sector===5||me.training?.[me.firm]))action(box,'来讲一堂课','tutor',args);
     const home=me.homeTitle??(me.lease?.until>=x.due?me.lease:null);
     if(x.kind==='shelter'&&x.due>data.tick&&home?.city===city&&!(home.sharedUntil>data.tick))action(box,'借出客房','openRoom',args);
     if(employer?.sector===8&&work?.done)action(box,'调接驳车 · 6','busSeats',args,work.shuttle)
    }
    if(me.bag?.[6])action(box,'捐一份餐','donate',args);
    if(me.bag?.[7])action(box,'用面粉做点心','cook',args);
    if(!me.bag?.[6]&&!me.bag?.[7])button(box,'去市集备货',()=>show(5));
    if(employer?.city===city&&!employer.publicOffice&&employer.sector===0&&me.role>=2&&work?.done&&!x.grant)
      action(box,'拨付公款 60','grant',args);
    firms.forEach((f,i)=>{if(f.mine&&f.open&&!f.sealed&&!x.sponsors.includes(i))
     action(box,f.name+' 赞助 40','sponsor',{...args,firm:i})});
    for(const msg of x.messages)el(box,'small',msg);
    nightSchoolTexts(box,x)
   }
   const org=card('我想发起活动','每天一次。报名志愿服务消耗 10 体力，捐赠会从随身物品扣除，不达标也不会返还。');
   for(const [kind,name] of Object.entries({kitchen:'夜班食堂',shelter:'临时安置点',festival:'周末街市',library:'街坊夜校'})){
    if(!projects.some(p=>p.kind===kind&&!p.finished))action(org,name,'organize',{kind,city},me.nextProject>data.tick)
   }
   for(const x of projects.filter(p=>p.finished)){
    const box=card(x.title+' · '+(x.success?'完成':'未达标'),x.outcome);nightSchoolTexts(box,x)
   }
   if(me.communityHistory?.length){
    const records=card('我的社区参与','已结束活动 · 仅自己可见');
    const when=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    for(const q of me.communityHistory){
     const place=towns[q.city]??'街坊';
     el(records,'p',place+' · '+q.title+' · '+when.format(q.at)+' · '+(q.success?'已完成':'未达标')+
      ' · 我的贡献 '+q.points+' 点'+(q.volunteered?'（含志愿服务）':''));
    }
   }
   return
  }
  if(tab===5){
   if(world63OwnerPlay&&(!data.account||data.account.deposit===0)){
    const bank=card(data.account?'原耽银行未存款':'还未开立原耽银行账户',
     '市集购物使用银行存款。注册奖励在官网钱包，存入银行后可在这里使用。');
    const bankLink=el(bank,'a','前往原耽银行');
    bankLink.href='/bank';bankLink.target='_blank';bankLink.rel='noopener noreferrer';
   }
   const meName=online.alias().slice(0,5);
   const row=card('街坊市集'+(meName?' · 我是 '+meName:''),'附近 '+online.nearby().length+' 人 · 体力 '+(me.energy??70)+' / 100');
   for(const n of online.nearby())el(row,'small',n.name+(n.vehicle?' 正在开车':' 在附近 · '+profileLine(n.avatar)));
   const marketScope=visualReturnScope,marketCity=city,marketActor=me.cid,marketGeneration=roleGeneration(data);
   const streetStallTicket={...volunteerScope(),snapshot:data,city:marketCity,anchor:row};
   const stallPhase=world63OwnerPlay&&!world63ReadOnly&&!data.preview?streetStallCheckout.phase(streetStallTicket):'ready';
   if(stallPhase==='verify'){
    el(row,'p','上一笔街摊交易结果未确认，请先只读核对原摊位货款、库存与银行余额。');
    button(row,'只读刷新街摊账目',()=>streetStallCheckout.verify(streetStallTicket),busy||!streetStallViewCurrent(streetStallTicket));
   }else if(stallPhase==='busy')el(row,'p','上一笔街摊交易正在核对，暂不重复提交。');
   const stallBlocked=world63OwnerPlay&&!world63ReadOnly&&!data.preview&&(stallPhase!=='ready'||!streetStallViewCurrent(streetStallTicket));
   let marketPending=false;
   const counter=async(op,params,type='stall')=>{
    // The ordinary formal market must not queue a second click or resume a
    // different role's old card after the asynchronous location preflight.
    if(type==='stall'&&world63OwnerPlay){
     if(world63ReadOnly||data?.preview!==false)return {error:'当前角色待正式确认，未提交街摊操作。'};
     return streetStallCheckout.purchase(streetStallTicket,{type,op,...params})
    }
    if(type!=='produce'||!world63OwnerPlay){
     await online.refresh();
     return sync({type,op,...params})
    }
    const otherModal=()=>Array.from(document.querySelectorAll('dialog[open]')).some(sheet=>sheet!==dialog&&sheet.matches(':modal'));
    const current=()=>row.isConnected&&dialog.open&&tab===5&&city===marketCity&&
     !document.hidden&&!otherModal()&&!!marketScope&&visualReturnScope===marketScope&&
     !!data?.me&&data.me.cid===marketActor&&roleGeneration(data)===marketGeneration&&!data.paused;
    const fail=message=>{
     if(row.isConnected&&dialog.open)notice.textContent=message;
     return {error:message}
    };
    if(marketPending||busy||!current())return fail('市集状态正在核对或已改变，本次未提交。');
    marketPending=true;
    let interrupted=false;
    const inspect=()=>{if(!current())interrupted=true};
    const close=()=>{interrupted=true};
    document.addEventListener('visibilitychange',inspect);
    document.addEventListener('focusin',inspect);
    dialog.addEventListener('close',close);
    try{
     notice.textContent='正在核对本次市集操作…';
     const needsFooting=op!=='eatFruit'&&op!=='cook';
     const refreshed=await online.refresh();
     if(interrupted||!current()||busy||needsFooting&&(!refreshed||!online.confirmedFooting()))
      return fail('位置或市集状态已改变，本次未提交。请重新选择。');
     // No queued or automatic replay: the existing sync owns the one request
     // ID, quote, bank debit and response for this explicit action.
     return await sync({type,op,...params})
    }catch{
     return fail('未确认本次市集结果，请重新核对。');
    }finally{
     document.removeEventListener('visibilitychange',inspect);
     document.removeEventListener('focusin',inspect);
     dialog.removeEventListener('close',close);
     marketPending=false;
    }
   };
   if(towns.length>3){
    const own=me.stall;
    if(own){
     const r=card('我的街摊 · '+industries[own.item].product,'单价 '+own.price+' 元 · 余 '+own.left+' 份 · 已售 '+own.sold+' 份 · 待收 '+own.till+' 元');
     if(own.story)el(r,'p',own.story);
     if(own.last)el(r,'small','上位顾客 · '+own.last);
     for(const [op,label] of [['restock','补一份'],['collect','收款'],['close','收摊并结算']]){
      button(r,label,()=>counter(op,{number:own.number}),data.paused||stallBlocked)
     }
    }
    for(const q of data.stalls||[])if(!q.mine&&q.city===city){
     const r=card('街摊 '+q.number+' · '+industries[q.item].product,'走到摊位旁交易 · 余 '+q.left+' 份');
     button(r,'当面买一份 · '+q.price+' 元',()=>counter('buy',{number:q.number,price:q.price}),data.paused||!q.left||stallBlocked)
    }
    if(!own)el(row,'p','先向下方商铺备货，再选背包商品定价，在脚下摆摊。每班有街坊来询价。')
   }
   if(data.itemLoans?.borrowed){
    const q=data.itemLoans.borrowed,box=card('临时借用 · '+industries[q.item].product,'这件物品不属于你的可出售库存，结束后请当面归还。');
    const details=el(box,'details');
    el(details,'summary','查看借物');
    el(details,'p','当前保管：'+industries[q.item].product+' · 归还时请在「善意行动」选择出借者。');
   }
   if(data.itemLoans?.lent)el(row,'small','已借出：'+industries[data.itemLoans.lent.item].product+' · 等待归还');
   farmPanel({city,data,fieldMode,scope:visualReturnScope,button,card,el,dialog,travel,online,sync,reading:()=>busy,current:(snap,key)=>!busy&&data?.me?.farmRevision===snap.me.farmRevision&&key===visualReturnScope&&data?.farmAccess?.scope===key&&!data?.paused});
   marketCard({city,data,button,card,el,dialog,travel,counter,selected:selectedStand});
   const roomInfo=home=>{
    const unit=unitAt?.(home);
    return unit?unit.name+' · '+unit.floor+'楼 '+unit.room+'室 · 全楼 '+unit.capacity+' 户':'暂无楼栋门牌资料'
   };
   const homeTiming=world63OwnerPlay?homeLeaseTiming(data):null;
   const formalMarketScope=world63OwnerPlay&&!data.preview&&!!visualReturnScope&&data.visualReturnScope===visualReturnScope&&!document.hidden;
   const validMarketUnit=unit=>Number.isSafeInteger(unit)&&unit>=0&&!!wards[unit];
   const validMarketPrice=value=>Number.isSafeInteger(value)&&value>=0;
   const formalMarket=formalMarketScope&&data.homeMarket&&Number.isSafeInteger(data.homeMarket.revision)&&data.homeMarket.revision>=0&&
    Array.isArray(data.homeMarket.quotes)&&data.homeMarket.quotes.every(q=>Array.isArray(q)&&q.length===3&&validMarketUnit(q[0])&&validMarketPrice(q[1])&&validMarketPrice(q[2]))&&
    (data.homeMarket.sale===null||!!data.homeMarket.sale&&validMarketUnit(data.homeMarket.sale.unit)&&Number.isSafeInteger(data.homeMarket.sale.serial)&&data.homeMarket.sale.serial>=0&&validMarketPrice(data.homeMarket.sale.price));
   // Reuse only the unchanged selection and explicit quote. No auto-submit.
   // Drop it on a balance, inventory, role or housing revision change.
   const viewSignature=formalMarket?homeMarketViewSignature(data,city):null;
   const signature=viewSignature&&!(me.lease?.until>data.tick)?viewSignature:null;
   if(world63OwnerPlay&&!data.preview&&!signature)currentListing=null;
   if(signature&&currentListing?.signature===signature&&homeMarketCheckout.phase({...volunteerScope()})==='ready'){
    body.append(currentListing.node)
   }else if(data.preview&&data.homeMarket||formalMarket){
    const {sale,quotes,revision}=data.homeMarket;
    const market=card(data.preview?'公寓交易 · 隔离试玩':'公寓交易', (data.preview?'使用试玩账户结算。':'使用原耽银行存款结算。每栋仅挂牌所示的一户。')+'每名角色限租或购一套。租期为含当前班在内的 42 班，预付租金。营造社回购价为购入价的九折，取整到元。');
    const marketPreview=data.preview===true;
    const marketScope=marketPreview?null:visualReturnScope;
    const marketIdentity=marketPreview?null:{...volunteerScope(),signature:viewSignature,city,anchor:market};
    const marketTicket=()=>({...marketIdentity,snapshot:data});
    const marketPhase=()=>marketPreview?'ready':homeMarketCheckout.phase(marketTicket());
    if(!marketPreview)currentListing=signature&&marketPhase()==='ready'?{signature,node:market}:null;
    const prompt=el(market,'div');
    if(!data.preview&&marketPhase()==='verify'){
     el(market,'p','上一笔住房交易结果未确认，请先核对原住房权属及银行流水。');
     button(market,'只读刷新住房账目',()=>homeMarketCheckout.verify(marketTicket()));
    }
    const confirmOffer=(op,unit,price,serial)=>{
     if(!marketPreview&&!homeMarketViewCurrent(marketTicket()))return;
     if(marketPreview&&data.preview!==true)return;
     prompt.replaceChildren();
     const label={rent:'租住七天',buy:'购入',sell:'售回'}[op],home=apartment(unit);
     el(prompt,'p',cityNames[home.city]+' · '+home.name+' · '+label+'，'+(op==='sell'?'收入 ':'支付 ')+price+' 元');
     if(typeof roomInfo==='function')el(prompt,'small',roomInfo(home));
     const available=data.account?.deposit;
     const after=available+(op==='sell'?price:-price);
     const usable=(data.preview||!!marketScope)&&!data.paused&&!data.account?.frozen&&Number.isSafeInteger(available)&&
      Number.isSafeInteger(after)&&after>=0;
     if(usable)el(prompt,'p',(data.preview?'试玩存款 ':'银行存款 ')+available+' 元 · 交易后剩余 '+after+' 元');
     if(op==='rent')el(prompt,'small',data.preview?'预付七天租金，到期不自动续费。':'含当前班共 42 班，到期不自动续费。');
     if(op==='buy'){
      const returnPrice=Math.floor(price*9/10);
      if(!data.preview)el(prompt,'small','临时安置期间、营造社停业或资金不足时，暂不能售回。');
      el(prompt,'small','按当前规则可售回 '+returnPrice+' 元，买卖差额 '+(price-returnPrice)+' 元。')
     }
     if(!Number.isSafeInteger(available)||!Number.isSafeInteger(after)||data.account?.frozen)el(prompt,'small','请先检查账户状态');
     else if(op!=='sell'&&data.account.deposit<price)el(prompt,'small','存款不足，还差 '+(price-data.account.deposit)+' 元');
     const args={op,unit,price,revision,...(op==='sell'?{serial}:{})};
     const confirm=button(prompt,'确认'+label,()=>{
      if(confirm.disabled||!confirm.isConnected)return;
      confirm.disabled=true;
      if(marketPreview){if(data.preview===true)void sync({type:'homeMarket',...args}).finally(()=>{confirm.disabled=false});return}
      // A connected cached prompt alone does not establish an authorized
      // transaction. Re-check the original opening role, view, and live quote.
      const ticket=marketTicket();
      if(!homeMarketViewCurrent(ticket)){notice.textContent='当前住房身份、报价或场景未确认，请重新打开。';return}
      void homeMarketCheckout.purchase(ticket,args).finally(()=>{if(confirm.isConnected&&homeMarketViewCurrent(ticket))
       confirm.disabled=homeMarketCheckout.phase(ticket)!=='ready'});
     },!usable||marketPhase()!=='ready');
     button(prompt,'取消',()=>prompt.replaceChildren());
     if(!data.preview)prompt.scrollIntoView({block:'nearest'})
    };
    if(sale){
     const home=apartment(sale.unit);
     el(market,'p','自有住房 · '+cityNames[home.city]+' · '+home.name);
     if(typeof roomInfo==='function')el(market,'small',!sale&&!me.lease?.floor?'原有租约 · 1楼入口':roomInfo(home));
     button(market,'回公寓',()=>{dialog.close();travel(data.preview?home:{...home,kind:'rented-apartment'})});
     action(market,'休息','rest',{},!!work||me.rested===data.tick||me.energy>=100);
     if(me.homeTitle?.sharedUntil>data.tick)el(market,'p','客房临时安置还剩 '+(me.homeTitle.sharedUntil-data.tick)+' 班，结束后可售回');
     else button(market,'售回 '+sale.price+' 元',()=>confirmOffer('sell',sale.unit,sale.price,sale.serial),data.paused)
    }else if(!data.preview&&me.lease?.until>data.tick&&homeTiming?.active!==true){
     // The ordinary GET can carry an older saved tick than its signed clock.
     el(market,'p',homeLeaseTimingText(homeTiming));
    }else if(me.lease?.until>data.tick){
     const home=apartment(me.lease.unit);
     el(market,'p','已租住 '+home.name+' · '+(data.preview?'剩余 '+(me.lease.until-data.tick)+' 班':homeLeaseTimingText(homeTiming)));
     if(typeof roomInfo==='function')el(market,'small',!sale&&!me.lease?.floor?'原有租约 · 1楼入口':roomInfo(home));
     button(market,'回公寓',()=>{dialog.close();travel(data.preview?home:{...home,kind:'rented-apartment'})});
     action(market,'休息','rest',{},!!work||me.rested===data.tick||me.energy>=100)
    }else{
     const region=el(market,'select'),order=el(market,'select'),list=el(market,'select'),detail=el(market,'div');
     order.setAttribute('aria-label','房源排序');
     el(order,'option','按片区排列').value='area';
     el(order,'option','租金从低到高').value='rent';
     region.setAttribute('aria-label','住房城市');list.setAttribute('aria-label','房源');
     cityNames.forEach((name,i)=>el(region,'option',name).value=i);region.value=String(city);
     list.onchange=()=>{
      prompt.replaceChildren();detail.replaceChildren();
      const offer=list.value!==''&&quotes.find(([unit])=>unit===Number(list.value));
      if(!offer){el(detail,'p','本市暂无空房');return}
      const [unit,rent,buy]=offer;
      if(typeof roomInfo==='function')el(detail,'p',roomInfo(apartment(unit)));
      button(detail,'租七天 '+rent+' 元',()=>confirmOffer('rent',unit,rent),data.paused);
      button(detail,'购买 '+buy+' 元',()=>confirmOffer('buy',unit,buy),data.paused)
     };
     region.onchange=()=>{
      list.replaceChildren();
      const units=quotes.filter(([unit])=>wards[unit].city===Number(region.value));
      if(order.value==='rent')units.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
      for(const [unit,rent] of units)el(list,'option',wards[unit].name+' · 七天 '+rent+' 元').value=unit;
      list.disabled=!units.length;
      list.onchange()
     };
     order.onchange=region.onchange;region.onchange()
    }
    market.append(prompt);
   }else if(world63OwnerPlay?homeTiming?.active===true:me.lease?.until>data.tick){
    const home=apartment(me.lease.unit);
    const lease=card(cityNames[home.city]+' · '+home.name,world63OwnerPlay?homeLeaseTimingText(homeTiming):'租期还剩 '+(me.lease.until-data.tick)+' 班');
    el(lease,'p',world63OwnerPlay&&!data.preview&&!me.lease?.floor?'原有租约 · 1楼入口':roomInfo(home));
    button(lease,'回公寓',()=>{dialog.close();travel(world63OwnerPlay?{...home,kind:'rented-apartment'}:home)});
    action(lease,'休息','rest',{},!!work||me.rested===data.tick||me.energy>=100)
   }else if(world63OwnerPlay&&!data.preview){
    // No quote does not prove vacancy. Never resurrect the preview lease command.
    const waiting=card('公寓交易','正式租售报价暂未核实；不能据此判断本市是否有空房。等待与正式住房服务同步后再交易。');
    if(me.lease)el(waiting,'small',homeLeaseTimingText(homeTiming));
    if(formalMarketScope&&validMarketUnit(me.homeTitle?.unit)){
     const home=apartment(me.homeTitle.unit),owned=card('自有住房 · '+cityNames[home.city]+' · '+home.name,'本人现有住房登记；售回报价暂未核实。');
     el(owned,'p',roomInfo(home));
     button(owned,'回公寓',()=>{dialog.close();travel({...home,kind:'rented-apartment'})});
     action(owned,'休息','rest',{},!!work||me.rested===data.tick||me.energy>=100)
    }
   }else{
    if(world63OwnerPlay&&me.lease)el(row,'small',homeLeaseTimingText(homeTiming));
    const rent=card('租住公寓','七个游戏日 60 元，预付后不自动续租。');
    const region=el(rent,'select');region.setAttribute('aria-label','租房城市');
    cityNames.forEach((name,i)=>el(region,'option',name).value=i);region.value=String(city);
    const list=el(rent,'select');list.setAttribute('aria-label','可租住房');
    const note=el(rent,'small');
    const address=el(rent,'p');address.setAttribute('aria-live','polite');
    list.onchange=()=>{
     address.textContent=list.value===''?'本市暂无可租房源':roomInfo(apartment(Number(list.value)))
    };
    const apply=button(rent,'租住七天',()=>{
     if(list.value===''||apply.disabled)return;
     const unit=Number(list.value);
     if(wards[unit]?.city!==Number(region.value)||data.occupied.includes(unit))return;
     return sync({type:'lease',unit})
    });
    region.onchange=()=>{
     const target=Number(region.value);list.replaceChildren();
     wards.forEach((ward,n)=>{if(ward.city===target&&!data.occupied.includes(n))el(list,'option',ward.name).value=n});
     note.textContent=target<towns.length?'由本市营造社出租':'市属公寓，租金进入公共财政';
     list.disabled=!list.options.length;list.onchange();
     apply.disabled=!list.options.length||data.paused||world63OwnerPlay&&!!me.lease&&!homeTiming
    };
    region.onchange()
   }
   const careStatus=world63OwnerPlay?clinicCareReadout(data.firms?.[city*12+4],city):null;
   if(careStatus)el(row,'p',careStatus.note);
   action(row,'医院护理 12','clinic',{firm:city*12+4},!!careStatus?.blocked||((me.energy??70)>60&&!(me.health<100)&&!data.life?.meters?.length));
   if(world63OwnerPlay){
    const sanitation=data.firms[city*12+4]?.formalSanitation;
    if(sanitation?.formal===true){
     el(row,'p','医院公共区域义务清洁 · 待整理 '+sanitation.pending+' · 已整理 '+sanitation.completed+'（非保洁员岗位，无工资）');
     if(sanitation.mine){
      action(row,'完成义务清洁','clinic',{firm:city*12+4,op:'clean-finish'});
      action(row,'取消义务清洁','clinic',{firm:city*12+4,op:'clean-cancel'});
      el(row,'p','请在医院内实际整理两游戏分钟并走到同一房间另一处，完成耗5体力。');
     }else action(row,'领取义务清洁','clinic',{firm:city*12+4,op:'clean-start'},sanitation.pending<=0||sanitation.claimed||(me.energy??0)<5);
    }
   }
   if(world63OwnerPlay){
    el(row,'p','正式护理需先进入实际医院，费用按原银行账户扣除12联邦币。');
    const lastCare=me.formalClinicReceipts?.[0];
    if(lastCare?.formal===true&&lastCare.firmId===city*12+4)
     el(row,'p','最近正式护理 · 生命 '+lastCare.healthBefore+'→'+lastCare.healthAfter+' · 体力 '+lastCare.energyBefore+'→'+lastCare.energyAfter+' · '+lastCare.amount+'联邦币');
   }
   action(row,'大学进修 '+(data.districts[city].schoolUntil>data.tick?12:24),'study',{firm:city*12+5},!me.xp[me.firm]||me.training?.[me.firm]===1);
   for(const [item,count] of Object.entries(me.bag||{}))if(count){
    const box=card(industries[item].product+' × '+count,'上架后由其他玩家购买，售款直接入账。');
    if(item==='6')action(box,'吃一份','eat',{},me.energy===100);
    const priceField=(label,max)=>{const input=el(box,'input');input.type='number';input.min=1;input.max=max;input.step=1;input.value=20;input.setAttribute('aria-label',label);return input};
    if(towns.length>3&&!me.stall&&isMarketStock(+item)){
     const price=priceField('摆摊单价',Number.MAX_SAFE_INTEGER);
     const amount=el(box,'input');amount.type='number';amount.min=1;amount.max=count;amount.value=count;amount.setAttribute('aria-label','摆摊数量');
     button(box,'就地摆摊',()=>{if(price.reportValidity()&&amount.reportValidity())return counter('open',{item:+item,amount:amount.valueAsNumber,price:price.valueAsNumber})},data.paused||stallBlocked)
    }
    if(!me.offer){
     const price=priceField('挂单单价',Number.MAX_SAFE_INTEGER);
     button(box,'上架一份',()=>{if(price.reportValidity())return sync({type:'sell',item:Number(item),price:price.valueAsNumber})},data.paused)
    }
   }
   el(body,'h3','玩家挂单');
   if(!data.offers.length)el(body,'p','暂无挂单。可从背包选择一件商品上架。');
   for(const o of data.offers){
    const box=card(industries[o.item].product+' · '+o.price+' 元','挂单 '+o.id+(o.mine?' · 我的':''));
    if(o.mine){
     const price=el(box,'input');
     price.type='number';price.min=1;price.max=Number.MAX_SAFE_INTEGER;price.step=1;price.value=o.price;
     price.setAttribute('aria-label','挂单 '+o.id+' 的新单价');
     button(box,'保存新价格',()=>{if(price.reportValidity()&&price.valueAsNumber!==o.price)
      return sync({type:'repriceOffer',sale:o.id,previousPrice:o.price,price:price.valueAsNumber})},data.paused);
    }
    if(o.mine){
     for(const q of o.bids??[]){
      el(box,'p','有人还价 '+q.price+' 元'+(q.accepted?' · 等买家确认':''));
      if(!q.accepted)action(box,'同意 '+q.price+' 元还价','acceptBargain',{sale:o.id,previousPrice:o.price,price:q.price,bid:q.id});
     }
    }else if(data.bargaining){
     const mine=o.myBid;
     if(mine?.accepted)action(box,'按议价 '+mine.price+' 元买下','purchase',{sale:o.id,price:mine.price,bid:mine.id});
     else if(mine)el(box,'p','我的还价 '+mine.price+' 元 · 等卖家答复');
     if(o.price>1){
      const price=el(box,'input');price.type='number';price.min=1;price.max=o.price-1;price.step=1;
      price.setAttribute('aria-label','挂单 '+o.id+' 的还价单价');
      button(box,'提交还价',()=>{if(price.reportValidity()&&price.value)return sync({
       type:'offerBargain',sale:o.id,previousPrice:o.price,price:price.valueAsNumber
      });},data.paused);
     }
    }
    action(box,o.mine?'撤单':'买下',o.mine?'withdrawOffer':'purchase',{sale:o.id,price:o.price})
   }
   el(body,'h3',towns[city]+'商铺');
   el(body,'p','同城同商品按已同步的可购报价排列，最低价仅作推荐；也可自行选择其他店。当前报价及库存以购买时核验为准。');
   if(world63OwnerPlay&&!world63ReadOnly&&data.preview===false){
    const ticket={...volunteerScope(),snapshot:data,city},phase=cityShopCheckout.phase(ticket);
    if(phase==='verify'){
     const checking=card('购买账目待核对','上一笔原购买结果未确认，先读取实际库存、背包和余额，不会自动重复付款。');
     button(checking,'只读刷新购买账目',()=>cityShopCheckout.verify(ticket),busy||!cityShopViewCurrent(ticket));
    }else if(phase==='busy')el(body,'p','本柜台上一笔操作正在核对，暂不提交新购买。');
    else if(phase==='unavailable'||!cityShopViewCurrent(ticket))el(body,'p','当前角色或市集快照尚待正式同步，暂不可购买。');
    const guardedAction=(box,label,_type,args)=>{
     const b=button(box,label,async()=>{
      b.disabled=true;
      await cityShopCheckout.purchase(ticket,args);
      if(b.isConnected)b.disabled=cityShopCheckout.phase(ticket)!=='ready'||data.paused||!cityShopViewCurrent(ticket);
     },phase!=='ready'||data.paused||!cityShopViewCurrent(ticket));
    };
    renderCityShopOffers(firms,city,{body,card,action:guardedAction,el});
   }else renderCityShopOffers(firms,city,{body,card,action,el});
   return
  }
  if(tab===1&&towns.length>3)appendCurrentJobChoices(body);
  if(tab===1&&towns.length>3)appendOccupation(body,true,previousOccupationFocus);
  if(tab===1&&towns.length>3)registryPanel(body,city,data,async(key,number)=>{
   const reply=await sync({type:'registry',key,number});
   if(reply?.me){at(reply.firms[reply.me.exam?.firm??reply.me.firm]);show(reply.me.exam?1:3)}
  },i=>{at(data.firms[i]);show(1)});
  if(tab===1||tab===2){
   const select=el(body,'select');
   firms.forEach((f,i)=>{if(f.city===city)el(select,'option',industries[f.sector].name+' · '+f.name+(f.mine?'（我的）':'')).value=i});
   select.value=firm;select.onchange=()=>{at(firms[select.value]);show()};
   const f=firms[firm],s=industries[sector],input=industries[s.input];
   const r=card(f.name+' · '+(!f.open?'破产':f.sealed?'查封中':f.hiring?'招聘中':'停止招聘'),
     input.product+' → '+s.product+'　库存 '+f.stock+' · 已供货 '+f.orders+' 批');
   if(towns.length>3){
    const org=organization(f);
    el(r,'p',org.kind+' · '+org.size+' · '+org.positions+' 个岗位')
   }
   if(f.lastReceipt)el(r,'p','最近到店 · '+f.lastReceipt.name+' 支付 '+f.lastReceipt.price+' 元');
   if(f.contract!=null){
    const g=firms[f.contract];el(r,'p','供应商 '+g.name+' · '+(g.city===f.city?'同城交付':'跨城到货 '+(f.received||0)+' 批'));
   }
   if(f.freight!=null){
    // Existing freight is a scheduled business record, not a physical vehicle pose.
    function describeTimedFreight(order,firms,tick){
     if(order==null)return '';
     const nat=n=>Number.isSafeInteger(n)&&n>=0;
     if(typeof order!=='object'||Array.isArray(order)||!Array.isArray(firms)||!nat(tick)||!nat(order.carrier)||!nat(order.due)||typeof order.delayed!=='boolean')
      return '货运记录待核实 · 未确认承运或预计送达 · 非实体路线证明';
     const carrier=firms[order.carrier];
     if(carrier?.sector!==8||typeof carrier.name!=='string'||!carrier.name.trim())
      return '货运记录待核实 · 承运站未确认 · 非实体路线证明';
     const timing=order.due<=tick?'预计时间已到，尚未确认到货':'预计 '+(order.due-tick)+' 班后处理送达';
     return carrier.name+' 承运 · '+(order.delayed?'计时延误':'计时在途')+' · '+timing+' · 非实体路线证明';
    }
    el(r,'p',describeTimedFreight(f.freight,firms,data.tick));
   }
   if(sector===6&&world63OwnerPlay&&!world63ReadOnly&&dialog.open&&!document.hidden&&
      !sessionRejected&&!visualReturnPending&&!sceneAsleep&&!sceneWakePending&&sceneClock.ready()){
    const note=districtSupplyNote({data,previous:lastVerifiedOverview,scope:visualReturnScope,city,firm,
     crew:overviewCrew(),scene:sceneWakeEpoch,traffic:trafficFocusEpoch,now:performance.now(),towns,record:bakeryReadRecord});
    if(note)el(r,'small',note);
   }
   if(f.worksUntil>data.tick)el(r,'p','道路施工中，剩余 '+(f.worksUntil-data.tick)+' 班');
   if(f.sites?.length)f.sites.forEach((index,n)=>button(r,n?'分店 '+n:'前往总店',()=>{
    dialog.close();travel({...frontage(city,index),name:f.name})
   }));
   else button(r,'前往'+s.place,()=>visit(city,sector));
   if(tab===1){
    if(world63OwnerPlay&&sector===0){
     const snap=data,scope=visualReturnScope,selectedCity=city,current=()=>data===snap&&scope===visualReturnScope&&city===selectedCity&&sector===0&&tab===1&&dialog.open&&!document.hidden&&!busy;
     const saved=municipalDutySnapshot?.city===selectedCity&&municipalDutySnapshot.scope===scope?municipalDutySnapshot:null;
     if(municipalPanel({data:snap,city:selectedCity,scope,card,el,button,sync,visit,current,dutyCoverage:saved,refreshDutyCoverage:()=>loadMunicipalDuty(selectedCity,scope)})&&!saved&&scope)
      queueMicrotask(()=>{if(current()&&!(municipalDutySnapshot?.city===selectedCity&&municipalDutySnapshot.scope===scope))void loadMunicipalDuty(selectedCity,scope)});
    }
    const recruitmentTicket={role:volunteerScope(),snapshot:data,city,sector,firm,tab};
    const recruitmentGate=(function createRecruitmentClickGate({sameView,isBusy,send,openMyShift,feedback}){
 return (row,command,{blocked=false,mine=false}={})=>{
  if(blocked||!row?.isConnected||!sameView())return false;
  if(isBusy()){feedback('正在同步岗位，请稍候在当前招聘页重新选择。');return false}
  if(mine){openMyShift();return true}
  if(!command||!Number.isSafeInteger(command.firm)||command.firm<0||!Number.isSafeInteger(command.role)||command.role<0||
    !(command.type==='apply'||command.type==='exam'&&command.op==='begin'))return false;
  return send(command);
 };
})({
     sameView:()=>world63OwnerPlay&&!world63ReadOnly&&volunteerCurrent(recruitmentTicket.role)&&
      recruitmentTicket.snapshot===data&&recruitmentTicket.city===city&&recruitmentTicket.sector===sector&&
      recruitmentTicket.firm===firm&&recruitmentTicket.tab===tab&&tab===1&&
      !visualReturnPending&&!sceneWakePending&&!sceneAsleep&&!sessionRejected,
     isBusy:()=>busy,send:command=>sync(command),openMyShift:()=>show(3),feedback:text=>{notice.textContent=text}
    });
    s.jobs.forEach((_,i)=>{
     const j=jobAt(f,i);
     const mine=me.firm===firm&&me.role===i,occupied=f.staff.includes(i);
     const rule=requirements(f,i,me),passed=me.certificates?.[firm+'-'+i];
     const needs=!j.requires&&rule.pass&&!passed;
     const row=card(j.title+'　'+j.pay+' / 班',j.duty+' · '+(j.requires?'任命需 '+j.requires+' 班履历':passed?'考核已通过':needs?'须答对 '+rule.pass+' / '+rule.questions+' 题':'可直接应聘'));
     if(row.dataset)row.dataset.recruitmentRole=String(i);
     const appointment=originalAppointmentAvailability(f,firm,i,me);
     if(appointment&&!mine)el(row,'p',appointment.condition);
     if(rule.threshold&&!j.requires)el(row,'p','原要求 '+rule.threshold+' 题 · 毕业院校减免 '+rule.bonus+' · 专业实训减免 '+rule.specialty+' · 履历减免 '+rule.practice+(rule.civil?' · 公务员至少答对一题':''));
     if(needs&&!mine&&!occupied){
      const exam=originalExamAvailability(data,firm,i);
      const blocked=!exam.eligible||!f.hiring||!f.open||!!f.sealed||data.paused||!!me.incident||!!me.suspended;
      if(!exam.eligible)el(row,'p',exam.condition);
      if(exam.refresh)button(row,'刷新考核状态（只读）',()=>{
       if(row.isConnected&&tab===1&&recruitmentTicket.snapshot===data&&recruitmentTicket.firm===firm&&!busy&&
          !document.hidden&&!sessionRejected&&(!world63OwnerPlay||volunteerCurrent(recruitmentTicket.role)))void sync();
      },busy);
      if(world63OwnerPlay){
       const command={type:'exam',op:'begin',firm:recruitmentTicket.firm,role:i};
       button(row,rule.civil?'公务员招考':'岗位考核',()=>recruitmentGate(row,command,{blocked}),blocked);
      }else action(row,rule.civil?'公务员招考':'岗位考核','exam',{op:'begin',firm,role:i},blocked);
      return
     }
     const npc=publicCandidate(f.crew?.[i],firm,i);
     if(npc){
      el(row,'small','候补 '+npc.name+'　'+npc.activity);
      const index=npc.index;
      if(!me.friends?.[index])action(row,'打招呼','introduce',{resident:index});
      else button(row,'联系'+npc.name,()=>show(7));
      if(me.bag?.[6])action(row,'一起用餐 · 交情 '+(me.friends?.[index]?.trust||0),'shareMeal',{resident:index},me.friends?.[index]?.tick===data.tick);
     }else el(row,'small','候补信息待确认');
     const departureBlocked=!!(work||me.review?.length||me.incident||me.suspended);
     if(!mine&&departureBlocked)el(row,'p','先完成本人当前班次、事件或审查，再申请原岗位。');
     const blocked=!mine&&(data.paused||!f.open||!f.hiring||!!f.sealed||occupied||departureBlocked||!!appointment&&!appointment.eligible);
     const command={type:'apply',firm:recruitmentTicket.firm,role:i};
     button(row,mine?'我的班次':occupied?'在职':j.requires?'申请任命':'应聘',()=>{
      if(world63OwnerPlay)return recruitmentGate(row,command,{blocked,mine});
      if(mine)show(3);else sync({type:'apply',firm,role:i})
     },blocked)
    });
   }else{
    const companyTicket={...volunteerScope(),snapshot:data,city,sector,firm,anchor:r};
    const formalCompany=world63OwnerPlay&&!world63ReadOnly&&data.preview===false;
    const companyArgs=(type,args)=>({type,...args,viewSector:companyTicket.sector,viewFirm:companyTicket.firm,
     ...(type==='hiring'?{hiringWas:f.hiring}:{})});
    const phase=formalCompany?companyCheckout.phase(companyTicket):'ready';
    if(formalCompany&&phase==='verify'){
     el(r,'p','上一笔经营操作结果未确认，请先读取原公司及个人账目。');
     button(r,'只读刷新经营账目',()=>companyCheckout.verify(companyTicket),busy||!companyViewCurrent(companyTicket));
    }else if(formalCompany&&phase==='busy')el(r,'p','上一笔经营操作正在核对，暂不重复提交。');
    else if(formalCompany&&(phase==='unavailable'||!companyViewCurrent(companyTicket)))el(r,'p','尚未确认当前角色和公司，请先同步。');
    const companyAction=(host,label,type,args,disabled=false)=>{
     if(!formalCompany)return action(host,label,type,args,disabled);
     const request=companyArgs(type,args);
     const control=button(host,label,async()=>{
      if(control.disabled||!control.isConnected)return;
      control.disabled=true;
      await companyCheckout.purchase(companyTicket,request);
      if(control.isConnected)control.disabled=companyCheckout.phase(companyTicket)!=='ready'||!companyViewCurrent(companyTicket)||
       !currentCompanyManagement(data,city,sector,firm,request);
     },disabled||phase!=='ready'||!companyViewCurrent(companyTicket)||!currentCompanyManagement(data,city,sector,firm,request));
    };
    el(r,'p','公司资金 '+f.cash+' · 贷款 '+f.debt+' · 信誉 '+f.reputation+' · '+f.branches+' 个网点');
    if(f.mine&&f.dispatchReceipts?.length){
     const deliveries=card('供货收据','仅现任经营者可见本人经营期内的最近记录，不计为个人工资。');
     const stamp=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
     for(const q of f.dispatchReceipts){
      const sent=q.direction==='sent',product=industries[q.product]?.product??'物资';
      el(deliveries,'p',stamp.format(q.at)+' · '+(sent?'发往 ':'收自 ')+q.partner+' · '+product+' × '+q.units+
       ' · 公司'+(sent?'收款 +':'支出 −')+q.amount+' 元'+(!sent&&q.output>0?' · 形成产出 '+q.output+' 份':''));
     }
    }
    if(f.collective)el(r,'p','员工合作社 · 经营结余按日分给员工');
    if(f.succession){
     const {round,price,relief,waiting,votes,eligible}=f.succession;
     const box=card('老店重开 · '+votes+' 人愿出资',waiting?'等待案件或欠薪结清。':'保留原址、库存、合同与违规记录。先还清贷款，再投入 300 元周转金。三名员工同意就可成立合作社，每人出资 50，资助人不取得所有权。');
     action(box,'接手经营 '+price,'takeover',{firm,price,round},waiting);
     action(box,'资助合作社 '+relief,'rescue',{firm,price:relief,round},!eligible)
    }
    if(f.freight&&(f.mine||employer?.sector===8&&work?.done))action(r,'改道 · 公司支付 5','reroute',{firm});
    if(f.mine&&f.open){
     companyAction(r,'注资 100','invest',{firm});companyAction(r,'分红 50','draw',{firm});
     companyAction(r,f.hiring?'停止招聘':'开放招聘','hiring',{firm});
     companyAction(r,'贷款 500','loan',{firm},!!f.debt);companyAction(r,'增设网点 350','expand',{firm});
     action(r,'违规退税 20','evade',{firm},!!f.violations);
     const suppliers=card('供货合同 · 已履约 '+f.contracts+' 批','每批 30，跨城另付运费 3，每日租金 12，贷款分五天每天还 110。');
     firms.forEach((g,i)=>{if(g.sector===s.input&&g.open)
      companyAction(suppliers,(f.contract===i?'已签约 ':'签约 ')+g.name,'contract',{firm,source:i},f.contract===i)})
    }
    if(sector>=3&&f.open){
     action(r,'投诉企业','complain',{firm});
     if(employer?.city===city&&!employer.publicOffice&&employer.sector<2&&industries[employer.sector].jobs[me.role].requires){
      const order=card('下达调查令','普通调派 2 人和 1 辆车，扩大调派 8 人和 4 辆车。无依据下令可能被追责。');
      for(const formal of [true,false])for(const large of [false,true])
       action(order,(formal?'书面':'口头')+(large?' · 64':' · 16'),'order',{firm,formal,large})
     }
     const box=card('在'+towns[city]+'创办'+s.name+'企业','从个人存款划入公司 500，开业后可直达新店。');
     const name=el(box,'input');name.placeholder='企业名称';name.maxLength=16;
     const register=button(box,'登记开业',async()=>{
      if(!formalCompany)return sync({type:'found',name:name.value,sector,city});
      if(register.disabled||!register.isConnected)return;
      register.disabled=true;
      await companyCheckout.purchase(companyTicket,companyArgs('found',{name:name.value,sector:companyTicket.sector,city:companyTicket.city}));
      if(register.isConnected)register.disabled=companyCheckout.phase(companyTicket)!=='ready'||!companyViewCurrent(companyTicket);
     },data.paused||formalCompany&&(phase!=='ready'||!companyViewCurrent(companyTicket)))
    }else el(body,'p','切换至金融、医疗等行业可注册企业。');
   }
  }else if(tab===3){
   if(data.officialBackpackAvailable===true)renderOfficialShelf();
   if(journal)renderJournal();
   if(data.agenda){
    const schedule=card('我的安排','使用游戏世界时间；显示已有约见、行程和待交付事务，不会自动代办。');
    if(!data.agenda.total)el(schedule,'p','目前没有待办安排。');
    else{
     const clock=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
     for(const q of data.agenda.entries)el(schedule,'p',q.label+' · '+clock.format(q.at)+' · '+q.state);
     if(data.agenda.total>data.agenda.entries.length)el(schedule,'small','只显示最早的 '+data.agenda.entries.length+' 项。');
    }
   }
   if(data.life){
    const life=data.life,box=card('第 '+life.generation+' 代 · '+life.name,'体魄 '+life.fitness+' · 健康 '+life.health+' · 体力 '+me.energy);
    showProfile(box);
    const family=el(box,'details');
    el(family,'summary','家人 · '+life.family.map(q=>q.name).join('　'));
    for(const q of life.family)el(family,'p',q.kin+' '+q.name+' · '+profileLine(q.avatar));
    if(world63OwnerPlay&&!data.preview){const ownEconomy=el(box,'a','本人家庭经济（正式）');ownEconomy.href='/api/world/world63/household-economy/page';ownEconomy.target='_blank';ownEconomy.rel='noopener';ownEconomy.style.display='block';el(box,'small','只查本人住房和实际收支；资料家人不代表已核实同住成员。')}
    action(box,'慢跑锻炼 · 7 体力','keepFit',{},me.energy<7||me.trainedAt===data.tick||life.fitness>=90||!!work||!!me.assignment||!!me.tram);
    const meters=life.meters||[];
    const habit=card('生活习惯 · 心情 '+(life.mood??100)+'/100','瘾力满格立即焦虑，持续不适会损耗体力。重复对应行为可暂时缓解，休养或护理会降低瘾力。');
    for(const meter of meters){
     el(habit,'p',meter.name+' · 瘾力 '+meter.level+'/'+meter.limit+' · '+meter.status);
     const bar=el(habit,'meter');bar.max=meter.limit;bar.value=meter.level;
     bar.setAttribute('aria-label',meter.name+'瘾力');
    }
    const effect=key=>meters.find(m=>m.key===key)?.stage?' · 暂时缓解':' · 瘾力 +'+habits[key].gain+'，上限 '+habits[key].limit;
    if(meters.length){
     const careStatus=world63OwnerPlay?clinicCareReadout(data.firms?.[city*12+4],city):null;
     if(careStatus)el(habit,'p',careStatus.note);
     action(habit,'医院护理 · 12 联邦币 · 各项瘾力 −45','clinic',{firm:city*12+4},!!careStatus?.blocked);
    }
    el(habit,'p','休闲猜拳 · '+(me.arcade?me.arcade.last+' · '+me.arcade.plays+' 局 '+me.arcade.wins+' 胜':''));
    ['石头','布','剪刀'].forEach((name,hand)=>action(habit,name,'habit',{key:'game',hand}));
    action(habit,'购买烟草 · 5 份 / 10 元','railLife',{op:'stock'});
    if(!me.lighter)action(habit,'购买打火机 · 20 次 / 5 元','railLife',{op:'lighter'});
    if(!me.matches)action(habit,'购买火柴 · 5 根 / 1 元','railLife',{op:'matches'});
    el(habit,'p','烟草 '+(me.tobacco||0)+' 份 · 打火机 '+(me.lighter||0)+' 次 · 火柴 '+(me.matches||0)+' 根'+(me.tobacco&&!me.matches&&!me.lighter?' · 缺少点火工具':''));
    if(me.tobacco&&(me.matches||me.lighter))action(habit,'吸烟 · 余 '+me.tobacco+' 份 · 此后烟瘾会逐渐升高','railLife',{op:'smoke'});
    const level=me.console?.level||0;
    el(habit,'p','掌机 · 熄灯街区 第 '+(level+1)+' 关。按一格，自己和上下左右切换，全部熄灭即可过关。连续操作每秒 +1，上限 '+habits.console.limit+'。');
    const grid=el(habit,'div');
    grid.className='lightsGrid';
    for(let move=0;move<9;move++){
     const lit=((me.console?.mask??lights(0))>>move)&1;
     action(grid,lit?'☀':'○','habit',{key:'console',move,moves:me.console?.moves||0});
     grid.lastChild.setAttribute('aria-label','第'+(move+1)+'格'+(lit?'亮':'灭'));
     grid.lastChild.dataset.lit=lit;
    }
    if(me.bag?.[6])action(habit,'营养餐配咖啡'+effect('coffee'),'habit',{key:'coffee'});
    for(const [key,slots] of Object.entries(me.armory?.goods||{}))slots.forEach((count,quality)=>{
     if(count)action(habit,'使用 '+illegalGoods[key].name+' · '+qualities[quality].name+' ×1'+effect(key)+'，可能损失健康','habit',{key,quality})
    });
    if(life.estatePay)action(box,'领取上代工资 '+life.estatePay,'estatePay');
    if(me.trade){
     const idx=me.trade.target,buyer=firms[idx];
     button(box,'搭车到'+buyer.name,()=>visit(buyer.city,buyer.sector));
     action(box,'取消帮工并退还货物','cancelTrade',{number:me.trade.number})
    }
    if(me.disputed)action(box,'归还'+industries[me.disputed.item].product,'returnParcel',{number:me.disputed.number});
    for(const q of (me.contests||[]).slice(0,3))el(box,'p',describe(q));
    if(data.lineageHistory?.length){
     const line=el(box,'details');
     el(line,'summary','已确认的角色接续');
     const time=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'});
     for(const q of data.lineageHistory)el(line,'p',
      time.format(q.worldMs)+' · 第 '+q.fromGeneration+' 代 → 第 '+q.generation+' 代 · '+(q.method==='new'?'新角色':'亲属接续'));
    }
    for(const entry of life.record.slice(0,4))el(box,'p',entry)
   }
   if(employer){
    const j=jobAt(employer,me.role);
    const box=card(employer.name+' · '+j.title,(me.xp[me.firm]||0)+' 班履历 · '+careerShiftDisplay.terms(careerTiming(0)));
    button(box,'去单位',()=>{
     if(!employer.sites)return visit(employer.city,employer.sector);
     dialog.close();travel({...frontage(employer.city,employer.sites[0]),name:employer.name})
    });
    if(!work){action(box,'接班','start');action(box,'离职','quit')}
    else{
     el(box,'p',careerShiftDisplay.remainingText(careerTiming(work.elapsed))+' · '+(work.done?'任务已完成':'待完成任务'));
     if(!work.done&&!work.event){
      const event=eventAt(employer,me.role);
      el(box,'p','当班事件 · '+event.news+'。可在单位打开「自由行动 → 场景行动 → 职业事件」，也可继续本职任务。')
     }
     if(!work.done&&!employer.supplied){
      el(box,'p','正在等货。可等原料到站，或完成维护照常领薪，让下一批多产一份。');
      action(box,standby[employer.sector],'backup')
     }else action(box,j.duty,'duty',{},work.done);
     if(world63OwnerPlay&&employer.sector===7&&employer.formalManufacturingLots?.available){
      const lots=employer.formalManufacturingLots.lots||[];
      el(box,'p','正式批次待检/保留量 '+employer.formalManufacturingLots.heldUnits+' · 原料批号尚不可追溯');
      if(!work.done&&[0,1].includes(me.role))action(box,'加工独立批次（产物进入质检保留）','duty',{op:'manufacturing-batch'},!employer.supplied);
      for(const lot of lots.filter(x=>x.held>0)){
       el(box,'p','批次 '+lot.id+' · '+lot.status+' · 保留 '+lot.held);
       if(!work.done&&me.role===2&&lot.status==='pending')action(box,'独立核验批次来源及库存','duty',{op:'manufacturing-inspect',lotId:lot.id});
       if([2,4].includes(me.role)&&lot.status==='passed')action(box,'已检剩余产物入普通库存','duty',{op:'manufacturing-release',lotId:lot.id});
       const offered=employer.formalBatchFreight?.offers?.find(x=>x.lotId===lot.id);
       if([2,4].includes(me.role)&&lot.status==='passed'){
        if(offered)action(box,'撤销跨城批次指定','duty',{op:'manufacturing-freight-cancel',lotId:lot.id});
        else firms.forEach((buyer,i)=>{
         if(buyer.open&&!buyer.sealed&&buyer.city!==employer.city&&buyer.sector===6&&buyer.contract===me.firm)
          action(box,'指定现有跨城合同 · '+buyer.name,'duty',{op:'manufacturing-freight-offer',lotId:lot.id,buyerFirm:i});
        });
       }
       for(const transfer of employer.formalBatchFreight?.supplied?.filter(x=>x.lotId===lot.id)||[])
        el(box,'p','跨城货运 '+transfer.status+' · 1份 · 尚无实体车辆路线验收');
       if(work.done&&!work.delivered&&lot.status==='passed')firms.forEach((buyer,i)=>{
        if(buyer.open&&!buyer.sealed&&buyer.city===employer.city&&industries[buyer.sector].input===7&&(buyer.contract==null||buyer.contract===me.firm))
         action(box,'已检批次交货 · '+buyer.name,'deliver',{firm:i,op:'manufacturing-ship',lotId:lot.id},buyer.stock>=20*buyer.branches);
       });
      }
     }
     if(world63OwnerPlay&&employer.sector===7&&employer.manufacturingEvidence?.formal===true){
      const evidence=employer.manufacturingEvidence;
      el(box,'p','正式制造账目记录 · 生产 '+evidence.production+' · 交货 '+evidence.shipments+' · 独立到岗核验 '+evidence.physicalDutyVerified+' · 独立质检核验 '+evidence.independentlyQualityVerified+'（仅近32条实测业务记录，不代表全部岗位到岗）');
     }
     action(box,'领薪 '+j.pay,'pay',{},!work.done||work.elapsed<shiftMs);
     if(work.done&&employer.sector===9)action(box,'承接货运站改造 · 封路三班','roadworks',{},work.project);
     if(!work.done){
      el(box,'p',work.offSite?'已在单位外 '+Math.floor((work.away||0)/50000)+' 秒 · 在线超过 30 秒仍未完成任务会由同事补班。':'临时离开可以先交接，掉线暂停个人计时。');
      action(box,'提前交接','handover');
     }
     const earned=Math.floor(work.elapsed*(work.escrow||0)/shiftMs);
     action(box,work.done?'提前结算 '+earned+' 元':'放弃本班','cancel');
     if(work.done)action(box,'结清工资并离职 · '+earned+' 元','quit',{settle:true});
     if(work.done&&!work.delivered){
      const orders=card('交付下游','选一位客户交货。客户消耗一份库存，向单位支付 30，单位信誉 +1。');
      firms.forEach((f,i)=>{
       if(f.open&&!f.sealed&&f.city===employer.city&&industries[f.sector].input===employer.sector&&(f.contract==null||f.contract===me.firm))
        action(orders,f.name+' · 库存 '+f.stock,'deliver',{firm:i},f.stock>=20*f.branches)
      })
     }
    }
   }else button(body,'去应聘',()=>show(1));
   for(const f of firms.filter(f=>f.mine))button(body,f.name,()=>{at(f);show(2)});
   if(data.employmentHistory?.length){
    const history=card('工作履历','仅自己可见 · 最近八条已确认的入职、领薪和离职记录');
    const format=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    for(const q of data.employmentHistory){
     const f=firms[q.firm],title=f&&jobAt(f,q.role)?.title;
     const action=q.kind==='job.started'?'入职':q.kind==='work.paid'?'领薪':'离职';
     const pay=q.amountMinor===undefined?'':' · '+(q.settlement==='early'?'提前结算 ':'实收工资 ')+'+'+q.amountMinor+' 元';
     el(history,'p',format.format(q.worldMs)+' · '+(f?.name??'单位 #'+q.firm)+(title?' · '+title:'')+' · '+action+pay);
    }
   }
   el(body,'h3','个人记录');for(const item of me.history)el(body,'p',item);
   el(body,'h3','银行往来');for(const x of data.ledger)el(body,'p','第 '+(1+Math.floor((x.world_ms+28800000)/86400000))+' 天　'+(x.delta>0?'+':'')+x.delta)
  }else{
   if(me.suspended)action(body,'停职中 · 出席听证','hearing');
   if(!cases.length)el(body,'p','暂无可查看的案件。可在企业页投诉，获任命的本城主管可下令调查。');
   for(const c of cases){
    const box=card('第 '+c.id+' 号 · '+c.target,c.result||((c.formal?'书面':'口头')+'指令 · '+c.units+' 人 · '+(c.reply||'等待回应')));
    const info={caseId:c.id},request=c.permissionReview;
    if(request){
     const state={pending:'已申请核对权属，待核卷或证言',
      witnessed:request.confirmedBy==='scene-witness'?'已提交现场证言，等候原签发人':'经办人已核卷，等候原签发人',
      withdrawn:'已撤回原指令，保留案卷',lifted:'已提前解封，案件复核继续',
      declined:'原指令不变，仍可按原程序申诉',closed:'已转入原案件程序，未作单独调解决定'}[request.status];
     if(state)el(box,'p',state);
     if(request.canRequest)action(box,'申请先核对权属和执行范围','permissionReviewRequest',info);
     if(request.canAttest)action(box,'核对在案权属与原指令','permissionReviewAttest',{...info,reviewAt:request.at});
     if(request.canResolve){
      const decision={...info,reviewAt:request.at,motion:request.motion};
      action(box,request.motion==='standDown'?'同意提前解封，保留复核':'撤回指令，保留记录','permissionReviewResolve',{...decision,choice:'accept'});
      action(box,'维持现有程序','permissionReviewResolve',{...decision,choice:'decline'});
     }
    }
    if(c.result)continue;
    for(const n of c.witnesses)action(box,'请'+resident(Math.floor(n/5),n%5).name+'作证','witness',{...info,resident:n});
    if(c.proof.length)el(box,'p',c.proof.join('、'));
    el(box,'small','公务车 '+c.vehicles+' 辆'+(c.due?' · '+(c.due-data.tick)+' 班后复核':'')+(c.lifted?' · 已提前复工':''));
    if(c.grounds!=null)el(box,'p',c.grounds?'立案时存在违规记录':'立案时无违规记录');
    if(c.sources.length)el(box,'small','独立来源 '+c.sources.length+' · '+c.sources.join('、'));
    if(c.boss&&!c.executed&&!c.withdrawn){
     action(box,'撤回指令','withdrawOrder',info);
     if(c.objection){
      el(box,'p','经办人提出异议 · '+c.objection);
      if(!c.supplement)action(box,'补发书面文件','supplyFile',info);
      if(!c.pressured)action(box,'强令重办 · 将留痕','insist',info)
     }
    }
    if(c.boss&&c.executed&&c.due&&!c.lifted)action(box,'提前解封','standDown',info);
    if(c.mayCorrect&&c.published&&!c.corrected)action(box,'刊登更正','correction',info);
    if(c.agent){
     if(!c.reply)action(box,'申请回避','recuse',info);
     action(box,'保留原始指令','retain',info);
     if(!c.reply)for(const choice of ['执行','要求补件','拒绝','举报','通知老板','联系记者'])action(box,choice,'reply',{...info,choice})
    }
    if(c.owner&&!c.appeal){action(box,'申诉','appeal',info);action(box,'聘律师申诉 30','appeal',{...info,lawyer:true})}
    if(c.media&&!c.published)action(box,'采访报道','publish',info);
    if(c.audit)action(box,'监察复核','audit',info)
   }
  }
 }
 // Map-only NPC conversation requires live world admission. The separate
 // official phone is a site account link and uses its own service admission.
 let communications=false;
 function showCommunications(visible){
  const changed=communications!==visible;
  communications=visible;
  if(changed&&world63OwnerPlay)window.dispatchEvent(new Event('xile-npc-communication-scope'));
  const button=document.getElementById('npcOpen');
  if(button){button.hidden=!visible;button.disabled=!visible}
  const talk=document.getElementById('npcTalk');
  if(!visible&&talk?.open)talk.close();
  const roster=document.getElementById('world63NpcLink');
  if(roster)roster.hidden=!visible;
 }
 async function sync(command){
  if(world63ReadOnly&&command)return {error:'全国地图目前只读，未提交操作。'};
  if(document.body.hasAttribute('data-static-map')){
   tabs.hidden=true;status.textContent='三城快线 · 免费直达';return
  }
  if(command?.type==='stride'&&busy)return;
  if(!command&&dialog.open&&body.querySelector('.avatarEditor[open],[data-farm-pending]'))return;
  if(busy&&command&&command.type!=='pulse'&&command.type!=='stride'){
   return new Promise(resolve=>{commandQueue.push({command,resolve})});
  }
  if(busy)return;
  if(!command)overviewGrace.clear();
  let admissionReceived=false,effortClockAccepted=false,responseDecoded=false,overviewStatus=null,overviewScopeOutcome=null;
  const issuedGearEpoch=ownerLease.epoch();
  const issuedSceneEpoch=sceneWakeEpoch,issuedInForeground=!document.hidden&&!sceneAsleep;
  if(!command&&issuedInForeground)sceneWakePending=false;
  busy=true;reading=!command||['pulse','stride'].includes(command.type);
  const clinic=clinicFlight=world63OwnerPlay&&!world63ReadOnly&&(!command||command.type==='pulse')?
   {overview:!command,scene:issuedSceneEpoch,traffic:trafficFocusEpoch,scope:visualReturnScope}:null;
  updateIndustryControls?.();
  try{
   const payload=command&&JSON.stringify(command),heartbeat=['pulse','stride'].includes(command?.type);
   // An ambiguous financial response must survive unrelated heartbeats.
   const requestBody=()=>JSON.stringify({...command,request:command.type==='stride'?command.request??crypto.randomUUID():crypto.randomUUID()});
   if(command&&!heartbeat&&payload!==pending?.key)pending={key:payload,body:requestBody()};
   const readCity=city,readCrew=overviewCrew();
   const url=towns.length>3?endpoint+'?crew='+city+','+(localCity?.()??city):endpoint;
   const requestAt=performance.now(),requestEpoch=trafficFocusEpoch,requestScope=document.hidden?null:visualReturnScope;
   if(command)volunteerPending.sent(command);
   const res=await fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{});
   if(!command){
    overviewStatus=res.status;
    if(res.status===401||res.status===403)mapScopeReadState=observeMapScopeRead(res.status,false,null,false);
   }
   if(res.status===401){sessionRejected=true;mapScopeReadState=observeMapScopeRead(401,false,null,false);workforceCapacityReadState.clear?.();ownerLease.revoke();ownerEquipSeen=false;ownerEquipmentLastRead=-Infinity;boardingIssue=departureIssue(401);admissionReceived=true}
   if(res.status===401){strideSync.reset();effortDisplay.reset();effortShown=haltedEffort=null;officialNutritionAllowed=false;ambientRoadClock.observe(null,0);sceneClock.clear();journal?.reset();data=null;officialFarm=null;visualReturnScope=null;npcAgeOrigin=null;occupationPacket=null;officialShelf={state:'idle'};if(world63OwnerPlay)showCommunications(false);if(dialog.open)render()}
   const result=await readSocietyResponse(res,Boolean(command));responseDecoded=true;
   if(!command){
    boardingIssue=departureIssue(res.status,result);admissionReceived=true;
    overviewScopeOutcome=overviewScopeReadState(overviewStatus,true,result.visualReturnScope,!!result.me);
    mapScopeReadState=observeMapScopeRead(overviewStatus,true,result.visualReturnScope,!!result.me);
   }
   if(!res.ok){if(command&&!heartbeat&&res.status<500)pending=null;throw Error(result.error||'连接失败')}
   if(!command&&result.me&&typeof result.visualReturnScope==='string')sessionRejected=false;
   if(!command&&result.occupationReadout)occupationPacket=result.occupationReadout;
   if((world63ReadOnly||world63OwnerPlay)&&!command){
    npcAgeOrigin=Number.isSafeInteger(result.npcAgeOriginMs)&&result.npcAgeOriginMs>=0?result.npcAgeOriginMs:null;
   }
   if((world63ReadOnly||world63OwnerPlay)&&(!command||result.trafficClock)){
    const receiptTime=performance.now();
    const continuous=world63OwnerPlay&&requestEpoch===trafficFocusEpoch&&!document.hidden&&requestScope&&
     requestScope===visualReturnScope&&requestScope===result.visualReturnScope;
    ambientRoadClock.observe(result.trafficClock,receiptTime,continuous?requestAt:null);
    effortClockAccepted=issuedSceneEpoch===sceneWakeEpoch&&issuedInForeground&&!document.hidden&&!sceneAsleep&&
     sceneClock.observe(result.trafficClock,result.calendar,receiptTime);
   }
   if(world63OwnerPlay){
    if(!command){
     const now=performance.now();
     if(issuedGearEpoch===ownerLease.epoch()&&!document.hidden){
      ownerEquipmentLastRead=now;ownerEquipSeen=ownerLease.observe(result,issuedGearEpoch,requestAt)
     }
    }else ownerLease.identity(result.me,result.paused);
   }
   if(world63OwnerPlay&&!command)
    officialNutritionAllowed=result?.paused===false&&result.trafficClock?.paused===false&&
     typeof result.visualReturnScope==='string'&&/^[a-f0-9]{64}$/.test(result.visualReturnScope)&&
     (!!result.me||result.admission==='new-player');
   if((world63ReadOnly||world63OwnerPlay)&&['world-not-ready','new-player'].includes(result.admission)){
    strideSync.reset();effortDisplay.reset();effortShown=haltedEffort=null;journal?.reset();data=null;officialFarm=null;
    observePersonalScope(world63OwnerPlay?result.visualReturnScope??null:null);
    officialShelf={state:'idle'};
    if(world63OwnerPlay)showCommunications(false);
    status.textContent='正式登录 · '+(result.admission==='new-player'?'暂无地图存档':'世界尚未初始化')+
     (result.account?' · 原耽银行 '+result.account.deposit+' 元':' · 未开银行账户')+
     (result.paused?' · 世界已暂停':'');
    renderWorldCalendar(status,result.calendar);
    notice.textContent=world63OwnerPlay?'注册与建档都在官网账户完成。此处只显示正式状态，不会创建第二个账号。':'可浏览地图和出行线路。本页没有为你创建存档，也没有搬入试玩资产。';
    if(dialog.open)render();
    return result;
   }
   if(command&&!heartbeat){pending=null;offer=null}
   if(world63OwnerPlay)showCommunications(Boolean(result.me)&&result.paused===false&&(command?communications:result.communications===true));
   if(world63OwnerPlay&&!command){officialFarm=result.officialFarm??null;observePersonalScope(result.visualReturnScope??null)}
   const npcPrevious=data, npcIdentityChanged=world63OwnerPlay&&(
    npcPrevious?.me?.cid!==result.me?.cid||roleGeneration(npcPrevious)!==roleGeneration(result)||
    npcPrevious?.trafficClock?.epoch!==result.trafficClock?.epoch);
   data=result;
   if(npcIdentityChanged)window.dispatchEvent(new Event('xile-npc-communication-scope'));
   syncMap(sceneCompaniesFromCrew(data.firms),data.projects,data.districts,data.weather,data.development);last=performance.now();
   // Only the recently confirmed same-lifetime ordinary GET can suppress a
   // duplicate opening read; POST/boot/role change can never create this proof.
   lastVerifiedOverview=!command&&world63OwnerPlay&&result.me&&requestScope&&requestScope===visualReturnScope&&
    requestScope===result.visualReturnScope&&requestEpoch===trafficFocusEpoch&&issuedSceneEpoch===sceneWakeEpoch&&
    issuedInForeground&&effortClockAccepted&&Number.isSafeInteger(result.worldVersion)&&result.worldVersion>0&&
    readCity===city&&readCrew===overviewCrew()?{snapshot:data,scope:requestScope,generation:roleGeneration(data),cid:data.me.cid,
    city:readCity,crew:readCrew,scene:issuedSceneEpoch,traffic:requestEpoch,at:last}:null;
   // Read-only label from this same ordinary GET. Never persist or replay.
   bakeryReadRecord=null;
   if(lastVerifiedOverview&&!world63ReadOnly&&!sessionRejected){
    const message=districtSupplyNote({data,previous:lastVerifiedOverview,scope:visualReturnScope,city,firm:city*12+6,
     crew:overviewCrew(),scene:sceneWakeEpoch,traffic:trafficFocusEpoch,now:performance.now(),towns});
    if(message)bakeryReadRecord={overview:lastVerifiedOverview,version:data.worldVersion,tick:data.tick,message};
   }
   enterpriseClockAccepted=effortClockAccepted;
   effortClock=world63OwnerPlay||world63ReadOnly?strideClockAnchor(data,effortClockAccepted):null;
   clearTimeout(endTimer);
   cab.observe(data.me.tram);incident.observe(data);
   const careerWork=data.me.work||data.me.assignment,work=careerWork||(cab.active()&&data.me.tram);
   if(work&&!data.me.incident&&!data.paused&&!data.me.suspended&&work.elapsed<shiftMs){
    // Career uses the same accepted server clock as this received snapshot.
    // The existing tram timer remains untouched; transit has its own owner.
    const remaining=careerWork?careerShiftDisplay.pulseDelay(careerTiming(work.elapsed)):(shiftMs-work.elapsed)/50+30;
    const timedSnapshot=data;
    if(remaining!==null&&remaining<=12030)endTimer=setTimeout(()=>{
     if(!document.hidden&&(!careerWork||data===timedSnapshot&&!data.paused&&!data.me.incident&&!data.me.suspended))sync({type:'pulse'})
    },remaining)
   }
   const waiting=data.cases.filter(c=>!c.result&&c.agent&&!c.reply).length;
   tabs.children[4].textContent='案件'+(waiting?' '+waiting:'');
   document.querySelector('#civic').textContent=waiting||data.me.suspended?'待办公务':data.life?.meters?.some(m=>m.stage)?'身体不适':'城市生活';
   status.textContent=(world63ReadOnly?'只读 · ':'')+(data.preview?'试玩银行':'原耽银行')+' · '+(data.account?data.account.deposit+' 元'+(data.account.frozen?'（冻结）':''):'未开户')+'　'+(data.paused?'世界已暂停':(readPublicClock(data.trafficClock)?.rate??50)+' 倍时间');
   if(towns.length>3)renderWorldCalendar(status,data.calendar);
   if(command?.type==='pulse'&&data.me.lastShift?.at===data.now){
    notice.textContent=data.me.history[0];
   }
   if(command&&!heartbeat){
    notice.textContent=data.me.history[0];
    if(command.type==='homeMarket')clearListing();
    if(command.type==='avatar'){drafting=null;draftingScope=null}
    if(['apply','found'].includes(command.type))tab=3;
    if(command.type==='introduce')tab=7;
    if(command.type==='reportIn')tab=8
   }
   if(dialog.open&&(command||!body.querySelector('[data-farm-pending]'))&&!(tab===12&&!command&&body.querySelector('input,textarea')&&[...body.querySelectorAll('input,textarea')].some(x=>x.value||x===document.activeElement))&&(!command||command.type!=='pulse'||tab===3||tab===4||tab===8)){
    const y=body.scrollTop;render();body.scrollTop=command?.type==='apply'?0:y
   }
  if(clinic)clinic.accepted=command?effortClockAccepted:lastVerifiedOverview?.snapshot===result;
  return result
  }catch(e){
   if(world63OwnerPlay)showCommunications(false);
   if(!command){
    mapScopeReadState=observeMapScopeRead(overviewStatus,overviewScopeOutcome==='unavailable',null,false);
    // Reuse the existing six-second original GET recovery tick, never a
    // movement command or an extra busy-loop while the identity is unknown.
    if(mapScopeReadState==='transient'&&!document.hidden)syncAfterError=true;
    observePersonalScope(null);npcAgeOrigin=null;
    body.querySelector('[data-court-review]')?.remove();
    if(occupationPacket){
     occupationPacket=null;
     if(dialog.open&&body.querySelector('[data-occupation-directory]')){const y=body.scrollTop;render();body.scrollTop=y}
    }
    // A stale shared GET cannot cancel a newer foreground authorization.
    if(issuedGearEpoch===ownerLease.epoch()){
     ownerLease.suspend();ownerEquipmentLastRead=-Infinity
    }
    if(!admissionReceived||!boardingIssue)boardingIssue=departureIssue(503);
    ambientRoadClock.observe(null,0);
   }
   if(!data)status.textContent='地图可用 · 共享服务未连接';
   if(data&&command&&command.type==='pulse')syncAfterError=true;
   incident.error(e.message);if(cab.active())cab.error(e.message);
   const uncertain=!!command&&!['pulse','stride'].includes(command.type)&&!responseDecoded;
   const message=e instanceof SyntaxError?'共享生活页面处理异常。'+(command?pendingCommandWarning:'请刷新记录。'):
    typeof e?.message==='string'&&e.message?e.message:'共享生活服务连接异常。';
   notice.textContent=uncertain&&!message.includes(pendingCommandWarning)?message+' '+pendingCommandWarning:message
   return {error:notice.textContent}
  }finally{
   if(!command)visualReturnPending=false;
   busy=false;
   clinicFlight=null;clinic?.release?.(clinic.accepted===true);
   updateIndustryControls?.();
   if(command?.type!=='stride')flushPending();
   readSceneOnWake();overviewGrace.flush()
  }
 }
 function open(c,k,index,section=1,stand,outdoor=false){
  fieldMode=outdoor===true;
  resetPersonalView();
  selectedStand=stand;
  if(section===12)associationPage.index=2;
  clear();
  if(c==null&&towns.length>3&&localCity){
   const at=localCity();
   if(towns[at]){city=at;firm=city*12+sector}
  }
  if(c!=null){city=c;sector=k;firm=index??city*12+sector}
  notice.textContent='';dialog.showModal();show(c!=null?section:data?.me.tram?9:data?.me.assignment?8:data?.me.work?3:0);overviewGrace.request()
 }
 towns.forEach((name,i)=>el(citySelect,'option',name).value=i);
 citySelect.onchange=()=>{selectedStand=undefined;fieldMode=false;city=Number(citySelect.value);firm=city*12+sector;show(tab>2&&tab<5?0:tab);if(towns.length>3)sync()};
 [towns.length>3?'全国':'三城','招聘','企业','我的','案件','市集','街坊','熟人','勤务','车队','法典',...(towns.length>3?['学业','结社']:[]),'交警'].forEach((name,i)=>button(tabs,name,()=>show(i)));
 document.querySelector('#civic').onclick=()=>open();
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&!data?.me.incident&&(data?.me.work||data?.me.assignment)&&!data.paused)sync({type:'pulse'})
 });
 const effortDisplay=createEffortDisplay();
 let effortShown=null,haltedEffort=null,effortAck=0,effortClock=null;
 const strideSync=createStrideSync({now:()=>performance.now(),uuid:()=>crypto.randomUUID(),
  send:sync,ready:()=>!world63ReadOnly&&!!data?.me&&!data.paused&&!data.me.incident&&!data.me.tram&&!busy,
  hidden:()=>document.hidden,schedule:setTimeout,wake:flushPending});
 const ownerEquipmentRead=createOwnerEquipmentRead({ready:()=>!busy&&!(dialog.open&&body.querySelector('.avatarEditor[open]')),
  read:()=>sync()});
 function refreshOwnerEquipment(force=false){
  if(!world63OwnerPlay||!force&&performance.now()-ownerEquipmentLastRead<10_000)return Promise.resolve(null);
  return ownerEquipmentRead.request(ownerLease.epoch());
 }
 const ownerForeground=createOwnerEquipmentForeground({lease:ownerLease,hidden:()=>document.hidden,
  read:()=>fetch(endpoint,{cache:'no-store',credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'}}),
  observed:(valid,code)=>{
   ownerEquipmentLastRead=performance.now();ownerEquipSeen=valid;
   if(code===401||code===403){
    sessionRejected=true;mapScopeReadState=observeMapScopeRead(code,false,null,false);workforceCapacityReadState.clear?.();observePersonalScope(null);showCommunications(false);occupationPacket=null;
    if(dialog.open&&body.querySelector('[data-occupation-directory]')){const y=body.scrollTop;render();body.scrollTop=y}
   }
  }});
 if(world63OwnerPlay){
  document.addEventListener('visibilitychange',()=>{
   ownerLease.suspend();ownerEquipmentLastRead=-Infinity;
   if(document.hidden)return;
   if(ownerLease.intended()&&ownerLease.scope())void ownerForeground.wake().then(valid=>{
    if(!valid&&!document.hidden&&ownerLease.intended()&&!ownerLease.valid())void refreshOwnerEquipment(true)
   });
  });
  window.addEventListener('pagehide',()=>{ownerLease.suspend();ownerEquipmentLastRead=-Infinity});
  window.addEventListener('pageshow',e=>{
   if(!e.persisted||document.hidden)return;
   if(ownerLease.intended()&&!ownerLease.valid())void ownerForeground.wake()
  })
 }
 if(world63OwnerPlay||world63ReadOnly){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)armSceneWake();else resumeScene()});
  window.addEventListener('pagehide',armSceneWake);
  window.addEventListener('pageshow',event=>{if(event.persisted)resumeScene()})
 }
 function flushPending(){
  if(busy||strideSync.pump(true))return;
  if(commandQueue.length){const next=commandQueue.shift();next.resolve(sync(next.command));return}
  ownerEquipmentRead.pump();
 }
 sync();
 setInterval(createSocietyAutomaticRefreshTick({
  readInputs:()=>({data,busy,officialNational:world63OwnerPlay,readOnly:world63ReadOnly,hidden:document.hidden,tramActive:!!data?.me?.tram&&cab.active(),dialogOpen:dialog.open,tab,focusInside:body.contains(document.activeElement),syncAfterError}),
  sync,clearSyncAfterError:()=>{syncAfterError=false}
 }),6000);
 setInterval(()=>{if((data||world63OwnerPlay)&&!document.hidden&&!dialog.open&&((!data?.me?.work&&!data?.me?.assignment)||ownerEquipSeen))sync()},30000);
 function clock(){return (data.now+(data.paused?0:(performance.now()-last)*50))/3600000+8}
 function exert(running,immediate=false){
  if(!data?.me||data.paused||data.me.incident||data.me.tram){effortDisplay.reset();effortShown=haltedEffort=null;return}
  const now=performance.now(),visibleRun=!!running&&!document.hidden;
  const projected=world63OwnerPlay||world63ReadOnly?strideWorldTime(effortClock?.worldMs??data.now,last,now,effortClock?.rate??0):data.now+Math.max(0,now-last)*50;
  const clock=strideMotionClock(effortClock,last,now);
  const serverRunning=data.me.effort?.running===true;
  if(!visibleRun)strideSync.input(false,projected,serverRunning,immediate);
  else if(strideSync.stopping())strideSync.input(effortShown?.canRun!==false,projected,serverRunning);
  if(strideSync.stopping()){
   haltedEffort??=effortShown??effortDisplay.sample(data.me,strideSync.project(projected),now,false,{hold:true,clock});
   strideSync.pump();
   return {...haltedEffort,stopPending:true}
  }
  if(effortAck!==strideSync.acknowledged()){effortAck=strideSync.acknowledged();effortDisplay.reset()}
  else if(haltedEffort)effortDisplay.resetTiming();
  haltedEffort=null;
  const b=effortDisplay.sample(data.me,projected,now,visibleRun,{hold:strideSync.holding(),clock});
  if(visibleRun)strideSync.input(b.canRun,projected,serverRunning);
  strideSync.pump();effortShown=b;
  return {...b,stopPending:strideSync.stopping()}
 }
 document.addEventListener('visibilitychange',()=>{
  effortDisplay.resetTiming();
  if(document.hidden)exert(false,true);
 });
 window.addEventListener('pagehide',()=>exert(false,true));
 function openPersonalJournal(){
  if(!journal||!journalIdentity())return false;
  open();show(3);
  const ticket=bindJournalScope();
  if(!journalCurrent(ticket))return false;
  void loadOwnJournal(ticket);return true
 }
 return {open,openPersonalJournal,visit,exert,clinicReadGate,refreshResidents:()=>sync(),refreshOwnerEquipment,trade:()=>data?.me.trade,tradeSnapshot:()=>data,enterpriseDeliveryClock:()=>({clock:data?.trafficClock,receivedAt:last,accepted:world63OwnerPlay&&enterpriseClockAccepted&&!!data&&!sceneWakePending&&!sceneAsleep&&!document.hidden,hidden:document.hidden}),officialFarm:()=>officialFarm,visualReturnScope:()=>visualReturnScope,sessionRejected:()=>sessionRejected,ownerSuperWalkAllowed:()=>world63OwnerPlay&&ownerLease.valid(),
  ownerSuperWalkIntended:()=>ownerLease.intended(),ownerSuperWalkEquipped:()=>ownerLease.equipped(),
  ownerSuperWalkScope:()=>ownerLease.scope(),setOwnerSuperWalkIntent:(value,scope)=>ownerLease.set(value,scope),officialNutritionAllowed:()=>officialNutritionAllowed&&data?.paused!==true,visualReturnPending:()=>visualReturnPending,mapScopeReadState:()=>mapScopeReadState,mapScopeReadEpoch:()=>observeMapScopeRead.epoch(),roadClockPaused:()=>ambientRoadClock.paused(),communicationsAllowed:()=>communications,npcCommunicationScope:()=>{
   if(!world63OwnerPlay||!communications||sessionRejected||!visualReturnScope||
    !/^[a-f0-9]{64}$/.test(visualReturnScope)||data?.visualReturnScope!==visualReturnScope||
    typeof data?.me?.cid!=='string'||!data.me.cid||!Number.isSafeInteger(roleGeneration(data)))return null;
   return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])
  },compete:a=>!a&&busy?null:sync(a),canDrive,street:incident.street,sceneTime:incident.time,npcWorldTime,residentAgeTime,trafficTime,roadVisualTime,sceneClockReady:()=>sceneClock.ready(),sceneHour:()=>sceneClock.hour(performance.now()),sceneLightHour:()=>sceneClock.preciseHour(performance.now()),
  attempt:(model,city,location)=>sync({type:'attemptSpecial',model,city,...location}),dealership(model){
   fleetGroup=modelGroup(model);open();show(9);
   body.querySelector('[data-listing="'+model+'"]')?.scrollIntoView({block:'start'})
  },generation:()=>data?.life?.generation||1,
  delay:city=>data?.districts[city]?.delayUntil>data?.now+(data?.paused?0:(performance.now()-last)*50),
  challenge:incident.begin,alerts:()=>data?.streetAlerts||[],tramPost:sync,unit:()=>data?.me.unit,contact(index){
  if(!data)return;
  open(data.firms[Math.floor(index/5)].city,Math.floor(index/5)%12,Math.floor(index/5),7);
  if(!data.me.friends?.[index])sync({type:'introduce',resident:index})
 },boardingIssue:()=>boardingIssue,live:()=>!world63ReadOnly&&!!data&&!data.paused,day:()=>data?Math.floor(clock()/24):null,hour:()=>data?Math.floor(clock())%24:null}
}
