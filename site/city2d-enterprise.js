import {address,frontage,industries,isMarketStock,towns} from './city2d-jobs.js';
import {readPublicClock} from './city2d-world-calendar.js';
import {localDay} from './city2d-leisure.js';

export function shopDoorNotice(lot,id,firms){
 if(!lot||lot.plotId!==id||lot.site||lot.use!=='retail'||!isMarketStock(lot.sector)||
    !Number.isSafeInteger(lot.city)||!towns[lot.city])return null;
 const standard=address(lot.city,lot.sector).id===id;
 const index=standard?lot.city*industries.length+lot.sector:lot.firm;
 if(!Number.isSafeInteger(index)||index<0)return null;
 const firm=firms?.[index];
 if(!firm||firm.city!==lot.city||firm.sector!==lot.sector)return null;
 if(!standard&&!(firm.sites||[]).some(n=>Number.isSafeInteger(n)&&n>=0&&frontage(lot.city,n).id===id))return null;
 return {id,index,city:lot.city,sector:lot.sector,name:lot.name,open:firm.open===true&&!firm.sealed,
  sealed:!!firm.sealed,product:industries[lot.sector].product,
  stock:Number.isSafeInteger(firm.stock)&&firm.stock>=0?firm.stock:null,
  price:Number.isSafeInteger(firm.price)&&firm.price>0?firm.price:null};
}

// Only registered, open and supplied peers of the same retail trade are
// considered. A generated slot is not enough: resolve the actual door and
// compare it with the same firm's current licence snapshot again.
export function similarShopDestinations(source,firms,{x,y,locate}){
 if(!source||typeof locate!=='function'||![x,y].every(Number.isFinite))return [];
 const locations=[];
 const primary=address(source.city,source.sector);
 if(towns[source.city])locations.push(primary);
 for(const firm of firms||[]){
  if(!firm||firm.city!==source.city||firm.sector!==source.sector||firm.open!==true||firm.sealed||!(firm.stock>0))continue;
  for(const i of firm.sites||[])if(Number.isSafeInteger(i)&&i>=0)locations.push(frontage(source.city,i));
 }
 const seen=new Set([source.id]);
 return locations.flatMap(entry=>{
  if(seen.has(entry.id))return [];
  seen.add(entry.id);
  const destination=locate(entry);
  const shop=shopDoorNotice(destination?.lot,entry.id,firms);
  if(!shop?.open||destination?.lot?.closed===true||!(shop.stock>0)||!destination?.point?.slice(0,2).every(Number.isFinite))return [];
  const [u,v]=destination.point,distance=Math.hypot(x-u,y-v);
  return [{...shop,x:u,y:v,distance}];
 }).sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));
}

// Keep the original three nearest actual doors, plus one verified cheapest
// if it falls outside those three. Unknown quotes are never lowest. This
// remains the existing nearby, same-product, current-stock physical scope;
// no route is calculated until the player explicitly chooses a door.
export function nearbyShopChoices(source,firms,{x,y,locate,walkable}){
 if(!source||!Number.isSafeInteger(source.city)||!towns[source.city]||!isMarketStock(source.sector)||
    typeof walkable!=='function')return [];
 const eligible=similarShopDestinations(source,firms,{x,y,locate})
  .filter(q=>q.distance<=4800&&walkable(q.x,q.y));
 const quoted=eligible.filter(q=>Number.isSafeInteger(q.price)&&q.price>0);
 const lowest=quoted.reduce((best,q)=>best===null||q.price<best?q.price:best,null);
 const best=lowest===null?null:quoted.find(q=>q.price===lowest);
 const chosen=eligible.slice(0,3);
 if(best&&!chosen.some(q=>q.id===best.id))chosen.push(best);
 const doorCounts=new Map();
 for(const q of eligible)doorCounts.set(q.index,(doorCounts.get(q.index)??0)+1);
 return chosen.map(q=>({...q,lowestKnown:lowest!==null&&q.price===lowest,
  sharedInventory:doorCounts.get(q.index)>1}));
}

