// Anonymous modeled education/experience, not a formal school, diploma,
// certificate, payroll or appointment authority. Explicit game assumptions.
import {approvedLifecycleEvidence,createPopulationLifecycle,planPopulationLifecycleTransition} from './world63-occupation-lifecycle.mjs';
import {eventFor,same,protectedClock} from './world63-occupation-lifecycle-batch-contract.mjs';
export const nationalEducationPolicy='synthetic-national-learning-v2';
export const approvedNationalEducationOwner=Symbol('isolated national learning owner');
export const educationAssumptions=Object.freeze({schoolStartAge:6,schoolCompletionAge:18,schoolCredentialYears:12,
 postsecondaryMinimumAge:22,postsecondaryTargetYears:16,vocationalMaximumAge:59,vocationalTargetYears:16,
 rotationalTrainingCohortPeriod:4,vocationalCohortStartsPerDistrict:4,modeledTrainingSeatsPerEducationJob:4,retirementAge:65,creditsPerCompletedYear:1,experiencePerCompletedEmployedYear:1});
const A=educationAssumptions,Y=365*86400000,bad=reason=>({ok:false,formal:false,synthetic:true,reason});
function phase(c,m){
 if(m.annualLearning?.track)return m.annualLearning.track;
 if(m.schooling?.state!=='enrolled')return null;
 if(m.schooling.mode==='part-time')return 'vocational';
 // Existing synthetic registry explicitly marks older students with >=12
 // years. School year/track cannot be fabricated for formal NPCs.
 return c.age>=19&&c.education>=12?'postsecondary':'school';
}
function stable(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
export function learningCensus(s){
 const counts={school:0,postsecondary:0,vocational:0,earlyChildren:0,education0to8:0,education9to11:0,education12to15:0,education16plus:0,experiencedWorkers5plus:0};
 const ms=new Map(s.metadata.map(m=>[m.cohortId,m]));
 for(const c of s.career.cohorts){
  const m=ms.get(c.id),track=phase(c,m);
  if(m.schooling?.state==='enrolled'&&track)counts[track]+=c.count;
  if(c.age<6)counts.earlyChildren+=c.count;
  counts[c.education<9?'education0to8':c.education<12?'education9to11':c.education<16?'education12to15':'education16plus']+=c.count;
  if(c.job&&c.experience>=5)counts.experiencedWorkers5plus+=c.count;
 }
 return {policy:nationalEducationPolicy,counts,formalCredentialsCreated:0,formalWorkersChanged:0};
}
// This operation admits only a complete district whose actual age pass has
// already been accepted for this same epoch/clock. All derived registries
// are clearly synthetic. One academic year cannot be awarded twice.
export function planNationalEducationYear(initial,clockInput,idx,authority){
 if(authority!==approvedNationalEducationOwner)return bad('national-learning-owner-required');
 try{
  const clock=protectedClock(clockInput,initial.epoch),year=clock?.worldVersion;
  if(initial.epoch!=='synthetic.pop.national.v2'||!clock||clock.worldMs!==year*Y||year<1||!Number.isSafeInteger(idx)||idx<0||idx>=296||
   initial.career.groups.length!==1||initial.career.retirementAge!==A.retirementAge||initial.career.workingAge!==18||
   !createPopulationLifecycle(initial.career,initial.metadata,approvedLifecycleEvidence).ok)return bad('invalid-learning-state-or-clock');
  let s=structuredClone(initial);const old=initial.career.groups[0],ids=s.career.cohorts.map(c=>c.id),receipts=[];
  const stats={schoolEnrolled:0,schoolCredits:0,graduates:0,laborEntry:0,retirees:0,trainingEnrolled:0,trainingCompleted:0,experienceCredits:0,schoolWithdrawals:0};
  let cs,ms;
  const index=()=>{cs=new Map(s.career.cohorts.map(c=>[c.id,c]));ms=new Map(s.metadata.map(m=>[m.cohortId,m]))};index();
  const select=id=>[cs.get(id),ms.get(id)];
  const touch=(c,m)=>{c.revision++;m.cohortRevision=c.revision;s.career.revision++;s.revision=s.career.revision};
  function act(c,action,proof){
   const {intent,evidence}=eventFor(s,{batchId:'education:'+year+':'+idx+':'+receipts.length},{cohortId:c.id,action,proof,
    sourceRef:'learn:'+year+':'+c.id+':'+action},0,clock);
   const p=planPopulationLifecycleTransition(s,intent,evidence,approvedLifecycleEvidence);
   if(!p.ok)throw Error(p.reason);s=p.next;index();receipts.push(p.receipt);
  }
  const schoolId=s.metadata.find(m=>m.schooling?.schoolId!==undefined)?.schooling.schoolId??900000+idx;
  // Transparent synthetic seat ceiling, not verified institution capacity.
  let trainingRoom=Math.max(0,old.jobs[5]*A.modeledTrainingSeatsPerEducationJob);
  const chosen=[];
  for(const c of s.career.cohorts.filter(c=>c.age>=18&&c.age<=A.vocationalMaximumAge&&c.education<A.vocationalTargetYears&&(c.job||c.status==='unemployed')&&stable(c.id)%A.rotationalTrainingCohortPeriod===year%A.rotationalTrainingCohortPeriod&&ms.get(c.id).schooling?.state!=='enrolled').sort((a,b)=>stable(year+':'+a.id)-stable(year+':'+b.id))){
   if(chosen.length>=A.vocationalCohortStartsPerDistrict)break;
   if(c.count<=trainingRoom){trainingRoom-=c.count;chosen.push(c.id)}
  }
  const selected=new Set(chosen);
  for(const id of ids){
   let [c,m]=select(id);const original=m.annualLearning;
   if(m.memberKeys!==null||m.clockRevision!==year||m.lastWorldMs!==clock.worldMs||original&&(!Number.isSafeInteger(original.lastYear)||original.lastYear>=year||original.policy!==nationalEducationPolicy))throw Error('age-pass-or-membership-replay');
   // Existing job persisted in isolated model during completed game year.
   // Never create certificates or claim real service attendance.
   if(c.job&&c.age>=19&&c.age<=65){c.experience++;stats.experienceCredits+=c.count;touch(c,m)}
   let track=phase(c,m);
   if(c.age>=A.retirementAge){
    if(m.schooling?.state==='enrolled'){m.schooling=null;track=null;stats.schoolWithdrawals+=c.count;touch(c,m)}
    if(c.job||['unemployed','otherInactive'].includes(c.status)){act(c,'retire',{source:'approved-synthetic-retirement-register',retirementConfirmed:true});stats.retirees+=c.count;[c,m]=select(id);}
   }else if(m.schooling?.state==='enrolled'){
    const target=track==='postsecondary'?A.postsecondaryTargetYears:track==='vocational'?Math.min(A.vocationalTargetYears,(original?.trainingStartLevel??c.education)+1):A.schoolCredentialYears;
    const minimumAge=track==='postsecondary'?A.postsecondaryMinimumAge:track==='school'?A.schoolCompletionAge:18;
    const credit=c.education<target?1:0;
    if(c.age>=minimumAge&&c.education+credit>=target){
     if(credit){act(c,'graduate',{source:'approved-synthetic-diploma-register',schoolId:m.schooling.schoolId,diplomaVerified:true,educationLevel:c.education+1});stats.schoolCredits+=c.count;[c,m]=select(id);}
     else{m.schooling={...m.schooling,state:'graduated',level:c.education};touch(c,m)}
     if(track==='vocational')stats.trainingCompleted+=c.count;else stats.graduates+=c.count;track=null;
    }else if(credit){c.education++;m.schooling.level=c.education;stats.schoolCredits+=c.count;touch(c,m)}
   }else if(c.status==='minor'&&c.age>=A.schoolStartAge&&c.age<A.schoolCompletionAge&&m.schooling===null){
    act(c,'enroll',{source:'approved-synthetic-school-register',schoolId,mode:'full-time',enrollmentConfirmed:true});stats.schoolEnrolled+=c.count;track='school';[c,m]=select(id);
   }else if(c.age>=18&&c.age<=A.vocationalMaximumAge&&c.education<A.vocationalTargetYears&&(c.job||c.status==='unemployed')&&selected.has(id)){
    const start=c.education;act(c,'enroll',{source:'approved-synthetic-school-register',schoolId,mode:'part-time',enrollmentConfirmed:true});stats.trainingEnrolled+=c.count;track='vocational';[c,m]=select(id);
    m.annualLearning={policy:nationalEducationPolicy,lastYear:year,track,trainingStartLevel:start};touch(c,m);
   }
   if(c.age>=18&&c.age<A.retirementAge&&(c.status==='minor'||c.status==='otherInactive'&&m.schooling?.state==='graduated')&&
      !(m.schooling?.state==='enrolled'&&m.schooling.mode==='full-time')){
    act(c,'enter',{source:'approved-synthetic-labor-eligibility-register',laborEntryConfirmed:true});stats.laborEntry+=c.count;[c,m]=select(id);
   }
   const trainingStartLevel=track==='vocational'?(m.annualLearning?.trainingStartLevel??c.education):null;
   m.annualLearning={policy:nationalEducationPolicy,lastYear:year,track,trainingStartLevel};touch(c,m);
  }
  const checked=createPopulationLifecycle(s.career,s.metadata,approvedLifecycleEvidence),g=s.career.groups[0];
  if(!checked.ok||g.population!==old.population||!same(g.pinned,old.pinned)||!same(g.jobs,old.jobs)||g.counts.unclassified!==old.counts.unclassified||
    s.career.cohorts.reduce((n,c)=>n+c.count,0)+Object.values(g.pinned).reduce((n,v)=>n+v,0)!==g.population)return bad('learning-population-invariant');
  return {ok:true,next:s,stats,receipts,education:learningCensus(s),formal:false,synthetic:true,paid:0,formalCredentialsCreated:0};
 }catch(e){return bad(e.message)}
}
