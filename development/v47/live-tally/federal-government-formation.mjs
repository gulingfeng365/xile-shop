
const id=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,140}$/.test(x);
const n=(x,l=0,h=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
const known=new Set(['democratic-alliance','social-democratic','conservative']);
const need=(x,m)=>{if(!x)throw Error('government-formation:'+m);};
export function deriveFederalPrimeMinisterEntitlement(result){
 need(result?.verified===true&&result.certified===true&&result.kind==='chamber-election'&&result.tier==='federal'&&result.status==='final'&&id(result.electionId)&&id(result.certification),
  'certified final federal chamber result required');
 need(n(result.totalSeats,500,500)&&n(result.independentSeats,150,150)&&Array.isArray(result.parties)&&result.parties.length>0&&new Set(result.parties.map(x=>x.partyId)).size===result.parties.length&&
  result.parties.every(x=>known.has(x.partyId)&&n(x.seats,0,350))&&result.parties.reduce((a,x)=>a+x.seats,0)===350,
  'inconsistent federal seats');
 const best=Math.max(...result.parties.map(x=>x.seats));
 const lead=result.parties.filter(x=>x.seats===best).map(x=>x.partyId).sort();
 return {electionId:result.electionId,certification:result.certification,highestSeatCount:best,
  status:lead.length===1?'party-entitled':'largest-party-tie-unresolved',partyId:lead.length===1?lead[0]:null,tiedParties:lead.length>1?lead:[]};
}
// This yields an appointment record only after BOTH mandates have been independently
// verified. It does not guess that the party leader or any reference in a draft is the nominee.
export function confirmFederalPrimeMinister({election,nomination,actorVerification}={}){
 const e=deriveFederalPrimeMinisterEntitlement(election);
 need(e.status==='party-entitled'&&nomination?.verified===true&&nomination.kind==='prime-minister-nomination'&&
  nomination.electionId===e.electionId&&nomination.certification===e.certification&&nomination.partyId===e.partyId&&id(nomination.personId)&&
  actorVerification?.verified===true&&actorVerification.personId===nomination.personId&&actorVerification.partyId===e.partyId,'signed verified first-party nominee required');
 return {...e,status:'appointment-ready',personId:nomination.personId};
}
export function validatePresidentialContest(input,{session,readiness}={}){
 need(session?.verified===true&&session.role==='super-admin','only authenticated super-admin may initiate');
 need(input?.kind==='presidential-election'&&input.scope==='federal'&&input.clock==='wall'&&id(input.id)&&n(input.opensAt)&&n(input.closesAt,input.opensAt+1)&&
  Array.isArray(input.candidates)&&input.candidates.length>=2&&input.candidates.every(id)&&new Set(input.candidates).size===input.candidates.length,'separate official presidential ballot required');
 need(readiness?.verified===true&&readiness.presidentialCandidatesVerified===true&&readiness.electorRollVerified===true&&
  readiness.stationPlanVerified===true&&readiness.id===input.id&&readiness.candidateIds?.length===input.candidates.length&&readiness.candidateIds.every((x,i)=>x===input.candidates[i]),
  'signed candidate set and electoral roll required');
 // No run-off/tie rule inferred here; choosing a president requires a separately
 // approved result rule in the same sealed contest.
 return {id:input.id,ballot:'one-person-one-vote',scope:'federal',kind:'presidential-election',clock:'wall',opensAt:input.opensAt,closesAt:input.closesAt};
}