// Existing original developer order only: no rental, land title or licence.
// The authoritative original owner still checks the board, construction
// phase, available contractors, inventory and bank receipt.
export function currentOriginalDevelopmentOrder(snapshot,site,args,plans){
 if(snapshot?.preview!==false||snapshot.paused!==false||!snapshot.me||snapshot.me.suspended||snapshot.me.incident||
    !site||!args||args.type!=='develop'||args.id!==site.id||!Array.isArray(plans)||
    (snapshot.development!==undefined&&(!snapshot.development||typeof snapshot.development!=='object'||Array.isArray(snapshot.development)))||
    snapshot.account?.frozen||!Number.isSafeInteger(snapshot.account?.deposit)||snapshot.account.deposit<0)return false;
 // The original initial world omits the optional development collection.
 // Its exact registered byDoor site still has the original initial phase;
 // malformed present records remain unavailable. The guarded current
 // original board and server CAS must also agree before any submission.
 const phase=snapshot.development?.[site.id]?.phase??site.phase;
 if(phase!==args.phase)return false;
 if(args.kind===-1)return phase==='derelict'&&snapshot.account.deposit>=60;
 const plan=Number.isSafeInteger(args.kind)&&plans[args.kind];
 return phase==='vacant'&&!!plan&&Number.isSafeInteger(plan.cost)&&plan.cost>0&&snapshot.account.deposit>=plan.cost;
}

// National service licences. Sector indexes point into the existing suppliers.
export const licences=[
 {office:'housing',desk:'住房登记',service:'短租一晚',item:'住宿',input:9,price:32,benefit:'恢复 24 体力'},
 {office:'market',desk:'食品经营登记',service:'购买简餐',item:'简餐',input:6,price:18,benefit:'恢复 12 体力'},
 {office:'health',desk:'诊所执业登记',service:'预约康复',item:'康复',input:4,price:36,benefit:'恢复 12 健康'},
 {office:'education',desk:'办学登记',service:'参加补习',item:'补习',input:5,price:26,benefit:'每游戏日一次，增加 1 学分'}
];
export const orderCost=48,openingCapital=120;
const restockQuantity=6;
const restockStockLimit=18;

// The existing service is an immediate in-world benefit, not a stored
// meal/medical item, room title or tuition entitlement. Only show a known
// original refusal from this actor's current authorized read. The original
// world owner still decides and applies any purchase.
export function licensedServiceAvailability(snapshot,kind){
 const me=snapshot?.me;
 if(snapshot?.preview!==false||!me)return {blocked:false,note:''};
 if(kind===0||kind===1){
  if(Number.isFinite(me.energy))return {blocked:me.energy>=100,note:me.energy>=100?'当前体力已满，暂不能购买此即时体力恢复服务。':''};
  return {blocked:false,note:'本人当前体力待核实；服务仍以原柜台审核为准。'};
 }
 if(kind===2){
  if(Number.isFinite(me.health))return {blocked:me.health>=100,note:me.health>=100?'当前健康已满，暂时无需康复服务。':''};
  return {blocked:false,note:'本人当前健康状态待核实；服务仍以原柜台审核为准。'};
 }
 if(kind===3){
  const clock=readPublicClock(snapshot.trafficClock),day=me.tuitionDay;
  // Only the same original accumulated world-time day is meaningful. A
  // displayed calendar, local wall clock or unverified legacy date cannot
  // establish this daily limit.
  if(!clock||!Number.isSafeInteger(snapshot.now)||snapshot.now<0||clock.worldMs<snapshot.now||!Number.isSafeInteger(day)||day<0){
   return {blocked:false,note:'本日补习记录待核实；每日一次仍以原柜台审核为准。'};
  }
  const blocked=day===localDay(clock.worldMs);
  return {blocked,note:blocked?'已完成本游戏日的补习，每日可办理一次。':''};
 }
 return {blocked:false,note:''};
}
function retailStockNotice(shop){
 if(!Number.isSafeInteger(shop.stock)||shop.stock<0)return '库存待核实，请刷新账目。';
 if(shop.stock===0)return shop.open?'当前已售罄。':'库存为 0 份。';
 if(shop.mine&&shop.stock<=restockQuantity)return '低库存 · 余 '+shop.stock+' 份。';
 return '';
}

