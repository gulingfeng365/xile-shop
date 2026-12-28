// Isolated economics and occupational mobility. No C38 aliases or native
// employment rights are issued. Money can move only inside the model.
import {industries} from '../../../site/city2d-jobs.js';
import {proposeOccupationStaffing,staffingInputScope} from '../world63-occupation-economy-planning.mjs';
import {child,senior,check,restoreV3Ranks} from './national-roster.mjs';

const total=a=>a.reduce((s,x)=>s+x,0);
const salary=industries.map(q=>q.jobs.map(j=>j.pay));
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
 const employer={capacity,staff,wagePerShift:20,open:true,hiring:true,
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
  revenue:c.revenue[u],wages:c.payroll[u],otherCosts:0,unitsSold:share(prior.bought),
  unfulfilledDemand:share(prior.soldOut),unitsPerPost:1,unitPrice:18,priceReference:18}}).hire;
}

function candidate(links,key,traits,sector,old,b){
 let best=-1,score=old>=0?wage(b,old)+preference(traits,b.sector[old]):-1;
 for(let role=4;role>=0;role--){
  const rank=links[key+role]-1;
  if(rank<0||!eligible(traits,sector,role))continue;
  const proposal=wage(b,rank)+preference(traits,sector);
  if(proposal>score){
   score=proposal;
   best=rank;
  }
 }
 return best;
}

// Applicants compete for an actually posted role near home. A transfer
// acquires its new seat before releasing the old one. Released positions
// enter tomorrow's review instead of an unbounded same-tick cascade.
export function moveCareers(d,b,c,day,prior,origin){
 const assignment=new Int32Array(d.population).fill(-1);
 const events=new Uint8Array(d.population),staff=new Uint32Array(b.units);
 const {holders,experience,funds,loss}=c;
 for(let rank=0;rank<holders.length;rank++){
  const i=holders[rank]-1;
  if(i<0)continue;
  check(i<assignment.length&&assignment[i]===-1&&!(b.flags[i]&(child|senior)),'invalid-post-holder');
  assignment[i]=rank;
  staff[b.unit[rank]]++;
 }
 const remaining=new Uint32Array(b.units);
 for(let u=0;u<b.units;u++){
  loss[u]=funds[u]<staff[u]*12?Math.min(255,loss[u]+1):0;
  if(prior&&staff[u]<b.seats[u])remaining[u]=posting(b,c,u,staff[u],prior,day);
 }
 const links=new Uint32Array(d.places.length*60),next=new Uint32Array(b.capacity);
 let advertised=0,separations=0;
 for(let rank=0;rank<b.capacity;rank++){
  const u=b.unit[rank],i=holders[rank]-1;
  if(i>=0){
   if(loss[u]>=7&&!b.fixed[rank]&&staff[u]>Math.floor(funds[u]/12)){
    holders[rank]=0;
    assignment[i]=-1;
    staff[u]--;
    events[i]=4;
    separations++;
   }
   continue;
  }
  if(!remaining[u]||b.fixed[rank])continue;
  const key=b.sites[rank]*60+b.sector[rank]*5+b.role[rank];
  next[rank]=links[key];links[key]=rank+1;
  remaining[u]--;advertised++;
 }
 for(let k=0;k<b.places.length;k++){
  const {first}=b.places[k],n=d.places[k].population;
  const start=mix(day,k+origin)%n;
  for(let j=0;j<n;j++){
   const i=first+(start+j)%n;
   if(b.flags[i]&(child|senior)||events[i]===4)continue;
   const old=assignment[i],bias=mix(i,origin);
   if(old<0){
    events[i]=entryStatus(i,origin,day);
    if(events[i])continue;
   }else if(b.fixed[old]||day<8||(bias+day)%14!==0||experience[i]<6)continue;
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
   if(old>=0){
    holders[old]=0;
    staff[b.unit[old]]--;
    events[i]=b.unit[old]===b.unit[best]&&b.role[best]>b.role[old]?2:3;
   }else events[i]=1;
  }
 }
 const commitment=new Uint32Array(b.units);
 for(let r=0;r<b.capacity;r++)if(holders[r])commitment[b.unit[r]]+=wage(b,r);
 for(let u=0;u<b.units;u++)check(staff[u]<=b.seats[u],'employer-overfilled');
 c.payroll.fill(0);
 return {assignment,events,staff,commitment,advertised,separations};
}
