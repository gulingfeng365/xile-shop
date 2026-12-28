// A settlement-local model number never identifies a registered person.
// Both sides of the private service boundary use the same allowlist. Only
// catalogue jobs, daily amounts and time ranges are published. Never CIDs,
// addresses, walking coordinates, other households, or employer accounts.
import {planEvening,eveningBlocks,eveningActivities} from './offline-district-cycle/national-evening.mjs';
import {marketQuotes,mealKinds,servicePrice} from './offline-district-cycle/national-dining.mjs';
import {adultShare} from './offline-district-cycle/national-wallets.mjs';
import {markets,establishment} from '../../site/city2d-employment.js';
import {industries,jobAt} from '../../site/city2d-jobs.js';
export const lifeFamilyMode='owner-approved-model-households-v1';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const amount=(r,keys)=>keys.every(k=>nat(r[k]));
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const homeTypes=['house','low-rise','high-rise'];
const events=[null,'continuing','hire','promotion','transfer','separation','training','studying','inactive','cover'];
const atHome=[...eveningActivities,'cooking'];
const mealTrips=['market','eatingOut','accompanying','takeout','collectMeal'];
const cities=new Map(markets.map(m=>[m.id,m.city]));
const activities=[...atHome,...mealTrips,'delivering','workLunch','schoolLunch','home','outbound','working','returning','shopping','study','training','seeking','inactive','retired','rest','cancelled'];
const modes=[null,'home','work','walk','waiting','bus','collect','cycle'];
const catalogue=new Map(markets.map(row=>[row.id+'/'+row.sector,row.key]));
export const validModelPlace=s=>typeof s==='string'&&/^[A-Z0-9-]{3,40}\/(?:main|satellite|town|village|hamlet|dispersed)\/[0-9]{4,7}$/.test(s);

// Sector and unit are local model ordinals. Reconstruct all display
// strings and pay from the game catalogue on both sides of the RPC.
function position(job,district,title,opening=false){
 if(!job||!amount(job,['sector','role','unitIndex']))return null;
 const {sector,role,unitIndex}=job;
 const firm=establishment(catalogue.get(district+'/'+sector),unitIndex);
 const descriptor=firm&&jobAt(firm,role);
 if(!descriptor||descriptor.title!==title||(!opening&&!validModelPlace(job.destination)))return null;
 return {sector,role,unitIndex,name:firm.name,industry:industries[sector].name,duty:descriptor.duty,
  pay:descriptor.pay,...(opening?{}:{destination:job.destination})};
}