export function shopStaffingReviewLines(review){
 if(review?.source!=='owner-recorded-enterprise-books-v1'||review.readOnly!==true)return [];
 const lines=['用工与工资预算（只读建议）'];
 if(review.status!=='recorded-closed-period'){
  const missing=review.status==='no-recorded-closed-period';
  lines.push(missing?'尚无已记录关账；不能把未观测成交当成0笔。':'现有登记或账页无法核实，暂不判断可补员。');
  lines.push('需求、岗位、现员及批准工资预算仍未核实。');
  return lines;
 }
 lines.push('已关账班次 '+review.observedWindow+'：已记收入 '+review.revenue+' · 工资过账 '+review.recordedWages+
  ' · 其他成本 '+review.otherCosts+' · 净盈亏 '+review.recordedNetProfit+' 联邦币');
 lines.push(review.recordedSales==null?'该班成交笔数未单独记录，不能使用累计销量替代。':
  '该班已记成交 '+review.recordedSales+' 笔。');
 lines.push('未满足需求未记录，不能认定没有需求。');
 if(review.coverage==='legacy-postings-only')lines.push('旧账仅覆盖已记录部分，不能据此确认完整盈利或补员能力。');
 if(review.roleReference){
  const job=review.roleReference;
  lines.push('参考岗位：'+job.title+' · '+job.wagePerShift+' 联邦币/完整班次（不是本企业已批准工资）。');
 }
 if(Number.isSafeInteger(review.profitReferenceShifts))
  lines.push('本期已记正净利理论折合 '+review.profitReferenceShifts+' 个参考工班；非可用预算、非招聘名额。');
 lines.push(review.recommendation==='review-loss-before-adding-staff'?'建议：先复核亏损和成本，再评估新增岗位。':
  review.recommendation==='review-with-no-recorded-surplus'?'建议：暂未见可用于测算的经营结余，先核实成本与预算。':
  '建议：可评估补员需要，但先核实岗位与预算。');
 lines.push('岗位上限、现员和批准工资预算未核实；暂无确定招聘人数，不自动招聘或裁员。');
 return lines;
}

// Public-clock time is distinct from the ledger's processed instant. The
// display never creates stock or triggers a transaction; a due but unposted
// delivery stays explicitly pending. Only extrapolate a fresh accepted anchor.
export function deliveryRemainingText(delivery,state,at=performance.now()){
 if(!Number.isSafeInteger(delivery?.due)||delivery.due<0)return '到货时间尚未核实';
 const clock=readPublicClock(state?.clock);
 if(!clock||state?.accepted!==true||!Number.isFinite(state.receivedAt)||!Number.isFinite(at)||at<state.receivedAt)
  return '世界时钟待同步，无法核对到货时间';
 const rawLeft=delivery.due-clock.worldMs;
 if(rawLeft<=0)return '已到期，待服务器结算';
 if(at-state.receivedAt>30000||state.hidden===true)return '世界时钟待同步，无法核对到货时间';
 if(clock.paused)return '世界已暂停 · 剩余 '+Math.ceil(rawLeft/1000)+' 游戏秒';
 const remaining=rawLeft-(at-state.receivedAt)*clock.rate;
 if(remaining<=0)return '按最新校时预计已到期，待服务器结算';
 return '预计剩余 '+Math.ceil(remaining/(1000*clock.rate))+' 秒（现实时间）';
}

