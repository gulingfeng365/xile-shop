// A settlement-local model number never identifies a registered person.
// Both sides of the private service boundary use the same allowlist. Only
// catalogue jobs, daily amounts and time ranges are published. Never CIDs,
// addresses, walking coordinates, other households, or employer accounts.
import {planEvening,eveningBlocks,eveningActivities} from './offline-district-cycle/national-evening.mjs';
import {markets,establishment} from '../../site/city2d-employment.js';
import {industries,jobAt} from '../../site/city2d-jobs.js';
export const lifeFamilyMode='owner-approved-model-households-v1';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const amount=(r,keys)=>keys.every(k=>nat(r[k]));
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0);
const homeTypes=['house','low-rise','high-rise'];
const events=[null,'continuing','hire','promotion','transfer','separation','training','studying','inactive','cover'];
const activities=[...eveningActivities,'home','outbound','working','returning','shopping','study','training','seeking','inactive','retired','rest','cancelled'];
const modes=[null,'home','work','walk','waiting','bus','collect'];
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

function readMember(m,expected,district){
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
 let minute=0,active=0,shop=0;
 const timeline=[];
 for(const block of m.timeline){
  if(!Array.isArray(block)||block.length!==4)return null;
  const [a,b,what,mode]=block;
  if(a!==minute||!positive(b)||a>=b||b>1440||!activities.includes(what)||!modes.includes(mode))return null;
  if(what==='working')active+=b-a;
  if(what==='shopping')shop+=b-a;
  timeline.push([a,b,what,mode]);
  minute=b;
 }
 if(minute!==1440||active!==m.paidShifts*240||shop!==Number(m.buyer)*60)return null;
 const {local,ageGroup,labourStatus,occupation,openingOccupation,event,earned,paidShifts,servings,buyer,daysWithoutFood}=m;
 return {local,ageGroup,labourStatus,occupation,openingOccupation,work,openingWork,
  event,earned,paidShifts,servings,buyer,daysWithoutFood,timeline};
}

// Rebuild the at-home plan from the approved travel windows, portions
// and final local pickup. Never show a meal to a resident with no food.
function matchesEvening(day,first,members,sharedReady){
 const entries=members.map(m=>{
  let returnAt=0;
  for(const [,end,what] of m.timeline){
   if(what!=='home'&&!eveningActivities.includes(what))returnAt=end;
  }
  return {minor:m.ageGroup==='minor',buyer:m.buyer,servings:m.servings,returnAt};
 });
 const plan=planEvening(day,first,entries,sharedReady);
 if(!plan)return false;
 return members.every((m,i)=>{
  const expected=eveningBlocks(plan,i,entries[i]);
  const actual=m.timeline.filter(b=>eveningActivities.includes(b[2]));
  return expected.length===actual.length&&expected.every((b,j)=>b.every((value,k)=>value===actual[j][k]));
 });
}

export function publicModelHousehold(family,{day,district,place,local,population,lastPickup}){
 if(!positive(day)||!positive(local)||!positive(population)||!validModelPlace(place)||
  family?.modelOnly!==true||family.day!==day||family.district!==district||family.place!==place||family.local!==local||
  !positive(family.first)||!homeTypes.includes(family.homeType)||!Array.isArray(family.members)||
  !family.members.length||family.members.length>4||family.first+family.members.length-1>population||
  local<family.first||local>=family.first+family.members.length||!family.receipt||
  !amount(family,['closingCash','pantry','earned','served']))return null;
 const {first,homeType,closingCash,pantry,earned,served}=family;
 const members=family.members.map((m,i)=>readMember(m,first+i,district));
 if(members.includes(null)||members.every(m=>m.ageGroup==='minor')||sum(members,'earned')!==earned||
  sum(members,'servings')!==served||!amount(family.receipt,['openingCash','openingPantry','spent','bought',
   'benefit','donated','received','incoming']))return null;
 const {openingCash,openingPantry,spent,bought,benefit,donated,received,incoming,joint}=family.receipt;
 if(joint!==null&&(!joint||![15,18,24].includes(joint.price)||typeof joint.lead!=='boolean'||
  joint.paid!==(joint.lead?Math.ceil(joint.price/2):Math.floor(joint.price/2))))return null;
 const ordinary=bought-Number(!!joint?.lead),cost=spent-(joint?.paid??0);
 if(received&&!nat(lastPickup)||!matchesEvening(day,first,members,received?lastPickup:0)||
  ordinary<0||cost<15*ordinary||cost>24*ordinary||incoming!==ordinary*2+Number(!!joint)||
  members.filter(m=>m.buyer).length!==Number(spent>0)||received&&donated||
  !nat(openingCash+benefit+earned)||openingCash+benefit+earned!==closingCash+spent||
  !nat(openingPantry+incoming+received)||openingPantry+incoming+received!==pantry+served+donated)return null;
 const receipt={openingCash,openingPantry,spent,bought,benefit,donated,received,incoming,
  joint:joint&&{lead:joint.lead,paid:joint.paid,price:joint.price}};
 return {modelOnly:true,day,district,place,local,first,homeType,closingCash,pantry,earned,served,receipt,members};
}

// Collapse consecutive equal minutes from the same schedule as the street
// playback. Do not infer a route or shift by looking at a person's title.
export function householdProjection(reader,firstSlot,request){
 const {day,district,place,local}=request;
 const data=reader.household(firstSlot+local-1,0);
 if(!data.receipt||data.day!==day||data.district!==district||data.place!==place)return null;
 const {closingCash,pantry,earned,served,receipt}=data;
 const members=data.members.map(m=>{
  const {ageGroup,labourStatus,event,paidShifts,earned,servings,buyer,daysWithoutFood}=m,timeline=[];
  for(const [activity,mode] of reader.dayTrace(m.slot).points){
   const last=timeline.at(-1),at=last?.[1]??0;
   if(last&&last[2]===activity&&last[3]===mode)last[1]++;
   else timeline.push([at,at+1,activity,mode]);
  }
  return {local:m.slot-firstSlot+1,ageGroup,labourStatus,occupation:m.job?.title??null,
   openingOccupation:m.openingJob?.title??null,work:m.job,openingWork:m.openingJob,event,earned,paidShifts,servings,buyer,daysWithoutFood,timeline};
 });
 return publicModelHousehold({modelOnly:true,day,district,place,local,first:data.householdFirst-firstSlot+1,
  homeType:data.home.type,closingCash,pantry,earned,served,receipt,members},{...request,lastPickup:data.sharedReady});
}
