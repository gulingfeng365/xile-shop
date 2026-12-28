// Server-side adapter for independently admitted POP employers. The catalog alone
// never grants a vacancy. All writes remain in the existing named-market ledger.
import {industries,resident,baseFirms,shiftMs} from '../../site/city2d-jobs.js';
import {payrollServiceBySector} from './world63-occupation-payroll-evidence.mjs';
import {additionalOccupationCatalog} from '../../site/city2d-occupation-catalog.js';
import {occupationRole} from './world63-occupation-roster.mjs';
import {occupationEconomyScope,occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {namedMarketScope,planNamedMarket,namedMarketCommand} from './world63-occupation-named-market.mjs';
export const staffingScope='world63-pop-catalog-staffing-v1';
const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._:-]{1,120}$/.test(v);
const unique=a=>new Set(a).size===a.length;
const denied=reason=>({ok:false,formal:false,reason});
const roleKeys=industries.map((s,i)=>[...s.jobs.map((_,r)=>'base:'+r),...additionalOccupationCatalog.filter(r=>r.sector===i).map(r=>r.key)]);
// Consume existing, indexed firm-view crew (not model population or vacancy estimates).
// Old rows with no CID remain occupied; do not infer a new identity or clone a named worker.
export function classifyCatalogFirm(firm,firmIndex){
 if(!firm||!int(firmIndex)||!int(firm.city,0,62)||!int(firm.sector,0,industries.length-1)||
    (firmIndex<baseFirms&&(firmIndex%12!==firm.sector||Math.floor(firmIndex/12)!==firm.city)))return null;
 const crew=firm.crew,known=Array.isArray(crew)&&crew.length===5&&Array.from({length:5},(_,i)=>crew[i]).every((c,i)=>
  c?.index===firmIndex*5+i&&c.id===resident(firmIndex,i).id&&c.name===resident(firmIndex,i).name);
 const staffKnown=Array.isArray(firm.staff)&&Array.from(firm.staff).every(r=>int(r,0,4));
 return {firmIndex,city:firm.city,sector:firm.sector,rosterKnown:known&&staffKnown,
  entries:roleKeys[firm.sector].map(k=>{const def=occupationRole(firm,k,additionalOccupationCatalog);
   const base=k.startsWith('base:'),r=base?Number(k.slice(5)):null;
   const match=base?-1:industries[firm.sector].jobs.findIndex((_,j)=>occupationRole(firm,'base:'+j).title===def.title);
   return {key:k,canonicalKey:match<0?k:'base:'+match,title:def.title,duty:def.duty,source:base?'base':'catalog',requires:def.requires??null,
    // Staff and civic NPCs can share one role. Do not infer vacant posts from an omitted roster.
    existingCrew:!known?null:base?[crew[r].id]:[],existingPlayerStaff:!staffKnown?null:base?firm.staff.filter(x=>x===r).length:0};})};
}
// Call only behind a server-owned allowlist. Input book is an independent seed
// from the approved employer/budget owner, NEVER an HTTP body. No formal source
// is admitted/ascribed to the simulation. Existing staff cannot be rehired by it.
export function compileCatalogStaffing({pilotId,epoch,city,districtId,workingAge,retirementAge,revision,firms,books}={}){
 if(!id(pilotId)||!id(epoch)||!epoch.startsWith('synthetic.')||!id(districtId)||!int(city,0,62)||
    !int(revision,1)||!int(workingAge,1,119)||!int(retirementAge,workingAge+1,120)||
    !Array.isArray(firms)||!Array.isArray(books)||!int(books.length,1,12)||
    !unique(books.map(b=>b?.firmIndex))||!unique(books.map(b=>b?.funding?.sourceRef)))return denied('invalid-market-scope');
 const employers=[],policies=[];
 for(const b of books){
  const f=firms[b?.firmIndex],unit=classifyCatalogFirm(f,b?.firmIndex);
  if(!unit?.rosterKnown||unit.city!==city||b.city!==city||b.sector!==f.sector||b.districtId!==districtId||
     b.scope!==staffingScope||b.syntheticOnly!==true||b.formal!==false||b.pilotId!==pilotId||b.epoch!==epoch||
     b.revision!==revision||b.firmName!==f.name||typeof f.name!=='string'||!f.name||b.form!==(f.form??null)||
     f.open!==true||f.hiring!==true||f.sealed!==0)return denied('unverified-employer-or-roster');
  const funding=b.funding;
  if(!['public','enterprise'].includes(b.institution)||(f.sector<3&&b.institution!=='public')||
     !id(funding?.sourceRef)||funding.kind!==(b.institution==='public'?'appropriation':'operating')||
     funding.approved!==true||funding.isolated!==true||funding.currency!==occupationCurrency||
     !int(funding.amount)||!int(funding.retained,0,funding.amount))return denied('unverified-payroll-envelope');
  // max 16 simultaneous contracted roles per unit in the underlying bounded
  // ledger (17 searchable per sector). Never create a shadow unit to evade it.
  if(!Array.isArray(b.posts)||!int(b.posts.length,1,16)||!unique(b.posts.map(p=>p?.roleKey))||
     !int(b.additionalPosts,0,1024)||!Array.isArray(b.shifts)||!int(b.shifts.length,1,12)||
     !unique(b.shifts.map(q=>q?.startMinute))||!b.shifts.every(q=>int(q?.startMinute,0,1439)&&
     q.durationMinutes===shiftMs/60000))return denied('unapproved-seat-or-shift-contract');
  const roles=[],approved=[];let totalSeats=0,existing=0;
  for(const p of b.posts){
   const entry=unit.entries.find(r=>r.key===p?.roleKey),pol=p?.requirements;
   if(!entry||entry.canonicalKey!==entry.key||!int(p.capacity,1,1024)||!int(p.incumbents,0,p.capacity)||
      p.incumbents<entry.existingCrew.length+entry.existingPlayerStaff||
      p.incumbentsConfirmed!==true||!int(p.wagePerShift,1,1000000)||!int(pol?.minAge,workingAge,retirementAge-1)||
      !int(pol.minEducation,0,20)||!int(pol.minExperience,entry.requires??0)||!int(pol.rank)||
      !Array.isArray(pol.certificates)||!Array.from(pol.certificates).every(id)||!unique(pol.certificates)||
      (p.requiredService!=null&&p.requiredService!==payrollServiceBySector[f.sector]))return denied('incomplete-or-conflicting-role-contract');
   roles.push({key:entry.key,capacity:p.capacity,verifiedIncumbents:p.incumbents,wagePerShift:p.wagePerShift,currency:occupationCurrency,requiredService:p.requiredService??null});
   approved.push({roleKey:entry.key,policy:{...pol,certificates:[...pol.certificates],capacity:p.capacity,openings:p.capacity-p.incumbents}});
   totalSeats+=p.capacity;existing+=p.incumbents;
  }
  if(totalSeats>1024||totalSeats-existing>b.additionalPosts)return denied('unit-vacancy-quota-exceeded');
  const employerId='pilot:'+pilotId+':firm:'+b.firmIndex;if(!id(employerId))return denied('invalid-employer-id');
  employers.push({id:employerId,scope:occupationEconomyScope,formal:false,existing:true,open:true,hiring:true,
   city,districtId,sector:f.sector,form:f.form??null,institution:b.institution,revision,
   capacity:totalSeats,roles,shiftMs,shifts:b.shifts.map(({startMinute,durationMinutes})=>({startMinute,durationMinutes})),
   funding:{kind:funding.kind,sourceRef:funding.sourceRef,amount:funding.amount,retained:funding.retained,approved:true,isolated:true}});
  policies.push({id:employerId,city,districtId,sector:f.sector,roles:approved});
 }
 return {ok:true,formal:false,syntheticOnly:true,authoringRevision:revision,employers,additionalRoles:additionalOccupationCatalog,
  approval:{scope:namedMarketScope,formal:false,syntheticOnly:true,epoch,city,districtId,workingAge,retirementAge,employers:policies,roleCatalog:additionalOccupationCatalog}};
}
// Trusted caller separately admits the exact transaction. The preview checks
// live vacancies, funding, named identity and qualifications through the one
// existing market, never increments population or writes a second ledger.
export async function previewCatalogApplication(economy,compiled,civil,receiptKeys){
 if(!compiled?.ok||compiled.syntheticOnly!==true||compiled.formal!==false||!economy?.careerSnapshot)return denied('unapproved-catalog');
 const snapshot=await economy.careerSnapshot();
 if(!snapshot?.marketEmployers||snapshot.marketEpoch!==compiled.approval.epoch)return denied('wrong-market-epoch');
 const active=snapshot.marketEmployers();
 if(!Array.isArray(active)||active.length!==compiled.employers.length||compiled.employers.some(e=>{
  const actual=active.find(x=>x.id===e.id);
  return !actual||actual.capacity!==e.capacity||actual.roles.length!==e.roles.length||e.roles.some(r=>{
   const q=snapshot.quote(e.id,r.key);
   return !q||q.employerContractRevision!==compiled.authoringRevision||q.evidence.wagePerShift!==r.wagePerShift||
    q.verifiedIncumbents!==r.verifiedIncumbents||actual.roles.find(x=>x.roleKey===r.key)?.capacity!==r.capacity;
  });
 }))return denied('changed-employer-contract');
 const plan=planNamedMarket(snapshot,{approval:compiled.approval,civil,action:'seek'});
 if(!plan.ok)return plan;
 const transaction=namedMarketCommand(plan,receiptKeys);
 return transaction?{ok:true,formal:false,previewOnly:true,plan,transaction}:denied('invalid-receipt-keys');
}