// A formal licensed counter is bound to the role and room at opening.
// Temporary loss may hide the prior role's readout but cannot assign it to a
// different role. A genuine rejection or role/room change is permanent for
// this view; a later opening needs its own current proof.
const validCounterScope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
function counterIdentity(snapshot,scope){
 const me=snapshot?.me,generation=me?.generation??snapshot?.life?.generation;
 if(snapshot?.preview!==false||snapshot.visualReturnScope!==scope||!validCounterScope(scope)||
    typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(generation)||generation<1)return null;
 return JSON.stringify([scope,me.cid,generation]);
}
export function createLicensedShopViewGuard({read,at}){
 const first=read(),key=at()&&!first?.rejected&&!first?.hidden&&first?.state==='confirmed'?
  counterIdentity(first.snapshot,first.scope):null;
 const scope=key?first.scope:null;
 let denied=!key;
 function inspect(){
  if(denied||!at()){denied=true;return {status:'denied',snapshot:null}}
  const q=read(),identity=counterIdentity(q?.snapshot,q?.scope);
  if(!q||q.rejected||q.state==='rejected'||q.state==='unavailable'||
     validCounterScope(q.scope)&&q.scope!==scope||q.state==='confirmed'&&identity&&identity!==key){
   denied=true;return {status:'denied',snapshot:null}
  }
  if(q.hidden||q.state!=='confirmed'||identity!==key)return {status:'wait',snapshot:null};
  return {status:'ready',snapshot:q.snapshot};
 }
 return {key,status:()=>inspect().status,snapshot:()=>inspect().snapshot,
  accepts:snapshot=>inspect().status==='ready'&&counterIdentity(snapshot,scope)===key};
}

