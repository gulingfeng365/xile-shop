// Candidate bridge: adopt verified *existing map-resident* appearance IDs into the explicit
// synthetic employment rehearsal. No new map inhabitants, no civic reassignment and no official CID.
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {occupationEconomyScope} from './world63-occupation-economy.mjs';
import {readDutySceneMember} from './world63-occupation-duty-scene.mjs';
export const localMaterializationScope='isolated-world63-existing-local-employment-v1';
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const slug=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,110}$/.test(s);
const fail=reason=>({ok:false,reason});
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const compatible=(a,b)=>a.age===b.age&&a.education===b.education&&a.experience===b.experience&&a.minWage===b.minWage&&
 Array.isArray(a.certificates)&&a.certificates.join('|')===b.certificates.join('|');
// Only a caller-owned, independent civil/qualification fixture can nominate a permitted existing
// local subject to stand in for one anonymous participant. Map labels aren't birth or labor evidence.
export function buildExistingLocalParticipants(pilot,{authorization,epoch,worldVersion,approvals,readCivil}={}){
 if(authorization!==localMaterializationScope||!pilot?.ok||pilot.syntheticOnly!==true||!slug(epoch)||!epoch.startsWith('localpilot:')||
    !int(worldVersion,1)||!Array.isArray(approvals)||!approvals.length||approvals.length>pilot.cohort.count||
    typeof readCivil!=='function'||new Set(approvals.map(a=>a?.localId)).size!==approvals.length)return fail('scope-not-approved');
 const participants=[],g=pilot.group,seen=new Set();
 for(const a of approvals){
   if(!a||!slug(a.localId)||!a.localId.startsWith('local-')||!slug(a.proofId)||seen.has(a.proofId)||
     a.approved!==true||a.syntheticOnly!==true||a.approvalId!==pilot.approvalId)return fail('nonlocal-or-repeated-approval');
   seen.add(a.proofId);
   const resident=readLocalResidentEvidence({city:g.city,localId:a.localId});
   if(!resident?.ok||resident.formal!==false||resident.cid!==null||resident.generation!==null||resident.mapIdentity?.student!==false||!resident.mapIdentity?.name||resident.mapIdentity.id!==a.localId)return fail('resident-proof-unavailable');
   const c=readCivil(a.proofId);
   if(!c||c.scope!==localMaterializationScope||c.source!=='independent-synthetic-local-civil-register'||
      c.formal!==false||c.synthetic!==true||c.approved!==true||c.proofId!==a.proofId||c.localId!==a.localId||
      c.epoch!==epoch||c.worldVersion!==worldVersion||c.city!==g.city||c.districtId!==g.districtId||
      c.homePlotId!==resident.home?.plotId||c.status!=='unemployed'||c.generation!==1||!int(c.revision,1)||!compatible(c,pilot.cohort))return fail('civil-or-qualification-proof-mismatch');
   const cid='local-pilot:'+epoch+':'+a.localId;
   if(!slug(cid)||!slug('wallet:'+cid))return fail('synthetic-key-too-long');
   // The numeric key is internal to this registry and is not a civic-N index.
   const m=/^local-(\d{1,5})-(-?\d{1,5})-(\d{1,3})$/.exec(a.localId);
   if(!m)return fail('invalid-canonical-local-id');
   const index=1000000+(+m[1]*200000+(+m[2]+99999))*1000 + +m[3];
   participants.push({index,id:a.localId,cid,generation:1,revision:c.revision,epochId:epoch,worldVersion,
     scope:localMaterializationScope,formal:false,synthetic:true,mapIdentity:resident.mapIdentity,home:resident.home,mapRoutineProof:resident.routineProof,
     homeCity:g.city,districtId:g.districtId,approvalId:pilot.approvalId,assignmentVerified:false,formalPresence:false});
 }
 return freeze({ok:true,scope:localMaterializationScope,formal:false,syntheticOnly:true,approvalId:pilot.approvalId,epoch,worldVersion,participants,
   // Seed only isolated ledger members; authoritative assignment is still absent.
   members:participants.map(p=>({scope:occupationEconomyScope,formal:false,cid:p.cid,generation:p.generation,wallet:'wallet:'+p.cid})),
   wallets:participants.map(p=>({scope:occupationEconomyScope,formal:false,id:'wallet:'+p.cid,balance:0})),
   addedResidents:0,addedFixedCivicSlots:0});
}
// Assignment approval references actual hire receipt/placed capacity and the already admitted local subject.
export function buildExistingLocalAttach(economy,pilot,registry,decision,{localId,assignmentId,principal,requestId,authorityId,approval}={}){
 const p=registry?.participants?.find(x=>x.id===localId),r=decision?.receipt;
 if(!registry?.ok||registry.scope!==localMaterializationScope||!p||registry.approvalId!==pilot?.approvalId||
    !r||r.formal!==false||r.reason!=='hire'||r.sourceCohortId!==pilot.cohort.id||!slug(assignmentId)||!slug(principal)||!slug(requestId)||!slug(authorityId)||
    !approval||approval.scope!==localMaterializationScope||approval.syntheticOnly!==true||approval.approved!==true||
    approval.cid!==p.cid||approval.generation!==p.generation||approval.identityRevision!==p.revision||
    approval.localId!==p.id||approval.employerId!==r.employerId||approval.roleKey!==r.roleKey||
    !r.employerId?.startsWith('pilot:'+registry.approvalId+':'))return null;
 const g=economy.population(pilot.group.city,pilot.group.districtId),q=economy.quote(r.employerId,r.roleKey);
 if(!g||!q||q.formal!==false||q.evidence.sector!==Number(r.to.slice(9))||
    q.plannedPlacements<=q.namedRehearsalAssignments)return null;
 return {principal,requestId,authorityId,assignmentId,cid:p.cid,generation:p.generation,
   expectedGroupRevision:g.revision,target:{employerId:r.employerId,roleKey:r.roleKey,expectedRevision:q.employerRevision}};
}

