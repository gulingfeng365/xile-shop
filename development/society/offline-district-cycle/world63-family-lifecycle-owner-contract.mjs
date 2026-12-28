// Offline committed-event adapter for the existing #994 reducer. No D1
// binding, HTTP route, credentials, authority issuance or production writer.
// A trusted owner reader must close real owner evidence before calling this
// projection. In its absence no event may be created or guessed.
const K=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v&&!/[\u0000-\u001f]/.test(v);
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const H=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const CID=v=>typeof v==='string'&&/^npc-cid-[0-9a-f]{64}$/.test(v);
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
const json=v=>JSON.stringify(canon(v)),same=(a,b)=>json(a)===json(b);
const by=(rows,key)=>rows.slice().sort((a,b)=>a[key]<b[key]?-1:a[key]>b[key]?1:0);
const unique=a=>new Set(a).size===a.length;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const allowed=['form','move','retire'];
const lifeKeys=['cid','ordinal','generation','sourceBirthMs','household','homeId','district','lifeState','occupation','attendance','retired','spouseCid'];
const anchorKeys=['revision','hash'];
const homeKeys=['household','homeId','district','tenure','beds','covered'];
export const validOwnerAnchor=m=>CID(m?.cid)&&m.generation===1&&exact(m.ownerAnchor,anchorKeys)&&N(m.ownerAnchor.revision,1)&&H(m.ownerAnchor.hash);
function snapshot(s,anchors=true){
 return {people:by(s.people.map(m=>{
   const h=s.homes.find(h=>h.household===m.household);
   return {...Object.fromEntries(lifeKeys.map(k=>[k,k==='homeId'?(h.covered.includes(m.cid)?h.homeId:null):k==='district'?h.district:m[k]])),
     ...(anchors?{ownerAnchor:{...m.ownerAnchor}}:{})};
  }),'cid'),homes:by(s.homes.map(h=>({...Object.fromEntries(homeKeys.map(k=>[k,h[k]])),covered:h.covered.slice().sort()})),'household')};
}
function normalizedSnapshot(x,anchors=true){
 if(!exact(x,['people','homes'])||!Array.isArray(x.people)||!Array.isArray(x.homes)||
   x.people.length<1||x.people.length>512||x.homes.length<1||x.homes.length>x.people.length||
   !unique(x.people.map(m=>m?.cid))||!unique(x.homes.map(h=>h?.household))) return null;
 if(x.people.some(m=>!exact(m,[...lifeKeys,'ownerAnchor'])||!validOwnerAnchor(m)||
   !N(m.ordinal,1)||!K(m.household)||!K(m.district)||
   (m.homeId!==null&&!K(m.homeId))||typeof m.retired!=='boolean'||
   m.occupation===undefined||m.attendance===undefined||m.spouseCid===undefined||m.sourceBirthMs===undefined))return null;
 if(x.homes.some(h=>!exact(h,homeKeys)||!K(h.household)||!K(h.homeId)||!K(h.district)||
   !['owner','renter','public-occupancy'].includes(h.tenure)||!N(h.beds,1)||!Array.isArray(h.covered)||
   h.covered.length>h.beds||!unique(h.covered)||h.covered.some(c=>!CID(c))))return null;
 return {people:by(x.people.map(m=>anchors?m:Object.fromEntries(lifeKeys.map(k=>[k,m[k]]))),'cid'),
   homes:by(x.homes.map(h=>({...h,covered:h.covered.slice().sort()})),'household')};
}
function scopeMatches(x,e){
 return x?.eventId===e.eventId&&x.epochId===e.epochId&&x.epochAt===e.epochAt&&
   x.worldVersion===e.worldVersion&&x.worldMs===e.processedWorldMs;
}
function receiptPlan(e,before){
 const rows=[];
 const push=(kind,subject)=>{if(!K(subject))throw Error('subject');rows.push([kind,subject]);};
 if(e.type==='retire'){
   const m=before.people.find(x=>x.cid===e.member?.cid&&x.generation===e.member?.generation);
   if(!m)throw Error('retire member');
   push('retirement-decision',m.cid);push('retirement-consent',m.cid);
   if(m.occupation)push('appointment-release',m.cid);
 }else{
   const group=e.members.map(r=>before.people.find(m=>m.cid===r.cid&&m.generation===r.generation));
   if(group.some(x=>!x))throw Error('moving member');
   for(const id of new Set(group.map(m=>m.household)))push('departure-confirmed',id);
   for(const r of e.consents)push('adult-consent',r.cid);
   push('destination-occupancy',e.householdId);
   for(const h of e.retainedHousing??[])push('retained-occupancy',h.actualHouseholdId);
   if(e.dependentTransferVerified===true)push('dependent-transfer',e.householdId);
   if(e.dependentCareVerified===true)push('dependent-care',e.householdId);
 }
 return rows.map(x=>json(x)).sort();
}
function canonicalPlan(e,before,after){
 const wanted=new Map(),old=new Map(before.people.map(x=>[x.cid,x]));
 if(after.people.length!==old.size)return null;
 for(const next of after.people){
   const prior=old.get(next.cid);
   if(!prior||prior.ordinal!==next.ordinal||prior.generation!==next.generation)return null;
   const arr=[];
   if(prior.household!==next.household)arr.push(['household',{householdId:next.household}]);
   if(prior.homeId!==next.homeId||prior.district!==next.district){
     if(!K(next.homeId))return null;
     arr.push(['residence',{homeId:next.homeId,district:next.district}]);
   }
   if(!same(prior.occupation,next.occupation)){
     if(e.type!=='retire'||next.occupation!==null||!K(prior.occupation?.assignmentId))return null;
     arr.push(['leave',{assignmentId:prior.occupation.assignmentId}]);
   }
   wanted.set(prior.cid,{prior,next,arr});
 }
 return wanted;
}
function checks(e,proof){
 try{
  if(!exact(proof,['before','after','receipts','transitions','claims'])||
    !Array.isArray(proof.receipts)||!Array.isArray(proof.transitions)||
    proof.receipts.length>1024||proof.transitions.length>1024)return null;
  const before=normalizedSnapshot(proof.before),after=normalizedSnapshot(proof.after);
  if(!before||!after)return null;
  const req=receiptPlan(e,before), actual=proof.receipts.map(r=>{
    if(!exact(r,['kind','subject','ref','verified','committed','eventId','epochId','epochAt','worldVersion','worldMs'])||
      r.verified!==true||r.committed!==true||!K(r.kind)||!K(r.subject)||!K(r.ref)||!scopeMatches(r,e))throw Error('receipt');
    return json([r.kind,r.subject]);
  }).sort();
  if(!unique(req)||!same(req,actual))return null;
  const wanted=canonicalPlan(e,before,after);
  if(!wanted)return null;
  const claims=[e.sourceRef,...proof.receipts.map(r=>r.ref)];
  const byActor=new Map();
  for(const r of proof.transitions){
    if(!exact(r,['eventType','data','cid','ordinal','generation','requestId','proofId','verified','committed','eventId','epochId','epochAt','worldVersion','worldMs','expectedRevision','revision','priorStateHash','nextStateHash'])||
      !wanted.has(r.cid)||r.verified!==true||r.committed!==true||!scopeMatches(r,e)||
      !K(r.requestId)||!K(r.proofId)||!N(r.expectedRevision,1)||r.revision!==r.expectedRevision+1||
      !H(r.priorStateHash)||!H(r.nextStateHash)||r.priorStateHash===r.nextStateHash)return null;
    const a=byActor.get(r.cid)??[];a.push(r);byActor.set(r.cid,a);
    claims.push(r.requestId,r.proofId);
  }
  for(const [cid,{prior,next,arr}] of wanted){
    const actual=(byActor.get(cid)??[]).slice().sort((a,b)=>a.expectedRevision-b.expectedRevision);
    if(actual.length!==arr.length)return null;
    let rev=prior.ownerAnchor.revision,hash=prior.ownerAnchor.hash;
    const types=new Set();
    for(const r of actual){
      if(r.cid!==cid||r.ordinal!==prior.ordinal||r.generation!==prior.generation||
        r.expectedRevision!==rev||r.priorStateHash!==hash||types.has(r.eventType)||
        !arr.some(([t,d])=>r.eventType===t&&same(r.data,d)))return null;
      types.add(r.eventType);rev=r.revision;hash=r.nextStateHash;
    }
    if(next.ownerAnchor.revision!==rev||next.ownerAnchor.hash!==hash)return null;
  }
  if(!claims.every(K)||!unique(claims)||!same(claims.slice().sort(),proof.claims))return null;
  return {before,after};
 }catch{return null}
}
export function ownerReplayRecord(record,epoch,eventRef){
 // Source is an explicit dependency of a trusted isolated host. No public
 // caller's booleans, generated population planning or bare owner claims
 // may enter here. Neither the contract name nor these proof flags alone
 // are a signature or authentication mechanism.
 if(!exact(record,['contract','source','verified','committed','synthetic','formal','event','proof'])||
   record.contract!=='world63-committed-family-event-v1'||record.source!=='verified-isolated-owner-bundle'||
   record.verified!==true||record.committed!==true||record.synthetic!==true||record.formal!==false)return null;
 const x=record.event,p=record.proof;
 if(!x||!allowed.includes(x.type)||x.synthetic!==true||x.formal!==false||x.verified!==true||
   x.sourceRef!==eventRef||!K(x.eventId)||x.epochId!==epoch.epochId||x.epochAt!==epoch.epochAt||
   !N(x.worldVersion,1)||!N(x.processedWorldMs,epoch.epochAt)||!N(x.expectedRevision)||x.ownerEvidence!==undefined||
   !exact(p,['before','after','receipts','transitions']))return null;
 const base=['epochId','epochAt','worldVersion','processedWorldMs','type','expectedRevision','synthetic','formal','verified','eventId','sourceRef','consents'];
 const extra=x.type==='retire'?['member','retirementConfirmed','releasedAssignmentId']:
   ['householdId','members','departureVerified','housing','retainedHousing','dependentTransferVerified','dependentCareVerified'];
 if(Object.keys(x).some(k=>!base.includes(k)&&!extra.includes(k)))return null;
 try{
  // Copy a bounded acyclic JSON record. This prevents a reader changing its
  // object after verification and keeps durable replay equality deterministic.
  const raw=json({event:x,proof:p});if(raw.length>1500000)return null;
  const copy=JSON.parse(raw),e=copy.event,proof=copy.proof;
  proof.claims=[e.sourceRef,...proof.receipts.map(r=>r.ref),
    ...proof.transitions.flatMap(r=>[r.requestId,r.proofId])].sort();
  e.ownerEvidence=proof;
  return checks(e,proof)?e:null;
 }catch{return null}
}
export function ownerReplayBefore(s,e){
 if(s.ownerReplay!==true||!allowed.includes(e.type))return null;
 const x=checks(e,e.ownerEvidence);
 return x&&same(snapshot(s),x.before)?e.ownerEvidence.claims:null;
}
export function ownerReplayAfter(s,e){
 const x=checks(e,e.ownerEvidence);
 if(!x||!same(snapshot(s,false),normalizedSnapshot(x.after,false)))return false;
 // Only after the original reducer has matched the already closed owner
 // result may its verified member revision/hash chain become the new anchor.
 const byCid=new Map(x.after.people.map(m=>[m.cid,m.ownerAnchor]));
 for(const m of s.people)m.ownerAnchor={...byCid.get(m.cid)};
 return true;
}