// Keep any uncertain paid receipt confined to its original role, even when
// another role opens this same reused modal. No automatic repeat/new charge.
const counterFlights=new WeakMap(),counterNeedsRead=new WeakMap();
const needsCounterRead=(modal,key)=>counterNeedsRead.get(modal)?.has(key)===true;
function setCounterRead(modal,key,needed){
 let roles=counterNeedsRead.get(modal);
 if(needed){if(!roles){roles=new Set();counterNeedsRead.set(modal,roles)}roles.add(key)}
 else if(roles){roles.delete(key);if(!roles.size)counterNeedsRead.delete(modal)}
}
export function shopCounter({id,kind,society,button,title,body,actions,modal,viewGuard,invalidView}){
 const licence=licences[kind];
 const foodShop=licence.office==='market';
 let staffingExpanded=false,deliveryTimer=null;
 const marker=Symbol('delivery-time'),key=viewGuard?.key??'legacy-counter';
 function hide(state){
  clearInterval(deliveryTimer);deliveryTimer=null;
  const flight=counterFlights.get(modal);
  if(flight?.key===key&&flight.op)setCounterRead(modal,key,true);
  if(modal.open){actions.replaceChildren();title.textContent='营业执照与柜台';body.textContent='身份或位置待核实，账目已隐藏。';invalidView?.(state)}
 }
 function viewReady(){
  const state=viewGuard?.status()??'ready';
  if(state!=='ready'){hide(state);return false}
  return true;
 }
 function show(data,notice=''){
  clearInterval(deliveryTimer);deliveryTimer=null;
  if(!viewReady())return;
  if(viewGuard&&!viewGuard.accepts(data)){hide('wait');return}
  if(!data)return;
  let delivery=null;
  const shop=data.enterprises?.[id],readOnly=counterFlights.has(modal)||needsCounterRead(modal,key);
  const text=[notice,readOnly?'本柜台操作尚待账目核验；请先只读刷新，不会自动重试原操作。':'',
    '个人存款 '+(data.account?.deposit??'—')+' 元'];
  title.textContent=licence.desk+' · '+(shop?shop.open?'营业中':'休息中':'待登记');
  actions.replaceChildren();
  function add(label,op,price){
   if(op&&readOnly)return;
   const b=button(label,async()=>{
    if(!modal.open||!actions.contains(b)||!viewReady()||counterFlights.has(modal)||
       op&&needsCounterRead(modal,key))return;
    if(op==='buy'){
     const latest=society.tradeSnapshot();
     if((!viewGuard||viewGuard.accepts(latest))&&latest?.enterprises?.[id]?.kind===kind&&licensedServiceAvailability(latest,kind).blocked){
      show(latest);return;
     }
    }
    const flight={key,op};counterFlights.set(modal,flight);
    for(const child of actions.children)child.disabled=true;
    let reply;
    try{reply=await society.compete(op?{type:'enterprise',id,op,price}:undefined)}
    catch{reply=null}
    finally{if(counterFlights.get(modal)===flight)counterFlights.delete(modal)}
    const accepted=!!reply?.me&&(!viewGuard||viewGuard.accepts(reply));
    if(op&&!accepted)setCounterRead(modal,key,true);
    if(!op&&accepted)setCounterRead(modal,key,false);
    if(!modal.open||!actions.contains(b)||!viewReady())return;
    const uncertain=op&&!accepted?'操作结果未确认，请只读刷新核对原账目。':'';
    show(accepted?reply:data,[reply?.error,uncertain||(!accepted?'账目同步未确认，请稍后刷新':op?reply.me?.history?.[0]??'账目已同步，请核对结果。':'已刷新')].filter(Boolean).join(' '))
   });
   actions.append(b)
  }
  if(!shop){
   text.push('本址公开招募经营者。登记后个人存款转入独立经营账户，已建成的公共楼仍可进入。');
   add('登记经营 · 注资 '+openingCapital+' 元','register')
  }else{
   const knownStock=Number.isSafeInteger(shop.stock)&&shop.stock>=0;
   text.push(shop.number,licence.benefit+' · 库存 '+(foodShop&&!knownStock?'待核实':shop.stock+' 份'));
   if(foodShop)text.push(retailStockNotice(shop));
   const foodQuoteKnown=Number.isSafeInteger(shop.price)&&shop.price>=1&&shop.price<=200;
   if(foodShop&&shop.open&&knownStock&&shop.stock>0&&!foodQuoteKnown)text.push('现行报价待核实，请刷新账目。');
   if(shop.open&&(foodShop?knownStock&&shop.stock>0&&foodQuoteKnown:shop.stock)){
    const service=shop.kind===kind?licensedServiceAvailability(data,kind):{blocked:false,note:''};
    if(service.note)text.push(service.note);
    if(!service.blocked)add(licence.service+' · '+shop.price+' 元','buy',shop.price);
   }
   if(shop.mine){
    text.push('企业余额 '+shop.cash+' 元 · 累计成交 '+shop.sales+' 次');
    const books=shop.pnl;
    if(books)text.push('损益 收入 '+books.revenue+' − 工资 '+books.wages+' − 成本 '+books.costs+' = 净利 '+books.netProfit+' 元');
    const review=shopStaffingReviewLines(shop.staffingReview);
    if(review.length){
     if(staffingExpanded)text.push(...review);
     const reviewButton=button(staffingExpanded?'收起用工建议':'查看用工建议（只读）',()=>{
      if(!modal.open||!actions.contains(reviewButton)||!viewReady()||counterFlights.has(modal))return;
      staffingExpanded=!staffingExpanded;show(data,notice)
     });
     actions.append(reviewButton)
    }
    if(Number.isFinite(shop.complaintIndex))text.push('公众投诉指数 '+shop.complaintIndex+(shop.protest?.triggered?' · 总部外出现'+shop.protest.tierName:''));
    if(shop.pendingPrice)text.push('待审批报价 '+shop.pendingPrice.price+' 元');
    if(shop.priceHistory?.length)text.push('价格档案 '+shop.priceHistory.length+' 条，现行 '+shop.price+' 元');
    if(shop.localBookings||shop.remoteBookings)
     text.push('街坊订单 · 本市 '+(shop.localBookings||0)+' 笔 · 异地预约 '+(shop.remoteBookings||0)+' 笔');
    if(foodShop&&shop.delivery)text.push('补货在途 · 到货结算后才计入可售库存。');
    const d=shop.delivery;
    if(d){delivery=d;text.push(marker)}
    else if((!foodShop||knownStock)&&shop.stock<=restockStockLimit){
     if(foodShop&&(!Number.isSafeInteger(shop.cash)||shop.cash<0))text.push('进货资金待核实，请刷新账目。');
     else if(foodShop&&shop.cash<orderCost)text.push('进货差 '+(orderCost-shop.cash)+' 元 · 每批 '+restockQuantity+' 份，含运费 '+orderCost+' 元。');
     else add('进货 '+restockQuantity+' 份 · 含运费 '+orderCost+' 元','order');
    }
    add(shop.open?'暂停营业':'开始营业',shop.open?'close':'open');
    if(shop.pendingPrice){
     add('审批调价至 '+shop.pendingPrice.price+' 元','approvePrice');
     add('撤回调价提案','rejectPrice')
    }else if(Number.isSafeInteger(shop.price)&&shop.price>=1&&shop.price<=200){
     const lower=Math.max(1,shop.price-2),higher=Math.min(200,shop.price+2);
     if(lower<shop.price)add('提案降价至 '+lower+' 元','proposePrice',lower);
     if(higher>shop.price)add('提案提价至 '+higher+' 元','proposePrice',higher)
    }
    text.push('柜台暂不支持发薪。员工仍可按原流程领取已结算的工资。');
    add('追加 60 元','deposit');
    if(shop.cash>=orderCost+30)add('取回 30 元','withdraw');
    text.push(...shop.journal.slice(0,3))
   }
  }
  add('刷新账目');
  const lines=text.filter(Boolean);
  if(!delivery){body.textContent=lines.join('\n');return}
  const i=lines.indexOf(marker),node=body.ownerDocument.createTextNode('');
  body.replaceChildren(body.ownerDocument.createTextNode(lines.slice(0,i).join('\n')+'\n'),node,
   body.ownerDocument.createTextNode(i===lines.length-1?'':'\n'+lines.slice(i+1).join('\n')));
  const sameDelivery=d=>d&&d.due===delivery.due&&d.source===delivery.source&&d.carrier===delivery.carrier&&d.km===delivery.km;
  const update=()=>{
   if(!modal.open||!node.isConnected){clearInterval(deliveryTimer);deliveryTimer=null;return}
   if(!viewReady())return;
   const latest=society.tradeSnapshot()?.enterprises?.[id];
   const prefix=delivery.source+' → '+delivery.carrier+' · '+delivery.km+' km · ';
   if(latest&&(!latest.mine||!sameDelivery(latest.delivery))){node.textContent=prefix+'服务器账目已更新，请刷新账目';return}
   let state=null;
   // Old loaded map adapters cannot establish a fresh clock anchor.
   if(typeof society.enterpriseDeliveryClock==='function')state=society.enterpriseDeliveryClock();
   node.textContent=prefix+deliveryRemainingText(delivery,state);
  };
  update();if(node.isConnected&&modal.open)deliveryTimer=setInterval(update,500)
 }
 show(society.tradeSnapshot())
 return {recheck:viewReady};
}

