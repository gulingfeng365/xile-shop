import {nationalEducationPolicy,approvedNationalEducationOwner,planNationalEducationYear,learningCensus,educationAssumptions} from './world63-pop-national-education.mjs';
import {planAnonymousNationalMarket} from './world63-pop-national-market.mjs';
import {buildNationalPopulationSeed,approvedNationalPopulationSeed} from './world63-pop-national-seed.mjs';
import {approvedLifecycleEvidence,planPopulationAgeChunk,planPopulationLifecycleTransition,createPopulationLifecycle} from './world63-occupation-lifecycle.mjs';
import {eventFor,populationBatchClockScope,same} from './world63-occupation-lifecycle-batch-contract.mjs';
export const nationalPilot='world63-national-pop-v1',epoch='synthetic.pop.national.v2',yearMs=365*86400000;
export const bootstrapPermit=Symbol('dedicated synthetic national D1 bootstrap'),ownerPermit=Symbol('isolated national D1 operator');
const clean="NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('nb_meta','nb_district','nb_event','_cf_kv','_cf_metadata'))";
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const bad=reason=>({ok:false,formal:false,synthetic:true,reason});
const summary=s=>({population:s.career.groups[0].population,counts:s.career.groups[0].counts,cohorts:s.career.cohorts.length});
const configOK=c=>c?.pilot===nationalPilot&&c.epoch===epoch&&c.enabled==='isolated-national-pop-v1';
export function prepareNationalD1Seed(permit){
 if(permit!==bootstrapPermit)throw Error('bootstrap-required');
 const seed=buildNationalPopulationSeed({epoch,anchorWorldMs:0},approvedNationalPopulationSeed);
 if(!seed.ok)throw Error(seed.reason);
 return seed;
}
export async function initializeNationalD1(db,config,p){
 if(p!==bootstrapPermit||!configOK(config))return bad('bootstrap-not-authorized');
 try{
  const seed=prepareNationalD1Seed(p);
  if(!await db.prepare('SELECT 1 ok WHERE '+clean).first())return bad('not-dedicated');
  // For local fixtures only; deployment uses the offline chunked SQL generator.
  await db.prepare('INSERT INTO nb_meta VALUES(1,?,?,0,0,0,296,?)').bind(nationalPilot,epoch,JSON.stringify(seed.manifest)).run();
  for(let i=0;i<296;i+=8)await db.batch(seed.shards.slice(i,i+8).map((d,j)=>db.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)').bind(i+j,d.city,d.districtId,0,0,JSON.stringify(d.state),JSON.stringify(summary(d.state)))));
  await db.prepare('UPDATE nb_meta SET ready=1 WHERE (SELECT count(*) FROM nb_district)=296 AND '+clean).run();return {ok:true,synthetic:true,formal:false,manifest:seed.manifest};
 }catch{return bad('seed-incomplete-or-existing')}
}
export function processNationalDistrict(s,year,idx,policy='legacy-v1'){
 const old=s.career.groups[0],clock={scope:populationBatchClockScope,epochId:epoch,synthetic:true,formal:false,paused:false,worldVersion:year,worldMs:year*yearMs,motionMs:year*yearMs},receipts=[];
 const ids=s.career.cohorts.map(c=>c.id);
 for(let i=0;i<ids.length;i+=32){
  const q={batchId:'annual:'+year+':'+idx+':'+i};
  const events=ids.slice(i,i+32).map((cohortId,j)=>eventFor({...s,revision:s.revision+j},q,{cohortId,action:'age',proof:{},sourceRef:'clock'},j,clock));
  const r=planPopulationAgeChunk(s,events,approvedLifecycleEvidence);if(!r.ok)throw Error(r.reason);s=r.next;receipts.push(...r.receipts);
 }
 let graduates=0,laborEntry=0,retirees=0,learning=null;
 if(policy===nationalEducationPolicy){const q=planNationalEducationYear(s,clock,idx,approvedNationalEducationOwner);if(!q.ok)throw Error(q.reason);s=q.next;learning=q.stats;({graduates,laborEntry,retirees}=learning);receipts.push(...q.receipts);}
 else if(policy==='legacy-v1'){
 function act(c,action,proof){
  const {intent,evidence}=eventFor(s,{batchId:'year:'+year+':'+idx+':'+receipts.length},{cohortId:c.id,action,proof,sourceRef:'national-year:'+year+':'+c.id+':'+action},0,clock);
  const p=planPopulationLifecycleTransition(s,intent,evidence,approvedLifecycleEvidence);if(!p.ok)throw Error(p.reason);s=p.next;receipts.push(p.receipt);
 }
 // Explicit hypothetical school/retirement register for anonymous synthetic
 // cohorts, not real schools, named workers or receipt-based NPC employment.
 for(const id of ids){
  let c=s.career.cohorts.find(c=>c.id===id),m=s.metadata.find(m=>m.cohortId===id);
  if(m.memberKeys!==null)throw Error('named-membership-not-admitted');
  if(m.schooling?.state==='enrolled'&&c.age>=19&&c.age<65){
   act(c,'graduate',{source:'approved-synthetic-diploma-register',schoolId:m.schooling.schoolId,diplomaVerified:true,educationLevel:Math.min(20,c.education+2)});
   graduates+=c.count;c=s.career.cohorts.find(c=>c.id===id);m=s.metadata.find(m=>m.cohortId===id);
  }
  if(c.age>=18&&c.age<65&&['minor','otherInactive'].includes(c.status)&&m.schooling?.state==='graduated'){
   act(c,'enter',{source:'approved-synthetic-labor-eligibility-register',laborEntryConfirmed:true});laborEntry+=c.count;
  }else if(c.age>=65&&(c.job||['unemployed','otherInactive'].includes(c.status))){
   act(c,'retire',{source:'approved-synthetic-retirement-register',retirementConfirmed:true});retirees+=c.count;
  }
 }
 }else throw Error('unknown-national-policy');
 let modeledHires=0,modeledTransfers=0,marketSplits=0;
 // Bounded, fair round-robin across anonymous cohorts seeking work; no
 // forced moves. Reuse #525's actual market decision & split contract.
 const seekers=s.career.cohorts.filter(c=>c.status==='unemployed'||(c.job&&c.age<65));
 const candidates=seekers.filter(c=>year%2===1?c.status==='unemployed':!!c.job),selected=candidates.length?candidates[(year-1)%candidates.length]:null;
 if(selected){
  const q=planAnonymousNationalMarket(s,selected.id,selected.revision,clock.worldMs);
  if(q.ok){s=q.next;const r=q.receipt;receipts.push(r);if(r.reason==='hire')modeledHires+=r.count;else if(r.to!==r.from)modeledTransfers+=r.count;if(r.sourceCohort!==r.resultCohort)marketSplits++}
  else if(q.reason!=='no-eligible-improving-vacancy'&&q.reason!=='anonymous-market-ineligible')throw Error(q.reason);
 }
 const g=s.career.groups[0];
 if(g.population!==old.population||!same(g.pinned,old.pinned)||!same(g.jobs,old.jobs)||g.counts.unclassified!==old.counts.unclassified)throw Error('population-invariant');
 return {state:s,project:{...summary(s),...(learning?{education:learningCensus(s)}:{})},receipt:{educationPolicy:policy,ageCohorts:ids.length,graduates,laborEntry,retirees,...(learning?{learning}:{}),modeledHires,modeledTransfers,marketSplits,eventCount:receipts.length,formalWorkersChanged:0,paid:0,populationDelta:0}};
}
export function openNationalD1(db,config,p){
 if(p!==ownerPermit||!configOK(config)||!db?.prepare||!db?.batch)return null;
 const head=()=>db.prepare("SELECT * FROM nb_meta WHERE id=1 AND ready=1 AND pilot=? AND epoch=? AND "+clean).bind(nationalPilot,epoch).first();
 const dto=async h=>{
  const row=await db.prepare("SELECT count(*) districtCount,sum(json_extract(summary,'$.population')) population,sum(json_extract(summary,'$.cohorts')) cohorts FROM nb_district").first();
  if(row.districtCount!==296||row.population!==25000000)throw Error('national-census-mismatch');
  const keys=['minor','retired','unemployed','otherInactive','unclassified',...Array.from({length:12},(_,i)=>'employed:'+i)];
  const counts=await db.prepare('SELECT j.key k,sum(j.value) n FROM nb_district d,json_each(json_extract(d.summary,\'$.counts\')) j GROUP BY j.key').all();
  const c=Object.fromEntries(counts.results.map(x=>[x.k,x.n]));
  if(keys.some(k=>!nat(c[k]))||keys.reduce((n,k)=>n+c[k],0)!==row.population)throw Error('national-census-mismatch');
  const eduRows=await db.prepare("SELECT j.key k,sum(j.value) n FROM nb_district d,json_each(json_extract(d.summary,'$.education.counts')) j WHERE d.year=? AND json_extract(d.summary,'$.education.policy')=? GROUP BY j.key").bind(h.year,nationalEducationPolicy).all();
  const coverage=await db.prepare("SELECT count(*) n FROM nb_district WHERE year=? AND json_extract(summary,'$.education.policy')=?").bind(h.year,nationalEducationPolicy).first();
  const education={policy:nationalEducationPolicy,year:h.year,coverageDistricts:coverage.n,totalDistricts:296,complete:coverage.n===296,counts:coverage.n?Object.fromEntries(eduRows.results.map(r=>[r.k,r.n])):null,assumptions:educationAssumptions,formalCredentialsCreated:0};
  const after=await head();if(after?.revision!==h.revision)throw Error('snapshot-changed');
  return {ok:true,synthetic:true,formal:false,revision:h.revision,year:h.year,worldMs:h.year*yearMs,completedDistricts:h.cursor,totalDistricts:296,population:row.population,cohorts:row.cohorts,counts:c,education,complete:h.cursor===296,formalWorkersChanged:0,paid:0};
 };
 async function read(p){if(p!==ownerPermit)return bad('unauthorized');try{const h=await head();return h?await dto(h):bad('not-ready')}catch(e){return bad('read-unavailable:'+e.message.slice(0,80))}}
 async function apply(q,p){
  if(p!==ownerPermit||!q||Object.keys(q).length!==3||!['start','step'].includes(q.op)||!nat(q.expectedRevision)||typeof q.id!=='string'||!/^[-A-Za-z0-9_.:]{1,72}$/.test(q.id))return bad('invalid-command');
  try{
   const h=await head();if(!h)return bad('not-ready');
   const prior=await db.prepare('SELECT kind,expected,receipt FROM nb_event WHERE id=?').bind(q.id).first();
   if(prior)return prior.kind===q.op&&prior.expected===q.expectedRevision?{ok:true,replay:true,synthetic:true,formal:false,receipt:JSON.parse(prior.receipt)}:bad('request-id-conflict');
   if(h.revision!==q.expectedRevision)return bad('revision-conflict');
   let body={},project={},receipt={year:h.year+1,completedDistricts:0,ageCohorts:0,educationPolicy:nationalEducationPolicy};let r=-1;
   if(q.op==='start'){if(h.cursor!==296||h.year>=20)return bad('prior-pass-pending-or-limit')}
   else{
    if(h.cursor>=296)return bad('no-pending-pass');
    const d=await db.prepare('SELECT * FROM nb_district WHERE idx=? AND year=?').bind(h.cursor,h.year-1).first();if(!d)return bad('district-conflict');
    const s=JSON.parse(d.state);if(s.revision!==d.revision||s.epoch!==epoch||!createPopulationLifecycle(s.career,s.metadata,approvedLifecycleEvidence).ok)return bad('invalid-shard-state');
    const start=await db.prepare("SELECT receipt FROM nb_event WHERE kind='start' AND old_year=?").bind(h.year-1).first();
    if(!start)return bad('annual-start-receipt-required');
    const policy=JSON.parse(start.receipt).educationPolicy??'legacy-v1';
    const e=processNationalDistrict(s,h.year,h.cursor,policy);body=e.state;project=e.project;r=d.revision;receipt={...e.receipt,city:d.city,district:d.district,year:h.year,completedDistricts:h.cursor+1};
   }
   receipt.revision=h.revision+1;
   // One SQL statement + triggers is one Cloudflare D1 write transaction.
   // Racing requests conflict on the head revision before any effect.
   await db.prepare('INSERT INTO nb_event VALUES(?,?,?,?,?,?,?,?,?)').bind(q.id,h.revision,q.op,h.year,h.cursor,r,JSON.stringify(body),JSON.stringify(project),JSON.stringify(receipt)).run();
   return {ok:true,synthetic:true,formal:false,replay:false,receipt};
  }catch(e){return bad('cas-or-plan-refused:'+e.message.slice(0,90))}
 }
 return {read,apply};
}
