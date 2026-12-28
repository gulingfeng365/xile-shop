// Read one model family from an internally verified district checkpoint.
// Slot numbers, dwelling doors and work units belong only to this model.
import {upper,postInfo,dwelling,restoreV3Ranks,child,senior,workedFlag,employedFlag,check} from './national-roster.mjs';
import {attributes,openingExperience,entryStatus,careerEvent} from './national-careers.mjs';
import {decodeJoint} from './national-coop.mjs';
import {planEvening,eveningBlocks,lastCollection,tableServings} from './national-evening.mjs';
import {readInsurance} from './national-income.mjs';
import {pocketBook} from './national-pockets.mjs';
import {adultShare} from './national-wallets.mjs';
import {dineIn,produce,takeout,community,marketQuotes,mealKinds,unpackOrder,servicePrice,lunchPrice} from './national-dining.mjs';
import {editionOf} from './national-editions.mjs';
import {courierShifts} from './national-meal-trips.mjs';
import {courierAt,foodCollection} from './national-commute.mjs';
import {passengerTrip} from './national-day-travel.mjs';
import {routeFor} from './national-worksites.mjs';
import {industries,shiftMs} from '../../../site/city2d-jobs.js';

const buyer=8,second=16,rest=32,unfunded=64,noRoute=128;

