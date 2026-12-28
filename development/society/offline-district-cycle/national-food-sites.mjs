// Capacity only, for one simulated district day. Never creates stock, assigns
// a customer, reserves freight, moves money or issues another paid shift.
// All rates are modelling assumptions, not surveyed seats or real services.
// The kernel allows 12 two-serving packs per four-hour retail shift. At that
// handling rate a restaurant can plate six individual servings per hour.
// One local courier may complete two half-hour orders. Dispatch must also
// reserve every meal from the SAME restaurant pool as walk-in customers.
import {establishment} from '../../../site/city2d-employment.js';
import {jobAt,shiftMs} from '../../../site/city2d-jobs.js';
import {child,senior,workedFlag,employedFlag} from './national-roster.mjs';

const shift=shiftMs/60000,second=16,rest=32,missed=rest|64|128;
const hourly=12*2*60/shift;
const emptyWindow=()=>({restaurant:0,delivery:0,fresh:0,community:0});
// Model group service handles one reserved tray of six in ten minutes.
// Fresh counters prepare one five-item box in twenty minutes and can
// verify a pre-booked box in two minutes. These are independent ceilings:
// no stock or guaranteed sale is inferred from an open counter.
const tray=6,boxSize=5,boxesPerHour=30;
function empty(){
 return {...emptyWindow(),school:0,work:0,windows:[emptyWindow(),emptyWindow()],
  staff:{present:0,shifts:0,relief:0,teachers:0,students:0,kitchen:0,lunchLimit:0,
   restaurant:0,delivery:0,fresh:0,community:0,pickup:0,boxes:0,packedMeals:0,
   pickupSlots:[0,0],communitySlots:[0,0]}};
}
const nat=x=>Number.isSafeInteger(x)&&x>=0;
function check(ok){if(!ok)throw new RangeError('invalid food-site attendance')}

// An establishment can host posts at several sites. Cache only job labels,
// never the duty location or its occupants. Managers, buyers and cashiers
// don't turn into cooks. Teaching staff limit school seats, not supply.
function service(firm,role){
 const {title}=jobAt(firm,role);
 switch(firm.form){
  case '学校':case '职业学院':
   if(['班主任','任课教师','实训教师','专业教师'].includes(title))return 'teacher';
   break;
  case '餐馆':
   if(title==='店员'||title==='厨师长')return 'restaurant';
   break;
  case '面包房':
   // The bakery counter offers simple prepared meals to the neighbourhood.
   if(title==='店员')return 'community';
   break;
  case '配送点':
   // national-supply reserves tasks[8][1] as potential freight drivers.
   // Even at a delivery point that slot cannot also run local orders.
   if(role===2&&title==='快递员')return 'delivery';
   if(title==='分拣员')return 'pickup';
   break;
  case '生鲜行':case '超市':
   if(title==='店员')return 'fresh';
   if(title==='收银员')return 'pickup';
 }
 return null;
}

