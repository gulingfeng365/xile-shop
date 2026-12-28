import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {populationLifecycleScope,approvedLifecycleEvidence,createPopulationLifecycle} from './world63-occupation-lifecycle.mjs';
export const populationBatchScope='isolated-world63-population-batch-v1';
export const populationBatchClockScope='isolated-world63-population-batch-clock-v1';
const evidenceScope='isolated-world63-lifecycle-evidence-v1';
const maxSteps=256,maxBytes=2*1024*1024;
const keys=['minor','retired','unemployed','otherInactive','unclassified',...Array.from({length:12},(_,n)=>'employed:'+n)];
export const nat=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export const name=(s,max=100)=>typeof s==='string'&&s.length>0&&s.length<=max&&!/[\u0000-\u001f]/.test(s)&&s.trim()===s;
export const bad=reason=>({ok:false,scope:populationBatchScope,formal:false,synthetic:true,reason});
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
export const json=v=>JSON.stringify(canon(v));
const actionFields={
 age:[],enroll:['source','enrollmentConfirmed','schoolId','mode'],
 graduate:['source','schoolId','diplomaVerified','educationLevel','events'],
 enter:['source','laborEntryConfirmed'],hire:['source','events','employer'],
 leave:['source','events','employer'],retire:['source','retirementConfirmed']
};
export const same=(a,b)=>json(a)===json(b);
export function adoption(s){
 if(s?.scope!==populationLifecycleScope||s.synthetic!==true||s.formal!==false||
 createPopulationLifecycle(s.career,s.metadata,approvedLifecycleEvidence).ok!==true)return null;
 // Anchor each district to the real repository model, not arbitrary declared
 // totals. Initial non-model categories must be explicit, complete synthetic
 // membership or pinned; model employment never counted as real individuals.
 const model=occupationCapacityPlan(),groups=s.career.groups,cohorts=s.career.cohorts;
 if(groups.length!==296||model.cities.length!==63||model.totalPopulation!==25000000)return null;
 const byDistrict=new Map(groups.map(g=>[g.city+':'+g.districtId,g]));
 const unpinned=new Map();
 for(const c of cohorts){const key=c.city+':'+c.districtId+':'+c.status;unpinned.set(key,(unpinned.get(key)||0)+c.count);}
 let pinned=0,unknown=0;
 for(const city of model.cities)for(const district of city.occupations[0].districts){
  const actual=byDistrict.get(city.city+':'+district.id),base=populationGroup(model,city.city,district.id);
  if(!actual||actual.population!==base.population||!same(actual.jobs,base.jobs)||
    actual.counts.unclassified>base.counts.unclassified||actual.pinned.unclassified!==actual.counts.unclassified)return null;
  for(const k of keys){
   if(k.startsWith('employed:')&&actual.counts[k]!==base.counts[k])return null;
   if(actual.counts[k]-actual.pinned[k] !== (unpinned.get(actual.city+':'+actual.districtId+':'+k)||0))return null;
   pinned+=actual.pinned[k];
  }
  unknown+=actual.counts.unclassified;
 }
 return {cities:63,districts:296,population:25000000,pinned,unknown,formal:false,modelCensus:true};
}
export function census(state,seed){
 const g=state.career.groups,base=seed.career.groups;
 if(g.length!==base.length||g.some((x,i)=>x.city!==base[i].city||x.districtId!==base[i].districtId||x.population!==base[i].population||
   !same(x.jobs,base[i].jobs)||!same(x.pinned,base[i].pinned)||x.counts.unclassified!==base[i].counts.unclassified||
   keys.reduce((n,k)=>n+x.counts[k],0)!==x.population))throw Error('population-invariant');
 const counts=Object.fromEntries(keys.map(k=>[k,g.reduce((n,x)=>n+x.counts[k],0)]));
 return {cities:63,districts:g.length,population:g.reduce((n,x)=>n+x.population,0),counts,
  declaredCohorts:state.career.cohorts.length,declaredMembers:state.career.cohorts.reduce((n,c)=>n+c.count,0),
  formalWorkersChanged:0,populationDelta:0,unknownChanged:0,pinnedChanged:0,source:'repository-model-and-approved-synthetic-cohorts'};
}
export function protectedClock(c,epoch){
 return c?.scope===populationBatchClockScope&&c.epochId===epoch&&c.synthetic===true&&c.formal===false&&
 nat(c.worldVersion,1)&&nat(c.worldMs)&&nat(c.motionMs)&&c.paused===false?
  {epochId:epoch,worldVersion:c.worldVersion,worldMs:c.worldMs,motionMs:c.motionMs}:null;
}
export function monotonic(now,prev){return !!now&&(!prev||now.worldVersion>=prev.worldVersion&&now.worldMs>=prev.worldMs&&now.motionMs>=prev.motionMs&&
 (now.worldVersion!==prev.worldVersion||now.worldMs===prev.worldMs&&now.motionMs===prev.motionMs))}
export function validDefinition(q,epoch){return q&&Object.keys(q).length===5&&q.scope===populationBatchScope&&q.epoch===epoch&&
 name(q.batchId,72)&&nat(q.expectedRevision)&&Array.isArray(q.events)&&q.events.length>=1&&q.events.length<=maxSteps&&
 new TextEncoder().encode(json(q)).length<=maxBytes&&q.events.every(e=>e&&Object.keys(e).every(k=>['cohortId','action','dueWorldMs','proof','sourceRef'].includes(k))&&Object.keys(e).length===5&&
 name(e.cohortId,160)&&Object.hasOwn(actionFields,e.action)&&nat(e.dueWorldMs)&&name(e.sourceRef,160)&&e.proof&&typeof e.proof==='object'&&!Array.isArray(e.proof)&&
 Object.keys(e.proof).every(k=>actionFields[e.action].includes(k)))&&
 q.events.every((e,i)=>i===0||e.dueWorldMs>=q.events[i-1].dueWorldMs)}
export function eventFor(state,definition,step,n,clock){
 const c=state.career.cohorts.find(c=>c.id===step.cohortId),m=state.metadata.find(m=>m.cohortId===step.cohortId);
 if(!c||!m)return null;
 const eventId='batch:'+definition.batchId+':'+n,
 intent={eventId,epoch:state.epoch,expectedRevision:state.revision,cohortId:c.id,cohortRevision:c.revision,action:step.action};
 const evidence={...step.proof,scope:evidenceScope,approved:true,synthetic:true,formal:false,epoch:state.epoch,eventId,expectedRevision:state.revision,
 cohortId:c.id,cohortRevision:c.revision,membershipKey:m.membershipKey,membershipRevision:m.membershipRevision,count:c.count,
 worldMs:clock.worldMs,sourceRef:step.sourceRef,complete:true,membershipVerified:true};
 if(step.action==='age')Object.assign(evidence,{source:'approved-isolated-authoritative-world-clock',
  clock:{epoch:state.epoch,revision:clock.worldVersion,worldMs:clock.worldMs,paused:false}});
 return {intent,evidence};
}

