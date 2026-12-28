// Isolated economics and occupational mobility. No C38 aliases or native
// employment rights are issued. Money can move only inside the model.
import {industries} from '../../../site/city2d-jobs.js';
import {proposeOccupationStaffing,staffingInputScope} from '../world63-occupation-economy-planning.mjs';
import {child,senior,check,resting,restoreV3Ranks} from './national-roster.mjs';

const total=a=>a.reduce((s,x)=>s+x,0);
const salary=industries.map(q=>q.jobs.map(j=>j.pay));
const maximumPay=Math.max(...salary.flat());
const education=[12,12,16,12,16,16,9,9,9,9,9,12];
const perPost=[60,100,200,42,28,24];
const status=['continuing','hire','promotion','transfer','separation','training','studying','inactive'];
export const careerEvent=n=>status[n]??null;
export const wage=(b,r)=>salary[b.sector[r]][b.role[r]];
const mix=(i,seed)=>Math.imul(i+seed,2654435761)>>>0;

// Aptitude/education are deterministic model characteristics, not
// certificates. Source age categories only determine adult eligibility.
export function attributes(i,skill,origin){
 const x=mix(i,origin);
 return {education:[9,12,12,16,16,18][x%6],experience:skill,
  first:(x>>>6)%12,second:(x>>>15)%12,minimumPay:12+2*((x>>>20)%3)};
}
export function preference(traits,sector){
 return sector===traits.first?5:sector===traits.second?3:0;
}
export function eligible(traits,sector,role){
 const job=industries[sector].jobs[role];
 return traits.education>=education[sector]&&traits.experience>=job.requires&&
  job.pay>=traits.minimumPay;
}

// Allocate integer proceeds exactly. Separate employer balances prevent
// approving the same money for two appointments. Use cumulative rounding.
function allocate(funds,weights,amount){
 const n=total(weights);
 check(Number.isSafeInteger(amount)&&amount>=0&&(n>0||amount===0),'payroll-allocation');
 if(!amount)return;
 let before=0,used=0;
 for(let u=0;u<funds.length;u++){
  before+=weights[u];
  const end=Math.floor(before*amount/n);
  funds[u]+=end-used;
  used=end;
 }
 check(used===amount,'payroll-remainder');
}
export function openingExperience(d,b,i,rank){
 return rank<0?0:Math.max(industries[b.sector[rank]].jobs[b.role[rank]].requires,2+(mix(i,d.city)>>>26));
}
// A new working-age applicant may still be completing a course or
// temporarily unavailable for work. Graduation dates vary by person.
export function entryStatus(i,origin,day){
 const bias=mix(i,origin);
 if(bias%17===0&&day<=7+((bias>>>10)%84))return 6;
 if(bias%19===0)return 7;
 return 0;
}
export function startCareers(d,b,old){
 if(old?.careers)return old.careers;
 const assignments=old?restoreV3Ranks(d,b,old.day):b.assignment;
 const holders=new Uint32Array(b.capacity),experience=new Uint8Array(d.population);
 for(let i=0;i<d.population;i++){
  const r=assignments[i];
  if(old)check((r>=0)===!!(old.flags[i]&4),'legacy-job-changed');
  if(r<0)continue;
  check(!holders[r],'duplicate-opening-post');
  holders[r]=i+1;
  experience[i]=openingExperience(d,b,i,r);
 }
 const funds=new Float64Array(b.units);
 allocate(funds,b.seats,old?.report.businessCash??b.posts*20*44);
 return {holders,experience,funds,loss:new Uint8Array(b.units),
  revenue:new Uint32Array(b.units),payroll:new Uint32Array(b.units)};
}

export function settleTransfers(c,b,net){
 if(net>0)allocate(c.funds,b.seats,net);
 if(net<0){
  const funds=total(c.funds),debit=-net;
  check(debit<=funds,'insufficient-trade-cash');
  let before=0,used=0;
  for(let u=0;u<c.funds.length;u++){
   before+=c.funds[u];
   const end=Math.floor(before*debit/funds);
   c.funds[u]-=end-used;
   used=end;
  }
  check(used===debit,'trade-remainder');
 }
}