// Public exhibit lighting for one existing ground-floor mall, never a shop,
// bank transaction, or in-stock SKU. Other generated buildings keep their own uses.
export const sunnyMallId='road-965959729';
export const sunnyShowcase=Object.freeze({x:166,y:234,front:24,fixture:0});
export function sunnyMallFloor(lot,floor){
 return floor===1&&lot?.plotId===sunnyMallId&&lot.name==='晴日商场'&&lot.use==='retail'&&
  !lot.site&&!lot.closed&&lot.firm==null&&lot.sector==null;
}
export function showcaseLight(){
 let lit=null;
 function same(ctx,t){
  return lit&&ctx?.scope===lit.scope&&ctx.room===lit.room&&Number.isFinite(t)&&t<lit.until;
 }
 return {
  current(ctx,t){
   if(!same(ctx,t))lit=null;
   return !!lit
  },
  toggle(ctx,t){
   if(!ctx?.scope||ctx.room!==sunnyMallId+':1'||!Number.isFinite(t))return null;
   if(same(ctx,t)){lit=null;return false}
   lit={scope:ctx.scope,room:ctx.room,until:t+15000};return true
  }
 };
}
export function paintSunnyShowcaseLight(ctx,box){
 const [x,y,w,h]=box;
 ctx.save();ctx.globalCompositeOperation='screen';
 const beam=ctx.createRadialGradient(x+w/2,y+h/2,5,x+w/2,y+h/2,w*.64);
 beam.addColorStop(0,'#fff2bbbd');beam.addColorStop(.48,'#ffe1a84f');beam.addColorStop(1,'#ffe1a800');
 ctx.fillStyle=beam;ctx.fillRect(x-10,y-13,w+20,h+29);
 ctx.globalCompositeOperation='source-over';
 ctx.fillStyle='#fff0b5';ctx.fillRect(x+8,y-12,w-16,3);
 ctx.restore()
}