export function foodSites(book,careers,flags,events,{dispatch=false}={}){
 const {places,unit,role,sector,sites,rows,firstUnit,units,unitSector}=book;
 const {holders,relief}=careers;
 check(flags instanceof Uint8Array&&events instanceof Uint8Array&&events.length===flags.length&&
  holders instanceof Uint32Array&&(!relief||relief instanceof Uint32Array&&relief.length===holders.length)&&
  [sites,unit,sector,role].every(a=>a.length===holders.length)&&nat(units)&&units===unitSector.length);
 const out=places.map(empty),seen=new Uint8Array(flags.length),kinds=new Array(units),forms=new Map();
 for(let rank=0;rank<holders.length;rank++){
  const holder=holders[rank]-1,sub=(relief?.[rank]??0)-1;
  if(holder<0){check(sub<0);continue}
  check(holder<flags.length&&!seen[holder]&&(flags[holder]&employedFlag)&&!(flags[holder]&(child|senior)));
  seen[holder]=1;
  if(sub>=0){
   check(events[holder]&rest&&!(events[holder]&second)&&!(flags[holder]&workedFlag)&&
    sub<flags.length&&!seen[sub]&&!(flags[sub]&(child|senior|employedFlag))&&flags[sub]&workedFlag);
   seen[sub]=1;
  }
  const i=sub>=0?sub:holder;
  if(!(flags[i]&workedFlag)){check(!(events[i]&second));continue}
  const k=sites[rank],u=unit[rank],s=sector[rank],j=role[rank];
  check(!(events[i]&missed)&&nat(k)&&k<places.length&&nat(u)&&u<units&&unitSector[u]===s&&nat(j)&&j<5);
  // A relief worker inherits the post holder's clock, not their own slot.
  // All four starts (08–11) cover the 11:30–11:50 lunch break.
  const start=480+60*(holder%4),shifts=events[i]&second?2:1,end=start+shifts*shift;
  const site=out[k],a=site.staff;
  a.present++;a.shifts+=shifts;
  if(sub>=0)a.relief++;
  if(s!==5&&s!==6&&s!==8)continue;
  let jobs=kinds[u];
  if(!jobs){
   const firm=establishment(rows[s].key,u-firstUnit[s]);
   check(firm?.sector===s);
   jobs=forms.get(firm.form);
   if(!jobs){jobs=[0,1,2,3,4].map(r=>service(firm,r));forms.set(firm.form,jobs)}
   kinds[u]=jobs;
  }
  const type=jobs[j];
  if(!type)continue;
  if(type==='teacher'){a.teachers++;continue}
  a[type]++;
  if(type==='community'||type==='restaurant'){
   // Non-overlapping tasks. Before 11:30, prepare reserved group trays;
   // [11:30,11:50) is lunch. After the break prepare community pickups
   // until 17:00 or shift end, whichever comes first.
   a.kitchen++;
   a.lunchLimit+=Math.floor((690-start)/10)*tray;
   a.packedMeals+=Math.floor((Math.min(1020,end)-710)/10)*tray;
  }
  // Don't pack during the same 20-minute break as the other workers.
  // A partially filled box can be resumed, never counted twice.
  if(type==='fresh')a.boxes+=Math.floor((Math.min(end,1020)-start-20)/20);
  // Only full windows [17,18) and [18,19). No assumed evening opening
  // once the last paid worker has left. No pooling across settlements.
  for(let w=0;w<2&&end>=1080+60*w;w++){
   const window=site.windows[w];
   if(type==='pickup')a.pickupSlots[w]+=boxesPerHour;
   if(type==='community')a.communitySlots[w]+=hourly*tray;
   if(type==='delivery'){
    // Only a courier based in the same catchment can complete the
    // return leg in half an hour. Do not publish this private roster.
    if(dispatch){
     if(i<places[k].first||i>=(places[k+1]?.first??flags.length))continue;
     (window.drivers??=[]).push(i);
    }
    window.delivery+=2;
   }
   if(type==='restaurant')window.restaurant+=hourly;
  }
 }
 for(const [k,r] of out.entries()){
  const a=r.staff,{lunchLimit,present,teachers}=a;
  // School demand lives at the student's home settlement. Workers,
  // including commuters and temporary replacements, eat at their job.
  const first=places[k].first,last=places[k+1]?.first??flags.length;
  check(nat(first)&&nat(last)&&first<=last&&last<=flags.length&&(k!==0||first===0));
  for(let i=first;i<last;i++){
   check(!(flags[i]&workedFlag)||seen[i]);
   if((flags[i]&child)||(!(flags[i]&(senior|employedFlag|workedFlag))&&(events[i]&7)===6))a.students++;
  }
  // Each local teaching post supports at most one 20-seat group.
  // Match the same fraction of students and workers, with school seats
  // as a hard cap. This neither enrolls a pupil nor cancels study.
  const seats=Math.min(teachers*20,a.students);
  const total=Math.min(lunchLimit,seats+present);
  r.school=total?Math.round(total*seats/(seats+present)):0;
  r.work=total-r.school;
  // Reserve pre-packed supply only once across both windows, filling
  // the first counter up to its own staffing limit before the second.
  let boxes=a.boxes,meals=a.packedMeals;
  for(const [w,x] of r.windows.entries()){
   const booked=Math.min(boxes,a.pickupSlots[w]);
   x.fresh=booked*boxSize;boxes-=booked;
   x.community=Math.min(meals,a.communitySlots[w]);meals-=x.community;
   r.restaurant+=x.restaurant;r.delivery+=x.delivery;
   r.fresh+=x.fresh;r.community+=x.community;
  }
 }
 return out;
}
