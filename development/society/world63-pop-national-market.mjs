import {planCareerTransition} from './world63-career-mobility.mjs';
import {createPopulationLifecycle,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';
import {same} from './world63-occupation-lifecycle-batch-contract.mjs';
export function planAnonymousNationalMarket(initial,cohortId,cohortRevision,worldMs){
 try{
 const state=structuredClone(initial),epoch=state.epoch,district=state.career.groups[0].districtId;
 const m=state.metadata.find(x=>x.cohortId===cohortId),c=state.career.cohorts.find(c=>c.id===cohortId);
 if(!m||!c||m.memberKeys!==null||state.career.groups.length!==1||m.schooling?.state==='enrolled'&&m.schooling.mode==='full-time'||!Number.isSafeInteger(worldMs)||worldMs<m.lastWorldMs||
 m.ageAnchor+Math.floor((worldMs-m.anchorWorldMs)/(365*86400000))!==c.age)throw Error('anonymous-market-ineligible');
   const plan=planCareerTransition(state.career,{epoch,expectedRevision:state.revision,cohortId:cohortId,cohortRevision:cohortRevision,action:'seek'});
   if(!plan.ok)throw Error(plan.reason);
   const r=plan.receipt,next=plan.next,src=next.cohorts.find(c=>c.id===m.cohortId);
   const derived=r.cohortId!==src.id?next.cohorts.find(c=>c.id===r.cohortId):null;
   if(derived){
    const newId='national-market-split:'+district+':'+next.revision;
    if(next.cohorts.some(c=>c.id===newId)||state.metadata.some(x=>x.membershipKey==='membership:'+newId))throw Error('partition-id-conflict');
    derived.id=newId;state.metadata.push({...structuredClone(m),cohortId:newId,count:derived.count,cohortRevision:derived.revision,
     membershipKey:'membership:'+newId,membershipRevision:1,lastWorldMs:worldMs});
    m.membershipRevision++;m.count=src.count;
   }
   m.cohortRevision=src.revision;m.lastWorldMs=worldMs;
   const checked=createPopulationLifecycle(next,state.metadata,approvedLifecycleEvidence);if(!checked.ok)throw Error('invalid-post-market-state');
   const g=next.groups[0],before=state.career.groups[0];
   if(g.population!==before.population||!same(g.jobs,before.jobs)||!same(g.pinned,before.pinned)||g.counts.unclassified!==before.counts.unclassified)throw Error('population-invariant');

 return {ok:true,next:checked.state,receipt:{ok:true,formal:false,synthetic:true,modeled:true,confirmedEmployment:false,replay:false,
  reason:r.reason,count:r.count,from:r.from,to:r.to,sourceCohort:src.id,resultCohort:derived?.id??src.id,employerId:r.employerId,
  roleKey:r.roleKey,wageOffer:r.wageOffer,currency:'联邦币',paid:0,formalWorkersChanged:0,populationDelta:0,revision:next.revision}};
 }catch(e){return {ok:false,formal:false,synthetic:true,reason:e.message}}
}