// Read only the actual named assignment from the economy owner. A verified map home is not
// instantaneous position. Without the independent authoritative scene sample the #433 reader
// correctly stops at presence-unverified, and no on-duty or payment proof is produced.
export function projectExistingLocalDuty(map,economy,registry,{localId,assignmentId,worldMs,worldVersion,site,calendar,shifts,shiftGroup,readPresence,readAttendance,readJourney}={}){
 const p=registry?.participants?.find(x=>x.id===localId),a=economy?.readAssignmentForPilot?.(assignmentId);
 if(!registry?.ok||!p||!a||a.scope!==occupationEconomyScope||a.formal!==false||a.epoch!==registry.epoch||
    a.cid!==p.cid||a.generation!==p.generation||a.active!==true||a.employerOpen===false||!int(worldVersion,1)||
    worldVersion!==a.populationRevision||!site||site.city!==a.city||site.sector!==a.sector)return fail('assignment-or-snapshot-unverified');
 const q={epochId:registry.epoch,expectedVersion:worldVersion,worldMs,index:p.index},stamp={epochId:q.epochId,worldVersion};
 const subject={id:p.id,cid:p.cid,generation:p.generation};
 const result=readDutySceneMember(map,q,{
   readIdentity:()=>({...subject,...stamp,ok:true,index:p.index,revision:p.revision,blocked:[]}),
   readAssignment:()=>({...subject,...stamp,confirmed:true,active:true,identityRevision:p.revision,revision:a.assignmentRevision,
     employerId:a.employerId,employerRevision:a.employerRevision,roleKey:a.roleKey,city:a.city,sector:a.sector,shiftGroup,
     verifiedHomeRoom:p.home?.room,homeCity:p.homeCity,calendar}),
   readEmployer:()=>({...stamp,id:a.employerId,revision:a.employerRevision,city:a.city,sector:a.sector,open:true,roles:[a.roleKey],site,shifts}),
   readPresence:()=>readPresence?.(subject,q)??null,readAttendance:()=>readAttendance?.(subject,q)??null,
   readJourney:()=>readJourney?.(subject,q)??null});
 return {...result,scope:localMaterializationScope,formal:false,synthetic:true,addedResidents:0,formalPresence:false,dispatchEligible:false};
}