function readMember(m,expected,district,hasMenu){
 if(!m||m.local!==expected||!['minor','workingAge','retired'].includes(m.ageGroup)||
  !(m.ageGroup==='workingAge'?['employed','temporary','inactive','student','seeking'].includes(m.labourStatus):m.ageGroup===m.labourStatus)||
  !events.includes(m.event)||
  (m.ageGroup!=='workingAge'&&(m.openingOccupation!==null||m.occupation!==null||m.event!==null))||
  Boolean(m.occupation)!==['employed','temporary'].includes(m.labourStatus)||
  !amount(m,['earned','paidShifts','servings','daysWithoutFood'])||m.daysWithoutFood>255||
  m.servings>(m.ageGroup==='minor'?1:2)||Boolean(m.servings)===Boolean(m.daysWithoutFood)||
  m.paidShifts>2||m.earned<12*m.paidShifts||m.earned>20*m.paidShifts||m.paidShifts&&!m.occupation||
  typeof m.buyer!=='boolean'||m.buyer&&m.ageGroup==='minor'||
  !Array.isArray(m.timeline)||!m.timeline.length||m.timeline.length>32)return null;
 const work=position(m.work,district,m.occupation),openingWork=position(m.openingWork,district,m.openingOccupation,true);
 if((m.occupation===null?m.work!=null:!work)||(m.openingOccupation===null?m.openingWork!=null:!openingWork)||
  m.earned!==(work?.pay??0)*m.paidShifts)return null;
 if(hasMenu&&(!amount(m,['openingPocket','pocket'])||![null,'work','school'].includes(m.lunch)||
  m.lunch==='work'&&!m.paidShifts||m.lunch==='school'&&!['minor','student'].includes(m.labourStatus)||
  m.lunch&&!m.servings))return null;
 let minute=0,active=0,shop=0,lunches=0;
 const timeline=[];
 for(const block of m.timeline){
  if(!Array.isArray(block)||block.length!==4)return null;
  const [a,b,what,mode]=block;
  if(a!==minute||!positive(b)||a>=b||b>1440||!activities.includes(what)||!modes.includes(mode))return null;
  if(what==='working'||what==='workLunch'||what==='delivering')active+=b-a;
  if(what==='delivering'){
   if(!hasMenu||mode!=='cycle'||a<1020||b>1140||a%30||b%30||m.paidShifts!==2||
    work?.sector!==8||work.role!==2||m.occupation!=='快递员')return null;
  }else if(mode==='cycle')return null;
  if(what==='workLunch'||what==='schoolLunch'){
   if(!hasMenu||what!==m.lunch+'Lunch'||a!==690||b!==710||mode!==(m.lunch==='work'?'work':null))return null;
   lunches++;
  }
  if(what==='shopping')shop+=b-a;
  timeline.push([a,b,what,mode]);
  minute=b;
 }
 if(lunches!==Number(hasMenu&&!!m.lunch)||minute!==1440||active!==m.paidShifts*240||shop!==Number(m.buyer)*60)return null;
 const {local,ageGroup,labourStatus,occupation,openingOccupation,event,earned,paidShifts,servings,buyer,daysWithoutFood}=m;
 let personal;
 if(Object.hasOwn(m,'personal')){
  const p=m.personal;
  if(!hasMenu||ageGroup==='minor'||!p||!amount(p,['gross','deduction','net','pension','support','benefit','spent'])||
   p.gross!==earned||p.net+p.deduction!==earned||ageGroup!=='retired'&&p.pension||
   !nat(m.openingPocket+p.net+p.pension+p.support+p.benefit)||
   m.openingPocket+p.net+p.pension+p.support+p.benefit!==m.pocket+p.spent)return null;
  const {gross,deduction,net,pension,support,benefit,spent}=p;
  personal={gross,deduction,net,pension,support,benefit,spent};
 }
 return {local,ageGroup,labourStatus,occupation,openingOccupation,work,openingWork,
  event,earned,paidShifts,servings,buyer,daysWithoutFood,timeline,...(personal?{personal}:{}),
  ...(hasMenu?{openingPocket:m.openingPocket,pocket:m.pocket,lunch:m.lunch}:{})};
}

// Rebuild the at-home plan from the approved travel windows, portions
// and final local pickup. Never show a meal to a resident with no food.
function matchesEvening(day,first,members,sharedReady,order){
 const entries=members.map(m=>{
  let returnAt=0;
  for(const [,end,what] of m.timeline){
   if(what!=='home'&&!atHome.includes(what))returnAt=end;
  }
  const minor=m.ageGroup==='minor',atTable=order?.kind==='restaurant'&&!(minor&&m.lunch);
  return {minor,buyer:m.buyer,servings:m.servings-Number(!!m.lunch)-Number(atTable),returnAt};
 });
 if(entries.some(e=>e.servings<0))return false;
 const plan=planEvening(day,first,entries,sharedReady);
 if(!plan)return false;
 return members.every((m,i)=>{
  const expected=eveningBlocks(plan,i,entries[i]);
  if(order?.kind==='cooking'&&expected[0]?.[2]==='preparing')expected[0][2]='cooking';
  const actual=m.timeline.filter(b=>atHome.includes(b[2]));
  return expected.length===actual.length&&expected.every((b,j)=>b.every((value,k)=>value===actual[j][k]));
 });
}