// Invert one district once, not a nationwide linear search per lookup.
export function districtReader(d,book,origin,state,reserves){
 const {families}=book,day=state?.day??0,old=!!state&&!state.careers;
 const {careers,receipts}=state??{};
 const shifts=courierShifts(state?.report?.places);
 const cash=state?.cash??reserves;
 check(cash?.length===families.length-1,'missing-reserves');
 const ranks=old?restoreV3Ranks(d,book,day):careers?new Int32Array(d.population).fill(-1):book.assignment;
 const staff=new Uint32Array(book.units),present=new Uint32Array(book.units);
 if(careers)for(let rank=0;rank<careers.holders.length;rank++){
  const i=careers.holders[rank]-1;
  if(i<0)continue;
  check(i<d.population&&ranks[i]===-1,'invalid-post-holder');
  ranks[i]=rank;
  if(careers.relief?.[rank]){
   const temp=careers.relief[rank]-1;
   check(temp<d.population&&ranks[temp]===-1&&(state.events[i]&rest)&&!(state.flags[i]&workedFlag)&&
    (state.flags[temp]&workedFlag)&&!(state.flags[temp]&(child|senior|employedFlag)),'invalid-cover');
   ranks[temp]=rank;
  }
 }
 for(let i=0;i<d.population;i++){
  const rank=ranks[i],f=state?.flags[i]??book.flags[i];
  const temp=rank>=0&&careers?.relief?.[rank]===i+1;
  check((rank>=0&&!temp)===!!(f&employedFlag)&&(!(f&workedFlag)||rank>=0),'inconsistent-appointment');
  if(rank<0)continue;
  const u=book.unit[rank];
  if(!temp)staff[u]++;
  if(f&workedFlag)present[u]++;
 }

 function employer(rank){
  const u=book.unit[rank];
  const payroll=careers?.payroll[u]??null,proceeds=careers?.revenue[u]??null;
  return {openingStaff:book.staff[u],currentStaff:staff[u],vacancies:book.seats[u]-staff[u],present:present[u],
   payroll,proceeds,tax:receipts?.taxByUnit[u]??null,closingCash:careers?.funds[u]??null};
 }
 function coPurchase(h){
  if(!receipts?.joint?.[h])return null;
  const c=decodeJoint(receipts.joint[h]);
  const {partner}=c,other=decodeJoint(receipts.joint[partner]);
  check(other?.partner===h&&other.price===c.price&&other.lead!==c.lead&&partner!==h,'co-purchase-disagreement');
  for(let i=families[partner];i<families[partner+1];i++)if(state.events[i]&buyer){
   return {partnerBuyer:origin+i,paid:c.paid,price:c.price,lead:c.lead};
  }
  throw Error('missing-partner-buyer');
 }
 function checkSlot(slot){
  check(Number.isSafeInteger(slot)&&slot>=origin&&slot<origin+d.population,'invalid-district-slot');
 }
 function checkMinute(minute){
  check(Number.isInteger(minute)&&minute>=0&&minute<1440,'invalid-day-minute');
 }
 const market=receipts?.orders?marketQuotes(d.city,day):null;
 let previousBill;
 function bill(h){
  if(previousBill?.h===h)return previousBill;
  const first=families[h],last=families[h+1];
  let adults=0,earned=0,mealSales=0,otherPortions=0;
  for(let i=first;i<last;i++){
   if(!(book.flags[i]&child))adults++;
   if(receipts&&state.flags[i]&workedFlag)earned+=postInfo(book,ranks[i]).pay*(state.events[i]&second?2:1);
   const plate=receipts?.plates?.[i];
   if(plate){mealSales+=lunchPrice[plate];otherPortions++}
  }
  const o=unpackOrder(receipts?.orders?.[h]);
  let order=null;
  if(o){
   const quote=market[o.window],paid=servicePrice(o.kind,o.count,quote.price);
   order={kind:mealKinds[o.kind],count:o.count,adult:origin+first+o.adult,start:o.start,end:o.end,paid,
    item:o.kind===produce?quote.item:null};
   otherPortions+=o.count;mealSales+=paid;
  }
  const packSales=receipts?.spent[h]??0,gross=packSales+mealSales;
  const mealAid=Math.min(gross,receipts?.aid?.[h]??0),spent=gross-mealAid;
  const insurance=receipts?.insurance?{...readInsurance(receipts.insurance[h]),incomeDays:state.report.incomeDays,
   periodIncome:receipts.periodIncome[h]}:null;
  const net=insurance?insurance.pensions+insurance.incomeSupport-insurance.contributions:0;
  const openingCash=receipts?cash[h]+spent-earned-receipts.benefits[h]-net:day?null:cash[h];
  previousBill={h,adults,openingCash,spent,packSales,mealSales,otherPortions,mealAid,order,net,insurance};
  return previousBill;
 }
 const settle=pocketBook();
 const grossOf=i=>state.flags[i]&workedFlag?postInfo(book,ranks[i]).pay*(state.events[i]&second?2:1):0;
 function shares(h,i){
  if(book.flags[i]&child)return {openingPocket:0,pocket:0};
  const b=bill(h),{openingCash,adults}=b;
  if(editionOf(state?.report?.policy)>=17){
   if(!b.detail){
    const rows=[];
    settle(book.flags,families[h],families[h+1],h,openingCash,cash[h],receipts,grossOf,false,rows);
    b.detail=rows;
   }
   const {openingPocket,pocket,...personal}=b.detail[i-families[h]];
   return {openingPocket,pocket,personal};
  }
  let index=0;
  for(let j=families[h];j<i;j++)if(!(book.flags[j]&child))index++;
  return {openingPocket:openingCash===null?null:adultShare(openingCash,adults,index),pocket:adultShare(cash[h],adults,index)};
 }
 function schedule(slot,sync=true){
  checkSlot(slot);
  const i=slot-origin,h=upper(families,i)-1,local=book.places.findIndex(p=>p.end>h),p=d.places[local];
  const flags=state?.flags[i]??book.flags[i],events=state?.events?.[i]??0;
  const rank=ranks[i],job=postInfo(book,rank),worked=!!(flags&workedFlag),isBuyer=!!(events&buyer);
  const temp=rank>=0&&careers?.relief?.[rank]===i+1;
  const dutySlot=temp?careers.holders[rank]-1:i;
  const start=480+60*(dutySlot%4),end=start+shiftMs/60000;
  const route=job?(old?{start,end,depart:start-30,arrive:end+30,walkMinutes:30}:routeFor(book,local,rank,dutySlot,events&second)):null;
  const transit=worked?passengerTrip(state.report.places[local],i):null;
  const base=book.commute.plan(local,6,0,0,local);
  const lunch=receipts?.plates?.[i]??0,dispatch=shifts.get(i)??0;
  const order=unpackOrder(receipts?.orders?.[h]);
  const dinnerTrip=order&&(order.adult===i-families[h]||order.kind===dineIn);
  const pickup=isBuyer||dinnerTrip&&order.kind!==takeout?foodCollection(base):null;
  if(job){
   Object.assign(job,{temporary:temp,start:route.start,end:route.end,depart:route.depart,arrive:route.arrive,
    destination:route.destination??p.id,walkMinutes:route.walkMinutes,industry:industries[job.sector].name,
    employer:employer(rank)});
   if(transit)Object.assign(job,{bus:transit.bus,depart:transit.depart,arrive:transit.arrive});
  }
  const pair=isBuyer&&sync?coPurchase(h):null;
  const partner=pair&&schedule(pair.partnerBuyer,false);
  if(partner)check(partner.local===local&&partner.isBuyer,'invalid-local-purchase');
  const mealEnd=dinnerTrip||order?.kind===takeout?order.end:0;
  if(mealEnd)check(!worked||job.arrive<=order.start,'dining-before-return');
  const buyAt=Math.max(1080,worked?job.arrive:0,partner?.buyAt??0,mealEnd);
  function at(minute){
   let activity='home',position=base.home,mode=null;
   if(dispatch&&minute>=1020&&minute<1140&&dispatch&(1<<Math.floor((minute-1020)/30))){
    check(worked&&job.destination===p.id&&minute>=job.start&&minute<job.end,'courier-off-shift');
    return courierAt(route,minute%30);
   }
   if(lunch&&minute>=690&&minute<710){
    if(lunch===1){
     check(worked&&minute>=job.start&&minute<job.end,'canteen-off-shift');
     return {activity:'workLunch',position:route.work,mode:'work'};
    }
    return {activity:'schoolLunch',position:null,mode:null};
   }
   if(dinnerTrip&&minute>=order.start&&minute<order.end){
    if(order.kind===takeout)return {activity:'takeout',position:base.home,mode:'home'};
    const point=pickup.at(minute-order.start);
    const name=order.kind===dineIn?(lunch&&flags&child?'accompanying':'eatingOut'):
     order.kind===produce?'market':'collectMeal';
    return {...point,activity:name};
   }
   if(isBuyer&&minute>=buyAt&&minute<buyAt+60){
    if(pickup)return pickup.at(minute-buyAt);
    return {activity:'shopping',position:null,mode:null};
   }
   if(job){
    if(worked){
     if(transit)return transit.at(minute);
     if(old){
      activity=minute<route.depart?'home':minute<start?'outbound':minute<end?'working':minute<route.arrive?'returning':'home';
      if(activity!=='home')position=null;
     }else ({activity,position}=book.commute.at(route,minute));
     if(activity==='outbound'||activity==='returning')mode='walk';
    }else if(day&&minute>=route.start&&minute<route.end)activity=events&rest?'rest':'cancelled';
   }else if(day&&minute>=480&&minute<960){
    activity=flags&child?'study':flags&senior?'retired':(events&7)===7?'inactive':
     (events&7)===5?'training':(events&7)===6?'study':'seeking';
    if(activity!=='retired'&&activity!=='inactive')position=null;
   }
   return {activity,position,mode};
  }
  return {i,h,local,p,flags,events,rank,job,worked,isBuyer,temp,buyAt,route,base,pickup,lunch,order,mealEnd,at};
 }
 const hasEvening=editionOf(state?.report?.policy)>=12;
 let evening;
 function dailySchedule(slot){
  const s=schedule(slot);
  if(!hasEvening)return s;
  const {h,i,local}=s,first=families[h];
  if(evening?.h!==h){
   const members=[];
   for(let j=first;j<families[h+1];j++){
    const a=j===i?s:schedule(origin+j);
    members.push({minor:!!(a.flags&child),lunch:a.lunch,total:a.flags>>4,buyer:a.isBuyer,
     returnAt:a.isBuyer?a.buyAt+60:a.mealEnd||(a.worked?a.job.arrive:0)});
   }
   const atTable=s.order?.kind===dineIn;
   const totals=atTable?tableServings(members,s.order.count):members.map(m=>m.total);
   for(const [k,m] of members.entries()){
    m.servings=totals[k]-Number(!!m.lunch)-Number(atTable&&!(m.lunch&&m.minor));
    check(m.servings>=0,'meal-count');
   }
   const sharedReady=receipts.shared[h]>0?lastCollection(state.report.places[local]):0;
   const plan=planEvening(day,first-book.places[local].first+1,members,sharedReady);
   check(plan,'evening-after-midnight');
   evening={h,totals,blocks:members.map((m,k)=>eveningBlocks(plan,k,m))};
  }
  s.flags=(s.flags&15)|(evening.totals[i-first]<<4);
  const blocks=evening.blocks[i-first];
  if(!blocks.length)return s;
  const {at}=s;
  s.at=minute=>{
   const point=at(minute);
   if(minute>=1080)for(const [from,to,activity] of blocks)if(minute>=from&&minute<to){
    check(point.activity==='home','evening-away-from-home');
    return {activity:activity==='preparing'&&s.order?.kind===produce?'cooking':activity,position:s.base.home,mode:'home'};
   }
   return point;
  };
  return s;
 }
 function dayTrace(slot){
  const {at}=dailySchedule(slot);
  const points=Array.from({length:1440},(_,minute)=>{
   const {activity,mode,position}=at(minute);
   return [activity,mode??null,position?.slice()??null];
  });
  return {formal:false,day,slot,points};
 }
 function person(slot,minute){
  checkMinute(minute);
  const {i,h,local,p,flags,events,rank,job,worked,isBuyer,temp,buyAt,route,base,pickup,lunch,at}=dailySchedule(slot);
  const {activity,mode,position}=at(minute);
  const area=flags&child?'minor':flags&senior?'retired':'workingAge';
  const applicant=day?events&7:entryStatus(i,origin,0);
  const labourStatus=area!=='workingAge'?area:temp?'temporary':job?'employed':applicant===6?'student':applicant===7?'inactive':'seeking';
  const paidShifts=worked?(events&second?2:1):0;
  const absence=events&rest?'rest':events&unfunded?'underfunded':events&noRoute?'unreachable':null;
  return {formal:false,day,slot,place:p.id,householdFirst:origin+families[h],
   dwelling:dwelling(p,h-book.places[local].home),members:families[h+1]-families[h],
   closingCash:cash[h],pantry:state?.pantry?.[h]??0,...shares(h,i),lunch:[null,'work','school'][lunch],
   ageGroup:area,labourStatus,career:area==='workingAge'?attributes(i,careers?.experience[i]??openingExperience(d,book,i,rank),origin):null,
   job,openingJob:postInfo(book,book.assignment[i]),event:!day?'opening':temp?'cover':job||(events&7)?careerEvent(events&7):null,
   activity,position:position?.slice()??null,absence,
   travelMode:mode??null,
   routes:{home:base.home.slice(),work:route?.work?.slice()??null,
    walk:worked&&!job.bus&&route?.path?structuredClone(route.path):null,
    shop:pickup?structuredClone(pickup.path):null,shopMinutes:pickup?.walk??null},
   shopAt:isBuyer?buyAt:null,worked,paidShifts,earned:paidShifts*(job?.pay??0),buyer:isBuyer,
   servings:flags>>4,daysWithoutFood:state?.pressure[i]??0};
 }
 function household(slot,minute){
  checkSlot(slot);
  checkMinute(minute);
  const h=upper(families,slot-origin)-1,first=origin+families[h],members=[];
  for(let i=first;i<origin+families[h+1];i++)members.push(person(i,minute));
  const {dwelling:home,place,pantry,closingCash}=members[0];
  const earned=members.reduce((a,p)=>a+p.earned,0),served=members.reduce((a,p)=>a+p.servings,0);
  const daily={formal:false,day,minute,district:d.district,city:d.city,place,home,householdFirst:first,
   members,closingCash,pantry,earned,served,receipt:null};
  if(receipts){
   const {openingCash,spent,packSales,mealSales,otherPortions,mealAid,order,net,insurance}=bill(h);
   const bought=receipts.packs[h],shared=receipts.shared[h],benefit=receipts.benefits[h];
   const buyers=members.filter(p=>p.buyer);
   const joint=coPurchase(h);
   const incoming=2*bought+(joint?(joint.lead?-1:1):0);
   const openingPantry=pantry+served-incoming-shared-otherPortions;
   check(openingCash+earned+benefit+net===closingCash+spent&&
    members.reduce((n,m)=>n+m.pocket,0)===closingCash&&members.reduce((n,m)=>n+m.openingPocket,0)===openingCash,'share-balance');
   const billed=bought-Number(!!joint?.lead),ordinaryCost=packSales-(joint?.paid??0);
   check(openingCash>=0&&openingPantry>=0&&buyers.length===Number(bought>0||!!joint)&&ordinaryCost>=billed*15&&ordinaryCost<=billed*24,
    'household-balance');
   if(hasEvening&&shared>0)daily.sharedReady=lastCollection(state.report.places[book.places.findIndex(p=>p.end>h)]);
   daily.receipt={...insurance,openingCash,openingPantry,joint,incoming,buyer:buyers[0]?.slot??null,benefit,bought,spent,
    ...(market?{packSales,mealSales,mealAid,otherPortions,order}:{}),donated:Math.max(0,-shared),received:Math.max(0,shared)};
  }
  return daily;
 }
 // Pick a member of a visible movement group. Positions come from the
 // same schedule used for playback. Never map a decorative icon to a home.
 function onStreet(slot,minute,group,after=0){
  checkSlot(slot);
  checkMinute(minute);
  check(Number.isSafeInteger(after)&&after>=0&&typeof group==='string','invalid-street-cursor');
  if(!state||old)return null;
  const h=upper(families,slot-origin)-1,local=book.places.findIndex(p=>p.end>h);
  const {first,end}=book.places[local],length=families[end]-first;
  const offset=after?after+1-origin-first:0;
  if(offset<0||offset>length)return null;
  const p=state.report.places[local];
  if(group.startsWith('ride:')){
   const riders=(p.rides??[]).flatMap(t=>t.slots).sort((a,b)=>a-b);
   for(const i of riders){
    if(i<first+offset)continue;
    const trip=passengerTrip(p,i),at=trip.at(minute);
    if(!at.position||!['outbound','returning'].includes(at.activity))continue;
    const leg=at.activity==='outbound'?trip.bus.outbound:trip.bus.inbound;
    if(minute*60000>=leg.arriveMs)continue;
    const edge=t=>Math.ceil(t/60000);
    const mode=at.mode==='walk'?(minute*60000<leg.boardMs?'enter':'exit'):at.mode;
    if(group===['ride',mode,edge(leg.boardMs),edge(leg.alightMs)].join(':'))return i+origin;
   }
   return null;
  }
  if(group.startsWith('meal:')){
   const [,name,time,extra]=group.split(':'),start=Number(time);
   if(extra!==undefined||time!==String(start))return null;
   if(name==='courier'){
    const wave=(start-1020)/30;
    if(!Number.isInteger(wave)||wave<0||wave>=4||minute<start||minute>=start+30)return null;
    const pairs=p.dispatch?.[wave]??p.courierSlots?.[wave]??[];
    let nearest=Infinity;
    for(let j=0;j<pairs.length;j+=p.dispatch?2:1){
     const i=pairs[j];
     if(i>=first+offset&&i<first+length&&i<nearest)nearest=i;
    }
    return Number.isFinite(nearest)?origin+nearest:null;
   }
   const kind=name==='market'?produce:name==='restaurant'?dineIn:name==='community'?community:0;
   if(!kind||!receipts?.orders||![1020,1080].includes(start)||minute<start||minute>=start+60||
    !p.mealVisits?.[(start-1020)/60]?.[kind===community?3:kind])return null;
   const sought=kind|(start===1080?8:0);
   for(let j=upper(families,first+offset)-1;j<end;j++){
    const code=receipts.orders[j];
    if((code&15)!==sought)continue;
    const i=kind===dineIn?Math.max(first+offset,families[j]):families[j]+(code>>8);
    if(i<first+offset)continue;
    const point=schedule(origin+i).at(minute);
    // All buyers here follow the same local walk. No pedestrian can
    // be selected during the seated or counter part of the visit.
    return point.mode==='walk'&&point.position?origin+i:null;
   }
   return null;
  }
  if(group.startsWith('shop:')){
   for(let i=first+offset;i<first+length;i++)if(state.events[i]&buyer){
    const s=schedule(origin+i);
    if(group!=='shop:'+s.buyAt)continue;
    const point=s.at(minute);
    if(point.mode==='walk'&&point.activity==='shopping'&&point.position)return origin+i;
   }
   return null;
  }
  const [kind,a,b,w,destination]=group.split(':');
  const start=+a,endAt=+b,walk=+w;
  if(kind!=='walk'||!(minute>=start-walk&&minute<start||minute>=endAt&&minute<endAt+walk))return null;
  const riders=new Set((p.rides??[]).flatMap(t=>t.slots));
  for(let i=first+offset;i<first+length;i++){
   if(!(state.flags[i]&workedFlag)||riders.has(i))continue;
   const r=ranks[i],dutySlot=careers.holders[r]-1;
   if(480+dutySlot%4*60!==start||d.places[book.sites[r]].id!==destination)continue;
   const route=routeFor(book,local,r,dutySlot,state.events[i]&second);
   if(route.reachable&&route.walkMinutes===walk&&route.end===endAt)return origin+i;
  }
  return null;
 }
 return {person,household,dayTrace,onStreet};
}