// In this district model sales are shared by public services, retail and
// suppliers in proportion to their actual paid work. Never count the same
// sale once for the shop and again for each supplier.
export function closePayroll(c,b,spent){
 c.revenue.fill(0);
 allocate(c.revenue,total(c.payroll)>0?c.payroll:b.seats,spent);
 for(let u=0;u<b.units;u++){
  c.funds[u]+=c.revenue[u];
  check(c.funds[u]>=0&&Number.isSafeInteger(c.funds[u]),'negative-employer-cash');
 }
 return total(c.funds);
}
function posting(b,c,u,staff,prior,day){
 const capacity=b.seats[u],sector=b.unitSector[u],isPublic=sector<6;
 const source={scope:staffingInputScope,window:day-1,verified:true};
 const employer={capacity,staff,wagePerShift:maximumPay,open:true,hiring:true,
  kind:isPublic?'public':'enterprise',window:day-1};
 const finance={...source,currency:'联邦币',unitApproved:true,availableForWages:c.funds[u],
  nextShiftCommitments:0,kind:isPublic?'earmarked-wage-appropriation':'available-operating-payroll'};
 if(isPublic){
  const catchmentPopulation=Math.ceil(prior.population*capacity/b.rows[sector].slots);
  return proposeOccupationStaffing({employer,finance,service:{...source,
   catchmentPopulation,residentsPerPost:perPost[sector],minimumStaff:staff,
   casesPerPost:1,served:staff,waiting:0}}).hire;
 }
 const share=x=>Math.floor(x*capacity/b.capacity);
 return proposeOccupationStaffing({employer,finance,market:{...source,completeRecordedWindow:true,
  revenue:c.revenue[u],wages:c.payroll[u],otherCosts:0,unitsSold:share(prior.bought+(prior.kitchenPacks??0)+(prior.produceCrates??0)),
  unfulfilledDemand:share(prior.soldOut),unitsPerPost:1,unitPrice:18,priceReference:18}}).hire;
}

function candidate(links,key,traits,sector,old,b){
 let best=-1,score=old>=0?wage(b,old)+preference(traits,b.sector[old]):-1;
 for(let role=4;role>=0;role--){
  const rank=links[key+role]-1;
  if(rank<0||!eligible(traits,sector,role))continue;
  // Same-unit moves have their own competition. A sector preference
  // alone cannot consent to a pay cut or skip an intermediate grade.
  if(old>=0&&(b.unit[rank]===b.unit[old]||wage(b,rank)<wage(b,old)||role>b.role[old]+1))continue;
  const proposal=wage(b,rank)+preference(traits,sector);
  if(proposal>score){
   score=proposal;
   best=rank;
  }
 }
 return best;
}

function willing(b,c,i,rank,day,origin){
 if(b.fixed[rank]||day<8||c.experience[i]<6||resting(origin,i,day))return false;
 // A fourteen-day review can coincide with every seventh-day rest.
 // Keep exactly one opportunity per period, on the next working day.
 const phase=(mix(i,origin)+day)%14;
 return phase===0||phase===1&&day>8&&resting(origin,i,day-1);
}

// Reconsider the unit with one incumbent leaving their old seat. The
// existing demand and finance rules must authorize restoring that headcount.
// The entrant is still the same employee, so reserve only the raise, after
// protecting both incumbent payroll and the approved net hiring budget.
function promote(d,b,c,day,prior,origin,staff,assignment,events,remaining,commitment,vacancies,next){
 if(!prior||day<8||!vacancies.length)return;
 const offers=new Map(),{holders,experience,funds}=c;
 const key=(u,k,role)=>(u*b.places.length+k)*5+role;
 const review=new Int8Array(b.units);
 for(const r of vacancies){
  const u=b.unit[r];
  if(!staff[u]||!b.role[r]||funds[u]<=commitment[u]+maximumPay*remaining[u])continue;
  if(!review[u])review[u]=posting(b,c,u,staff[u]-1,prior,day)>0?1:-1;
  if(review[u]>0)offers.set(key(u,b.sites[r],b.role[r]),0);
 }
 if(!offers.size)return;
 // Pool only local incumbents of the preceding grade. Rotate ties within
 // each settlement using the same daily order as external applicants.
 for(let k=0;k<b.places.length;k++){
  const {first}=b.places[k],n=d.places[k].population,start=mix(day,k+origin)%n;
  for(let j=n-1;j>=0;j--){
   const i=first+(start+j)%n,old=assignment[i];
   if(old<0||b.role[old]===4||!willing(b,c,i,old,day,origin))continue;
   const role=b.role[old]+1,id=key(b.unit[old],k,role),head=offers.get(id);
   if(head===undefined||!eligible(attributes(i,experience[i],origin),b.sector[old],role))continue;
   next[old]=head;
   offers.set(id,old+1);
  }
 }
 for(const r of vacancies){
  const u=b.unit[r],id=key(u,b.sites[r],b.role[r]);
  let winner=-1,skill=-1;
  for(let old=(offers.get(id)??0)-1;old>=0;old=next[old]-1){
   const i=holders[old]-1;
   if(i<0||experience[i]<=skill)continue;
   const increase=wage(b,r)-wage(b,old);
   if(increase<=0||commitment[u]+increase+maximumPay*remaining[u]>funds[u])continue;
   winner=old;
   skill=experience[i];
  }
  if(winner<0)continue;
  const i=holders[winner]-1;
  check(!holders[r]&&!events[i]&&assignment[i]===winner&&b.sector[winner]===b.sector[r],'internal-award');
  holders[r]=i+1;
  holders[winner]=0;
  commitment[u]+=wage(b,r)-wage(b,winner);
  assignment[i]=r;
  events[i]=2;
 }
}