function menuFor({receipt:b,day,district,closingCash},members){
 const {order:o,packSales,mealSales,mealAid,otherPortions}=b;
 const adults=members.filter(m=>m.ageGroup!=='minor');
 let charge=0,servings=0,adult=0,party=members.length;
 if(adults.some(m=>m.personal)){
  if(!adults.every(m=>m.personal)||sum(adults,'openingPocket')!==b.openingCash||sum(adults,'pocket')!==closingCash)return null;
  const lines=adults.map(m=>m.personal);
  if(sum(lines,'pension')!==b.pensions||sum(lines,'benefit')!==b.benefit||sum(lines,'spent')!==b.spent||
   sum(lines,'support')!==b.incomeSupport||sum(lines,'deduction')!==b.contributions)return null;
  if(day===1&&adults.some((m,i)=>m.openingPocket!==adultShare(b.openingCash,adults.length,i)))return null;
  const retired=adults.filter(m=>m.ageGroup==='retired').length;
  const funds=adults.map(m=>m.openingPocket+m.personal.net+m.personal.pension+m.personal.support+m.personal.benefit);
  const protect=closingCash>=funds.filter(n=>n>0).length?1:0;
  const weights=funds.map(n=>Math.max(0,n-protect)),pool=weights.reduce((a,b)=>a+b,0);
  let old=0,gross=0,collected=0,through=0,paid=0;
  const wages=sum(adults,'earned');
  for(const [i,m] of adults.entries()){
   gross+=m.earned;through+=weights[i];
   const due=wages?Math.round(b.contributions*gross/wages):0,cost=pool?Math.round(b.spent*through/pool):0;
   if(m.personal.deduction!==due-collected||m.personal.spent!==cost-paid||
    m.personal.pension!==(m.ageGroup==='retired'?adultShare(b.pensions,retired,old++):0)||
    m.personal.benefit!==adultShare(b.benefit,adults.length,i)||
    m.personal.support!==adultShare(b.incomeSupport,adults.length,i))return null;
   paid=cost;collected=due;
  }
 }
 if(!amount(b,['packSales','mealSales','mealAid','otherPortions'])||!nat(packSales+mealSales)||
  b.spent!==packSales+mealSales-mealAid||mealAid>64||mealAid&&(b.donated||b.joint||closingCash))return null;
 let order=null;
 if(o!==null){
  const kind=mealKinds.indexOf(o?.kind),city=cities.get(district);
  if(kind<=0||city===undefined||!positive(o.count)||o.count>8||!adults.some(a=>a.local===o.adult)||
   ![1020,1080].includes(o.start)||o.end!==o.start+60)return null;
  const q=marketQuotes(city,day)[(o.start-1020)/60];
  const {count,start,end,paid}=o;
  if(kind===1&&count%2||paid!==servicePrice(kind,count,q.price))return null;
  order={kind:o.kind,count,start,end,adult:o.adult,paid,item:kind===1?q.item:null};
  charge=paid;servings=count;
 }
 for(const m of members){
  if(m.ageGroup==='minor'){
   if(m.pocket||m.openingPocket)return null;
   if(m.lunch)party--;
  }else{
   if(!m.personal&&(m.openingPocket!==adultShare(b.openingCash,adults.length,adult)||m.pocket!==adultShare(closingCash,adults.length,adult)))return null;
   adult++;
  }
  if(m.lunch){servings++;charge+=m.lunch==='work'?6:4}
  const trip=m.timeline.filter(s=>mealTrips.includes(s[2]));
  const expected=order?.kind==='restaurant'?(m.ageGroup==='minor'&&m.lunch?'accompanying':'eatingOut'):
   order?.adult===m.local?{cooking:'market',delivery:'takeout',community:'collectMeal'}[order.kind]:null;
  if(!expected){if(trip.length)return null;continue}
  let minute=order.start;
  for(const [a,b,what,mode] of trip){
   if(a!==minute||what!==expected||!(what==='takeout'?mode==='home':['walk','collect'].includes(mode)))return null;
   minute=b;
  }
  if(minute!==order.end)return null;
 }
 if(order?.kind==='cooking'&&order.count>2*members.length||order?.kind==='community'&&order.count>party||
  (order?.kind==='restaurant'||order?.kind==='delivery')&&order.count!==party||
  charge!==mealSales||servings!==otherPortions)return null;
 return {order,packSales,mealSales,mealAid,otherPortions};
}

