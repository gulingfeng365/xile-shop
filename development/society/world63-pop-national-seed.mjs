// Pure, deterministic NATIONAL SIMULATION SEED. No formal identities, I/O or activation.
import {occupationCapacityPlan,populationGroup,occupationScope,occupationRole} from './world63-occupation-roster.mjs';
import {careerScope} from './world63-career-mobility.mjs';
import {approvedLifecycleEvidence,createPopulationLifecycle} from './world63-occupation-lifecycle.mjs';
export const approvedNationalPopulationSeed=Symbol('explicit isolated national synthetic seed');
export const nationalSeedSchema='world63-pop-national-seed-v1';
const defaultEpoch='synthetic.pop.national.v2',baseRoles=['base:0','base:1','base:2','base:3','base:4'];
const policyVersion='demographic-and-role-simulation-assumptions-v1';
const defaultWeights=[35,25,20,15,5];
// These are transparent GAME DESIGN assumptions, not measured demographics.
// Allocate only people whose baseline labor category is unknown; retain all
// model employment exactly, including district and industry totals.
const residualProfiles=[
 {id:'children-young',status:'minor',weight:19,age:4,education:0},
 {id:'children-school',status:'minor',weight:18,age:12,education:6,school:true},
 {id:'children-senior',status:'minor',weight:8,age:17,education:10,school:true},
 {id:'students-adult',status:'otherInactive',weight:10,age:20,education:12,school:true},
 {id:'inactive-adult',status:'otherInactive',weight:10,age:39,education:10},
 {id:'seeking-young',status:'unemployed',weight:6,age:23,education:12},
 {id:'seeking-mid',status:'unemployed',weight:4,age:44,education:10},
 {id:'retired-early',status:'retired',weight:15,age:68,education:10},
 {id:'retired-older',status:'retired',weight:10,age:78,education:8}
];
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const reject=reason=>({ok:false,schema:nationalSeedSchema,synthetic:true,formal:false,reason});
const keys=['minor','retired','unemployed','otherInactive','unclassified',...Array.from({length:12},(_,n)=>'employed:'+n)];
const sum=a=>a.reduce((x,y)=>x+y,0);
function allocate(n,weights){
 // Hamilton largest remainder; never round away population. Stable tie order.
 const d=sum(weights),r=weights.map((w,i)=>({i,count:Math.floor(n*w/d),rem:(n*w)%d}));
 const left=n-sum(r.map(x=>x.count));
 r.sort((a,b)=>b.rem-a.rem||a.i-b.i);for(let i=0;i<left;i++)r[i].count++;
 return r.sort((a,b)=>a.i-b.i).map(x=>x.count);
}
function rolesFor(sector,configuration){
 const supplied=configuration?.[sector];
 const weights=supplied?.baseWeights??defaultWeights;
 if(!Array.isArray(weights)||weights.length!==5||weights.some(x=>!int(x,0,10000))||sum(weights)===0)throw Error('invalid-role-weights');
 const extra=supplied?.extras??[];
 if(!Array.isArray(extra)||extra.length>5||extra.some(x=>!x||x.proposed!==true||x.sector!==sector||typeof x.key!=='string'||!/^extra:[a-z0-9-]{1,48}$/.test(x.key)||typeof x.title!=='string'||!x.title||x.title.length>80||typeof x.duty!=='string'||!x.duty||x.duty.length>80||!int(x.weight,1,10000)||!int(x.wagePerShift,1,10000)||!int(x.minEducation,0,20)||!int(x.minExperience,0,30)))throw Error('invalid-extra-role');
 const definitions=extra.map(({key,title,duty})=>({key,sector,proposed:true,title,duty}));
 const rows=[...baseRoles.map((key,index)=>({key,weight:weights[index],rank:index,minEducation:[9,10,12,13,15][index],minExperience:occupationRole({sector},key).requires,wage:occupationRole({sector},key).modeledPay})),
 ...extra.map(x=>({key:x.key,weight:x.weight,rank:1,minEducation:x.minEducation,minExperience:x.minExperience,wage:x.wagePerShift}))];
 if(new Set(rows.map(x=>x.key)).size!==rows.length)throw Error('duplicate-extra-role');
 return {rows,definitions};
}
export function buildNationalPopulationSeed(options={},authority){
 if(authority!==approvedNationalPopulationSeed)return reject('explicit-isolated-authority-required');
 const {epoch=defaultEpoch,anchorWorldMs=0,roleConfiguration={}}=options;
 if(typeof epoch!=='string'||!/^synthetic\.[a-z0-9.-]{1,90}$/.test(epoch)||!int(anchorWorldMs)||!roleConfiguration||typeof roleConfiguration!=='object'||Array.isArray(roleConfiguration)||Object.keys(roleConfiguration).some(k=>!/^([0-9]|1[01])$/.test(k)))return reject('invalid-options');
 try{
  const plan=occupationCapacityPlan();
  if(plan.cities.length!==63||plan.totalPopulation!==25000000)return reject('unexpected-source-census');
  const rolePlans=Array.from({length:12},(_,i)=>rolesFor(i,roleConfiguration));
  const shards=[],sourceCounts=Object.fromEntries(keys.map(k=>[k,0])),simCounts={...sourceCounts},jobs=Array(12).fill(0);
  let cohortCount=0,syntheticEmployers=0,maxPerShard=0,maxShardBytes=0,modelResidualUnknown=0;
  const catalog=rolePlans.flatMap(p=>p.definitions);
  for(const city of plan.cities)for(const d of city.occupations[0].districts){
   const c=city.city,base=populationGroup(plan,c,d.id);
   if(!base)return reject('source-district-unavailable');
   const residual=base.counts.unclassified,rc=Object.fromEntries(keys.slice(0,5).map(k=>[k,0])),counts=allocate(residual,residualProfiles.map(p=>p.weight));
   for(const [i,p] of residualProfiles.entries())rc[p.status]+=counts[i];
   const g=populationGroup(plan,c,d.id,rc);
   if(!g)return reject('residual-allocation-invalid');
   g.pinned=Object.fromEntries(keys.map(k=>[k,0])); // No actual identity or roster admitted.
   const cohorts=[],metadata=[],employers=[],prefix='national:'+d.id+':';
   const add=(id,n,p,job=null)=>{if(!n)return;
    const key=prefix+id,co={id:key,revision:1,city:c,districtId:d.id,count:n,status:p.status,age:p.age,education:p.education,experience:p.experience??0,minWage:p.minWage??0,certificates:[],preferences:Array(12).fill(0),job};
    cohorts.push(co);
    metadata.push({source:'approved-synthetic-cohort-membership',verified:true,cohortId:key,cohortRevision:1,count:n,membershipKey:'membership:'+key,membershipRevision:1,memberKeys:null,
      ageAnchor:p.age,anchorWorldMs,lastWorldMs:anchorWorldMs,clockRevision:0,
      // A designated fictional register key, not a real school/identity.
      schooling:p.school?{state:'enrolled',schoolId:900000+shards.length,mode:'full-time',level:p.education}:null});
   };
   for(const [i,p] of residualProfiles.entries())add(p.id,counts[i],p);
   for(let sector=0;sector<12;sector++){
    const {rows}=rolePlans[sector],status='employed:'+sector,filled=g.counts[status],vacant=g.jobs[sector]-filled,w=rows.map(p=>p.weight),
      roleFilled=allocate(filled,w),roleVacant=allocate(vacant,w),employerId=prefix+'sector:'+sector;
    const employer={scope:occupationScope,kind:'employer',id:employerId,existing:true,open:true,city:c,districtId:d.id,sector,revision:1,currency:'联邦币',
      capacity:g.jobs[sector],availableVacancies:vacant,approvedRoles:rows.map(r=>r.key),wageOffers:{},careerRoles:{}};
    for(const [j,role] of rows.entries()){
      employer.wageOffers[role.key]=role.wage;
      employer.careerRoles[role.key]={minAge:18,minEducation:role.minEducation,minExperience:role.minExperience,rank:role.rank,openings:roleVacant[j],capacity:roleFilled[j]+roleVacant[j],certificates:[]};
      // Distinct ages and education levels for each role: younger entrants
      // and experienced workers (some close to retirement), bounded cohorts.
      const share=allocate(roleFilled[j],[60,40]);
      for(const [k,n] of share.entries()){
       const age=k===0?Math.max(24+(j+c)%7,18+role.minExperience):56+(j+c)%8;
       add('worker:'+sector+':'+role.key+':'+k,n,{status,age,education:role.minEducation,experience:age-18,minWage:role.wage},{employerId,roleKey:role.key,wage:role.wage});
      }
    }
    employers.push(employer);jobs[sector]+=g.jobs[sector];
   }
   const career={scope:careerScope,formal:false,epoch,revision:0,workingAge:18,retirementAge:65,groups:[g],cohorts,employers,roleCatalog:catalog};
   const valid=createPopulationLifecycle(career,metadata,approvedLifecycleEvidence);
   if(!valid.ok)return reject('lifecycle-rejected-district:'+d.id);
   const state=valid.state,bytes=new TextEncoder().encode(JSON.stringify(state)).length;if(bytes>900000)return reject('district-too-large');
   shards.push({city:c,districtId:d.id,state});
   for(const k of keys){sourceCounts[k]+=base.counts[k];simCounts[k]+=g.counts[k]}
   modelResidualUnknown+=residual;cohortCount+=cohorts.length;syntheticEmployers+=employers.length;
   maxPerShard=Math.max(maxPerShard,cohorts.length);maxShardBytes=Math.max(maxShardBytes,bytes);
  }
  if(shards.length!==296||new Set(shards.map(s=>s.districtId)).size!==296||sum(Object.values(simCounts))!==25000000||sum(jobs)!==plan.modeledJobs||keys.slice(5).some(k=>simCounts[k]!==sourceCounts[k]))return reject('national-conservation-failed');
  return {ok:true,schema:nationalSeedSchema,epoch,revision:0,worldMs:anchorWorldMs,manifest:{synthetic:true,formal:false,policyVersion,cities:63,districts:296,population:25000000,industries:12,modeledJobs:plan.modeledJobs,modeledWorkers:plan.modeledWorkers,
   sourceCounts,simulatedCounts:simCounts,modelResidualUnknown,sourceUnknownUnchanged:true,modelJobCounts:jobs,
   inferredAgesAndEducation:true,cohortMembership:'anonymous-synthetic-only',formalWorkersChanged:0,formalIdentitiesCreated:0,
   employerAuthority:'synthetic-capacity-ledger-only',syntheticEmployers,cohortCount,maxPerShard,maxShardBytes,
   rolePolicy:rolePlans.map((x,sector)=>({sector,roles:x.rows.map(r=>({key:r.key,weight:r.weight,rank:r.rank,minEducation:r.minEducation,minExperience:r.minExperience,wagePerShift:r.wage}))})),
   residualPolicy:residualProfiles.map(p=>({...p}))},shards};
 }catch(e){return reject('seed-construction-failed:'+String(e.message).slice(0,120))}
}
