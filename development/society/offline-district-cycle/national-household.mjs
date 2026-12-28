// Read one model family from an internally verified district checkpoint.
// Slot numbers, dwelling doors and work units belong only to this model.
import {upper,postInfo,dwelling,restoreV3Ranks,child,senior,workedFlag,employedFlag,check} from './national-roster.mjs';
import {initialSavings} from './national-savings.mjs';
import {attributes,openingExperience,entryStatus,careerEvent} from './national-careers.mjs';
import {commuteOf} from './national-day-travel.mjs';
import {routeFor} from './national-worksites.mjs';
import {industries,shiftMs} from '../../../site/city2d-jobs.js';

const buyer=8,second=16,rest=32,unfunded=64,noRoute=128;

// Invert one district once, not a nationwide linear search per lookup.
export function districtReader(d,book,origin,state,income){
 const {families}=book,day=state?.day??0,old=!!state&&!state.careers;
 const {careers,receipts}=state??{};
 const cash=state?.cash??initialSavings(d,book,income);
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
 function person(slot,minute){
  const i=slot-origin,h=upper(families,i)-1,local=book.places.findIndex(p=>p.end>h),p=d.places[local];
  const flags=state?.flags[i]??book.flags[i],events=state?.events?.[i]??0;
  const rank=ranks[i],job=postInfo(book,rank),worked=!!(flags&workedFlag),isBuyer=!!(events&buyer);
  const temp=rank>=0&&careers?.relief?.[rank]===i+1;
  const dutySlot=temp?careers.holders[rank]-1:i;
  const start=480+60*(dutySlot%4),end=start+shiftMs/60000;
  const route=job?(old?{start,end,depart:start-30,arrive:end+30,walkMinutes:30}:routeFor(book,local,rank,dutySlot,events&second)):null;
  const transit=worked?commuteOf(state.report.places[local],i,minute):null;
  let activity='home',position=null;
  if(job){
   Object.assign(job,{temporary:temp,start:route.start,end:route.end,depart:route.depart,arrive:route.arrive,
    destination:route.destination??p.id,walkMinutes:route.walkMinutes,industry:industries[job.sector].name,
    employer:employer(rank)});
   if(worked){
    if(transit){
     job.bus=transit.bus;
     job.depart=transit.depart;
     job.arrive=transit.arrive;
     ({activity,position}=transit);
    }else if(old)activity=minute<route.depart?'home':minute<start?'outbound':minute<end?'working':minute<route.arrive?'returning':'home';
    else ({activity,position}=book.commute.at(route,minute));
   }else if(day&&minute>=route.start&&minute<route.end)activity=events&rest?'rest':'cancelled';
  }else if(day&&minute>=480&&minute<960){
   activity=flags&child?'study':flags&senior?'retired':(events&7)===7?'inactive':
    (events&7)===5?'training':(events&7)===6?'study':'seeking';
  }
  const buyAt=Math.max(1080,worked?job.arrive:0);
  if(isBuyer&&minute>=buyAt&&minute<buyAt+60){activity='shopping';position=null}
  const area=flags&child?'minor':flags&senior?'retired':'workingAge';
  const applicant=day?events&7:entryStatus(i,origin,0);
  const labourStatus=area!=='workingAge'?area:temp?'temporary':job?'employed':applicant===6?'student':applicant===7?'inactive':'seeking';
  const paidShifts=worked?(events&second?2:1):0;
  const absence=events&rest?'rest':events&unfunded?'underfunded':events&noRoute?'unreachable':null;
  return {formal:false,day,slot,place:p.id,householdFirst:origin+families[h],
   dwelling:dwelling(p,h-book.places[local].home),members:families[h+1]-families[h],
   closingCash:cash[h],pantry:state?.pantry?.[h]??0,
   ageGroup:area,labourStatus,career:area==='workingAge'?attributes(i,careers?.experience[i]??openingExperience(d,book,i,rank),origin):null,
   job,openingJob:postInfo(book,book.assignment[i]),event:!day?'opening':temp?'cover':job||(events&7)?careerEvent(events&7):null,
   activity,position:position?.slice()??null,absence,
   travelMode:activity==='shopping'?'walk':transit?.mode??(['outbound','returning'].includes(activity)?'walk':null),
   shopAt:isBuyer?buyAt:null,worked,paidShifts,earned:paidShifts*(job?.pay??0),buyer:isBuyer,
   servings:flags>>4,daysWithoutFood:state?.pressure[i]??0};
 }
 function household(slot,minute){
  const h=upper(families,slot-origin)-1,first=origin+families[h],members=[];
  for(let i=first;i<origin+families[h+1];i++)members.push(person(i,minute));
  const {dwelling:home,place,pantry,closingCash}=members[0];
  const earned=members.reduce((a,p)=>a+p.earned,0),served=members.reduce((a,p)=>a+p.servings,0);
  const daily={formal:false,day,minute,district:d.district,city:d.city,place,home,householdFirst:first,
   members,closingCash,pantry,earned,served,receipt:null};
  if(receipts){
   const bought=receipts.packs[h],spent=receipts.spent[h],shared=receipts.shared[h],benefit=receipts.benefits[h];
   const buyers=members.filter(p=>p.buyer);
   const openingCash=closingCash+spent-earned-benefit,openingPantry=pantry+served-2*bought-shared;
   check(openingCash>=0&&openingPantry>=0&&buyers.length===Number(bought>0)&&spent>=bought*15&&spent<=bought*24,
    'household-balance');
   daily.receipt={openingCash,openingPantry,buyer:buyers[0]?.slot??null,benefit,bought,spent,
    donated:Math.max(0,-shared),received:Math.max(0,shared)};
  }
  return daily;
 }
 return {person,household};
}