// Applicants compete for an actually posted role near home. A transfer
// acquires its new seat before releasing the old one. Released positions
// enter tomorrow's review instead of an unbounded same-tick cascade.
export function moveCareers(d,b,c,day,prior,origin,previousEvents){
 const assignment=new Int32Array(d.population).fill(-1);
 const events=previousEvents?.fill(0)??new Uint8Array(d.population),staff=new Uint32Array(b.units);
 const {holders,experience,funds,loss}=c;
 const commitment=new Uint32Array(b.units);
 for(let rank=0;rank<holders.length;rank++){
  const i=holders[rank]-1;
  if(i<0)continue;
  check(i<assignment.length&&assignment[i]===-1&&!(b.flags[i]&(child|senior)),'invalid-post-holder');
  assignment[i]=rank;
  staff[b.unit[rank]]++;
  commitment[b.unit[rank]]+=wage(b,rank);
 }
 const remaining=new Uint32Array(b.units);
 for(let u=0;u<b.units;u++){
  loss[u]=funds[u]<staff[u]*12?Math.min(255,loss[u]+1):0;
  if(prior&&staff[u]<b.seats[u])remaining[u]=posting(b,c,u,staff[u],prior,day);
 }
 const links=new Uint32Array(d.places.length*60),next=new Uint32Array(b.capacity),vacancies=[];
 let advertised=0,separations=0;
 for(let rank=0;rank<b.capacity;rank++){
  const u=b.unit[rank],i=holders[rank]-1;
  if(i>=0){
   if(loss[u]>=7&&!b.fixed[rank]&&staff[u]>Math.floor(funds[u]/12)){
    holders[rank]=0;
    assignment[i]=-1;
    staff[u]--;
    commitment[u]-=wage(b,rank);
    events[i]=4;
    separations++;
   }
   continue;
  }
  if(!b.fixed[rank])vacancies.push(rank);
 }
 promote(d,b,c,day,prior,origin,staff,assignment,events,remaining,commitment,vacancies,next);
 for(const rank of vacancies){
  const u=b.unit[rank];
  if(holders[rank]||!remaining[u])continue;
  const key=b.sites[rank]*60+b.sector[rank]*5+b.role[rank];
  next[rank]=links[key];links[key]=rank+1;
  remaining[u]--;advertised++;
 }
 for(let k=0;k<b.places.length;k++){
  const {first}=b.places[k],n=d.places[k].population;
  const start=mix(day,k+origin)%n;
  for(let j=0;j<n;j++){
   const i=first+(start+j)%n;
   if(b.flags[i]&(child|senior)||events[i])continue;
   const old=assignment[i],bias=mix(i,origin);
   if(old<0){
    events[i]=entryStatus(i,origin,day);
    if(events[i])continue;
   }else if(!willing(b,c,i,old,day,origin))continue;
   if(!prior)continue;
   const t=attributes(i,experience[i],origin);
   let best=-1;
   for(let a=0;a<3;a++){
    const s=a===0?t.first:a===1?t.second:old>=0?b.sector[old]:(day+i)%12;
    const option=candidate(links,k*60+s*5,t,s,old,b);
    if(option<0)continue;
    if(best<0||wage(b,option)+preference(t,s)>wage(b,best)+preference(t,b.sector[best]))best=option;
   }
   if(best===-1){
    if(old<0&&(bias+day)%3===0&&experience[i]<12){
     experience[i]++;
     events[i]=5;
    }
    continue;
   }
   const key=k*60+b.sector[best]*5+b.role[best];
   check(!holders[best]&&links[key]===best+1,'duplicate-job-offer');
   links[key]=next[best];
   holders[best]=i+1;
   assignment[i]=best;
   staff[b.unit[best]]++;
   commitment[b.unit[best]]+=wage(b,best);
   if(old>=0){
    holders[old]=0;
    staff[b.unit[old]]--;
    commitment[b.unit[old]]-=wage(b,old);
    events[i]=3;
   }else events[i]=1;
  }
 }

 for(let u=0;u<b.units;u++)check(staff[u]<=b.seats[u],'employer-overfilled');
 c.payroll.fill(0);
 // The vacancy list is dead. Reuse its rank links for cover matching.
 return {assignment,events,staff,commitment,advertised,separations,rankLinks:next};
}