export function publicModelHousehold(family,{day,district,place,local,population,lastPickup}){
 if(!positive(day)||!positive(local)||!positive(population)||!validModelPlace(place)||
  family?.modelOnly!==true||family.day!==day||family.district!==district||family.place!==place||family.local!==local||
  !positive(family.first)||!homeTypes.includes(family.homeType)||!Array.isArray(family.members)||
  !family.members.length||family.members.length>4||family.first+family.members.length-1>population||
  local<family.first||local>=family.first+family.members.length||!family.receipt||
  !amount(family,['closingCash','pantry','earned','served']))return null;
 const {first,homeType,closingCash,pantry,earned,served}=family;
 const hasMenu=family.receipt.packSales!==undefined;
 const members=family.members.map((m,i)=>readMember(m,first+i,district,hasMenu));
 if(members.includes(null)||members.every(m=>m.ageGroup==='minor')||sum(members,'earned')!==earned||
  sum(members,'servings')!==served||!amount(family.receipt,['openingCash','openingPantry','spent','bought',
   'benefit','donated','received','incoming']))return null;
 const {openingCash,openingPantry,spent,bought,benefit,donated,received,incoming,joint}=family.receipt;
 if(joint!==null&&(!joint||![15,18,24].includes(joint.price)||typeof joint.lead!=='boolean'||
  joint.paid!==(joint.lead?Math.ceil(joint.price/2):Math.floor(joint.price/2))))return null;
 const keys=['incomeDays','periodIncome','pensions','incomeSupport','contributions'];
 let insurance=null,net=0;
 if(keys.some(key=>Object.hasOwn(family.receipt,key))){
  if(!hasMenu||!amount(family.receipt,keys))return null;
  const {incomeDays,periodIncome,pensions,incomeSupport,contributions}=family.receipt;
  net=pensions+incomeSupport-contributions;
  const today=earned+benefit+net;
  if(!incomeDays||incomeDays>(day-1)%30+1||contributions>Math.min(20,earned)||
   incomeSupport>20||pensions>members.filter(p=>p.ageGroup==='retired').length*6||
   periodIncome<today||periodIncome>405*incomeDays||incomeDays===1&&periodIncome!==today)return null;
  insurance={incomeDays,periodIncome,pensions,incomeSupport,contributions};
 }
 for(const m of members)if(m.timeline.some(b=>b[2]==='delivering')&&m.work?.destination!==place)return null;
 const menu=hasMenu?menuFor(family,members):null;
 if(hasMenu&&!menu||!hasMenu&&members.some(m=>m.timeline.some(b=>mealTrips.includes(b[2]))))return null;
 const retail=menu?.packSales??spent,other=menu?.otherPortions??0;
 const ordinary=bought-Number(!!joint?.lead),cost=retail-(joint?.paid??0);
 if(received&&!nat(lastPickup)||!matchesEvening(day,first,members,received?lastPickup:0,menu?.order)||
  ordinary<0||cost<15*ordinary||cost>24*ordinary||incoming!==ordinary*2+Number(!!joint)||
  members.filter(m=>m.buyer).length!==Number(retail>0)||received&&donated||
  !nat(openingCash+benefit+earned+net)||openingCash+benefit+earned+net!==closingCash+spent||
  !nat(openingPantry+incoming+received+other)||openingPantry+incoming+received+other!==pantry+served+donated)return null;
 const receipt={...menu,...insurance,openingCash,openingPantry,spent,bought,benefit,donated,received,incoming,
  joint:joint&&{lead:joint.lead,paid:joint.paid,price:joint.price}};
 return {modelOnly:true,day,district,place,local,first,homeType,closingCash,pantry,earned,served,receipt,members};
}

// Collapse consecutive equal minutes from the same schedule as the street
// playback. Do not infer a route or shift by looking at a person's title.
export function householdProjection(reader,firstSlot,request){
 const {day,district,place,local}=request;
 const data=reader.household(firstSlot+local-1,0);
 if(!data.receipt||data.day!==day||data.district!==district||data.place!==place)return null;
 const {closingCash,pantry,earned,served}=data,receipt={...data.receipt};
 if(receipt.order)receipt.order={...receipt.order,adult:receipt.order.adult-firstSlot+1};
 const members=data.members.map(m=>{
  const {ageGroup,labourStatus,event,paidShifts,earned,servings,buyer,daysWithoutFood}=m,timeline=[];
  for(const [activity,mode] of reader.dayTrace(m.slot).points){
   const last=timeline.at(-1),at=last?.[1]??0;
   if(last&&last[2]===activity&&last[3]===mode)last[1]++;
   else timeline.push([at,at+1,activity,mode]);
  }
  return {local:m.slot-firstSlot+1,...(m.personal?{personal:m.personal}:{}),openingPocket:m.openingPocket,pocket:m.pocket,lunch:m.lunch,ageGroup,labourStatus,occupation:m.job?.title??null,
   openingOccupation:m.openingJob?.title??null,work:m.job,openingWork:m.openingJob,event,earned,paidShifts,servings,buyer,daysWithoutFood,timeline};
 });
 return publicModelHousehold({modelOnly:true,day,district,place,local,first:data.householdFirst-firstSlot+1,
  homeType:data.home.type,closingCash,pantry,earned,served,receipt,members},{...request,lastPickup:data.sharedReady});
}
