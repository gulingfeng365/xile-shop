// An isolated SQLite execution adapter, not a production roster writer.
// One district is the minimum atomic work unit; nationwide progress is resumable.
import {planCareerTransition} from './world63-career-mobility.mjs';
import {createHash} from 'node:crypto';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {approvedLifecycleEvidence,createPopulationLifecycle,planPopulationAgeChunk,planPopulationLifecycleTransition} from './world63-occupation-lifecycle.mjs';
import {eventFor,json,monotonic,nat,populationBatchScope,protectedClock,same,validDefinition} from './world63-occupation-lifecycle-batch-contract.mjs';

export const approvedNationalBatchOwner=Symbol('isolated synthetic national execution owner');
const tables=['nb_meta','nb_district','nb_command','nb_source','nb_pass'];
const fail=reason=>({ok:false,synthetic:true,formal:false,reason});
const digest=v=>createHash('sha256').update(json(v)).digest('hex');
function requireOwner(owner){if(owner!==approvedNationalBatchOwner)throw Error('isolated-national-owner-required')}
function validateSeed(seed){
 if(seed?.ok!==true||seed.schema!=='world63-pop-national-seed-v1'||seed.revision!==0||!nat(seed.worldMs)||
   !Array.isArray(seed.shards)||seed.shards.length!==296)throw Error('invalid-national-seed');
 const model=occupationCapacityPlan(),seen=new Set(),people=new Set(),members=new Set(),cohortIds=new Set(),owners=new Set();
 let total=0;
 for(const {city,districtId,state:s} of seed.shards){
  const g=s?.career?.groups?.[0],base=populationGroup(model,city,districtId),key=city+':'+districtId;
  if(!base||seen.has(key)||!g||s.synthetic!==true||s.formal!==false||s.epoch!==seed.epoch||s.revision!==0||
   s.career.groups.length!==1||g.city!==city||g.districtId!==districtId||g.population!==base.population||!same(g.jobs,base.jobs)||
   !same(s,createPopulationLifecycle(s.career,s.metadata,approvedLifecycleEvidence).state))throw Error('invalid-district-seed');
  seen.add(key);total+=g.population;
  const represented=Object.create(null);
  for(const c of s.career.cohorts){
   if(c.id.startsWith('national-market-split:')||cohortIds.has(c.id))throw Error('duplicate-national-cohort');cohortIds.add(c.id);
   represented[c.status]=(represented[c.status]??0)+c.count;
  }
  for(const m of s.metadata){
   if(members.has(m.membershipKey))throw Error('duplicate-national-membership');members.add(m.membershipKey);
   for(const p of m.memberKeys??[]){if(people.has(p))throw Error('duplicate-national-member');people.add(p)}
  }
  for(const e of s.career.employers){if(owners.has(e.id))throw Error('duplicate-national-employer');owners.add(e.id)}
  for(const k of Object.keys(base.counts))if(g.counts[k]!==g.pinned[k]+(represented[k]??0)||
   (k.startsWith('employed:')&&g.counts[k]!==base.counts[k]))throw Error('national-census-mismatch');
 }
 if(total!==25000000||seen.size!==296)throw Error('national-census-mismatch');
}
function isolated(db){return db.prepare("SELECT name,type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").all()
 .every(x=>x.type==='table'&&tables.includes(x.name))}
export function openNationalBatch({db,seed,readAuthoritativeClock},owner){
 requireOwner(owner);
 if(typeof readAuthoritativeClock!=='function'||!isolated(db))throw Error('isolated-store-and-clock-required');
 validateSeed(seed);
 const key=digest(seed.shards.map(s=>[s.city,s.districtId,digest(s.state)]).sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1])));
 const epoch=seed.epoch;
 db.exec('BEGIN IMMEDIATE');
 try{
  db.exec("CREATE TABLE IF NOT EXISTS nb_pass(id TEXT PRIMARY KEY, clock TEXT NOT NULL, district_index INTEGER NOT NULL, member_offset INTEGER NOT NULL, seen INTEGER NOT NULL);"+
   'CREATE TABLE IF NOT EXISTS nb_meta(id INTEGER PRIMARY KEY CHECK(id=1),epoch TEXT NOT NULL,seed_key TEXT NOT NULL,clock TEXT);'+
   'CREATE TABLE IF NOT EXISTS nb_district(city INTEGER NOT NULL,district TEXT NOT NULL,revision INTEGER NOT NULL,state TEXT NOT NULL,PRIMARY KEY(city,district));'+
   'CREATE TABLE IF NOT EXISTS nb_command(id TEXT PRIMARY KEY,command_key TEXT NOT NULL,receipt TEXT NOT NULL);'+
   'CREATE TABLE IF NOT EXISTS nb_source(ref TEXT PRIMARY KEY);');
  const prior=db.prepare('SELECT * FROM nb_meta WHERE id=1').get();
  if(prior){if(prior.epoch!==epoch||prior.seed_key!==key||db.prepare('SELECT COUNT(*) n FROM nb_district').get().n!==296)throw Error('existing-national-store-mismatch')}
  else{
   if(tables.slice(1).some(t=>db.prepare('SELECT count(*) n FROM '+t).get().n!==0))throw Error('dirty-national-store');
   db.prepare('INSERT INTO nb_meta VALUES(1,?,?,NULL)').run(epoch,key);
   const put=db.prepare('INSERT INTO nb_district VALUES(?,?,?,?)');
   for(const s of seed.shards)put.run(s.city,s.districtId,s.state.revision,JSON.stringify(s.state));
  }
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 const activePass=()=>!!db.prepare('SELECT 1 FROM nb_pass WHERE district_index BETWEEN 0 AND 295 LIMIT 1').get();
 const get=db.prepare('SELECT revision,state FROM nb_district WHERE city=? AND district=?');
 const read=(city,district,permit)=>{requireOwner(permit);if(!isolated(db))throw Error('not-isolated');const row=get.get(city,district);return row?JSON.parse(row.state):null};
 function commit(city,district,q,permit,pass=null){
  if(permit!==owner)return fail('isolated-national-owner-required');
  if(!nat(city)||typeof district!=='string'||q?.scope!==populationBatchScope||q?.events?.length>32||!validDefinition(q,epoch))return fail('invalid-command-or-chunk-limit');
  const commandKey=digest([city,district,q]);let result;
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!isolated(db))throw Error('not-isolated');
   const prev=db.prepare('SELECT command_key,receipt FROM nb_command WHERE id=?').get(q.batchId);
   if(prev){if(prev.command_key!==commandKey)throw Error('command-id-conflict');result={...JSON.parse(prev.receipt),replay:true}}
   else{
    if(!pass&&activePass())throw Error('prior-pass-incomplete');
    const row=get.get(city,district);if(!row||row.revision!==q.expectedRevision)throw Error('district-version-conflict');
    const last=JSON.parse(db.prepare('SELECT clock FROM nb_meta WHERE id=1').get().clock);
    const live=protectedClock(readAuthoritativeClock(),epoch),now=pass?.clock??live;
    if(!monotonic(live,now)||!monotonic(now,last))throw Error('protected-clock-unavailable-or-stale');
    if(q.events.some(e=>e.dueWorldMs>now.worldMs))throw Error('not-yet-due');
    let s=JSON.parse(row.state);const receipts=[];
    const source=db.prepare('INSERT OR IGNORE INTO nb_source VALUES(?)');
    if(q.events.every(x=>x.action==='age')&&new Set(q.events.map(x=>x.cohortId)).size===q.events.length){
     const es=q.events.map((step,i)=>eventFor({...s,revision:s.revision+i},q,step,i,now));
     if(es.some(e=>!e))throw Error('cohort-not-in-district');
     const p=planPopulationAgeChunk(s,es,approvedLifecycleEvidence);if(!p.ok)throw Error(p.reason);
     for(const ref of p.evidenceRefs)if(source.run(ref).changes!==1)throw Error('source-already-consumed');
     s=p.next;receipts.push(...p.receipts);
    }else for(const [i,step] of q.events.entries()){
     const e=eventFor(s,q,step,i,now);if(!e)throw Error('cohort-not-in-district');
     const p=planPopulationLifecycleTransition(s,e.intent,e.evidence,approvedLifecycleEvidence);
     if(!p.ok)throw Error(p.reason);
     for(const ref of p.evidenceRefs)if(source.run(ref).changes!==1)throw Error('source-already-consumed');
     s=p.next;receipts.push(p.receipt);
    }
    if(db.prepare('UPDATE nb_district SET revision=?,state=? WHERE city=? AND district=? AND revision=?').run(s.revision,JSON.stringify(s),city,district,row.revision).changes!==1)throw Error('district-version-conflict');
    result={ok:true,formal:false,synthetic:true,replay:false,city,district,revision:s.revision,clock:now,receipts,populationDelta:0,paid:0};
    db.prepare('INSERT INTO nb_command VALUES(?,?,?)').run(q.batchId,commandKey,JSON.stringify(result));
    db.prepare('UPDATE nb_meta SET clock=? WHERE id=1').run(JSON.stringify(now));
   }
   if(pass&&db.prepare('UPDATE nb_pass SET district_index=?,member_offset=?,seen=seen+? WHERE id=? AND district_index=? AND member_offset=?').run(
    pass.nextIndex,pass.nextOffset,q.events.length,pass.id,pass.idx,pass.offset).changes!==1)throw Error('pass-cursor-conflict');
   db.exec('COMMIT');return result;
  }catch(e){db.exec('ROLLBACK');return fail(e.message)}
 }
 // Drive a NATIONAL synthetic age tick without ever holding a national write lock
 // for its full duration. The per-chunk transaction records both effects and cursor.
 const districts=seed.shards.map(({city,districtId})=>({city,districtId}));
 function advanceAgePass(passId,budget,permit){
  if(permit!==owner)return fail('isolated-national-owner-required');
  if(typeof passId!=='string'||!/^year:[a-z0-9.-]{1,32}$/.test(passId)||!nat(budget,1,16)||!isolated(db))return fail('invalid-pass-or-budget');
  let applied=0;const cursor=()=>db.prepare('SELECT * FROM nb_pass WHERE id=?').get(passId);
  if(!cursor()){
   const now=protectedClock(readAuthoritativeClock(),epoch),last=JSON.parse(db.prepare('SELECT clock FROM nb_meta WHERE id=1').get().clock);
   if(!monotonic(now,last))return fail('protected-clock-unavailable-or-stale');
   if(activePass())return fail('prior-pass-incomplete');
   db.prepare('INSERT OR IGNORE INTO nb_pass SELECT ?,?,0,0,0 WHERE NOT EXISTS(SELECT 1 FROM nb_pass WHERE district_index BETWEEN 0 AND 295)').run(passId,JSON.stringify(now));
   if(!cursor())return fail('prior-pass-incomplete');
  }
  while(applied<budget){
   const pos=cursor();if(pos.district_index===districts.length)break;
   if(pos.district_index<0)return fail('aborted-pass');
   const d=districts[pos.district_index],state=read(d.city,d.districtId,owner),clock=JSON.parse(pos.clock);
   const ids=state.career.cohorts.slice(pos.member_offset,pos.member_offset+32).map(c=>c.id);
   if(!ids.length)return fail('invalid-district-checkpoint');
   const nextOffset=pos.member_offset+ids.length,nextDistrict=nextOffset===state.career.cohorts.length;
   const batchId='annual:'+passId+':'+pos.district_index+':'+pos.member_offset;
   const q={scope:populationBatchScope,epoch,batchId,expectedRevision:state.revision,events:ids.map(cohortId=>({
    cohortId,action:'age',dueWorldMs:clock.worldMs,proof:{},sourceRef:'annual:'+pos.district_index+':'+cohortId}))};
   const result=commit(d.city,d.districtId,q,owner,{id:passId,idx:pos.district_index,offset:pos.member_offset,
    nextIndex:pos.district_index+(nextDistrict?1:0),nextOffset:nextDistrict?0:nextOffset,clock});
   if(!result.ok)return {...result,district:d.districtId,completedCohorts:pos.seen};applied++;
  }
  const c=cursor();return {ok:true,synthetic:true,formal:false,complete:c.district_index===districts.length,processedChunks:applied,
   completedDistricts:c.district_index,completedCohorts:c.seen,clock:JSON.parse(c.clock),populationDelta:0,paid:0};
 }
 // This is modeled anonymous employment, NOT a register-confirmed hire. Only
 // unenumerated synthetic membership may be partitioned. Named cohorts must
 // use the existing confirmed job relay. No payroll or identity ledger exists here.
 function applyMarket(city,district,q,permit){
  if(permit!==owner)return fail('isolated-national-owner-required');
  if(!nat(city)||typeof district!=='string'||!q||Object.keys(q).length!==4||!/^market:[a-zA-Z0-9:.-]{1,80}$/.test(q.id)||
   typeof q.cohortId!=='string'||!nat(q.expectedRevision)||!nat(q.cohortRevision,1))return fail('invalid-market-intent');
  const id=q.id,key=digest([city,district,q]);
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!isolated(db))throw Error('not-isolated');
   const old=db.prepare('SELECT command_key,receipt FROM nb_command WHERE id=?').get(id);
   if(old){if(old.command_key!==key)throw Error('command-id-conflict');db.exec('ROLLBACK');return {...JSON.parse(old.receipt),replay:true}}
   if(activePass())throw Error('prior-pass-incomplete');
   const row=get.get(city,district);if(!row||row.revision!==q.expectedRevision)throw Error('district-version-conflict');
   const state=JSON.parse(row.state),m=state.metadata.find(x=>x.cohortId===q.cohortId);
   if(!m||m.memberKeys!==null||m.schooling?.state==='enrolled'&&m.schooling.mode==='full-time')throw Error('anonymous-market-ineligible');
   const now=protectedClock(readAuthoritativeClock(),epoch),prev=JSON.parse(db.prepare('SELECT clock FROM nb_meta WHERE id=1').get().clock);
   if(!monotonic(now,prev)||now.worldMs<m.lastWorldMs)throw Error('protected-clock-unavailable-or-stale');
   // Refuse to use a previous year's eligibility; age is advanced by the owner, not this offer.
   if(m.ageAnchor+Math.floor((now.worldMs-m.anchorWorldMs)/(365*86400000))!==state.career.cohorts.find(c=>c.id===m.cohortId).age)throw Error('age-tick-required');
   const plan=planCareerTransition(state.career,{epoch,expectedRevision:q.expectedRevision,cohortId:q.cohortId,cohortRevision:q.cohortRevision,action:'seek'});
   if(!plan.ok)throw Error(plan.reason);
   const r=plan.receipt,next=plan.next,src=next.cohorts.find(c=>c.id===m.cohortId);
   const derived=r.cohortId!==src.id?next.cohorts.find(c=>c.id===r.cohortId):null;
   if(derived){
    const newId='national-market-split:'+district+':'+next.revision;
    if(next.cohorts.some(c=>c.id===newId)||state.metadata.some(x=>x.membershipKey==='membership:'+newId))throw Error('partition-id-conflict');
    derived.id=newId;state.metadata.push({...structuredClone(m),cohortId:newId,count:derived.count,cohortRevision:derived.revision,
     membershipKey:'membership:'+newId,membershipRevision:1,lastWorldMs:now.worldMs});
    m.membershipRevision++;m.count=src.count;
   }
   m.cohortRevision=src.revision;m.lastWorldMs=now.worldMs;
   const checked=createPopulationLifecycle(next,state.metadata,approvedLifecycleEvidence);if(!checked.ok)throw Error('invalid-post-market-state');
   const g=next.groups[0],before=state.career.groups[0];
   if(g.population!==before.population||!same(g.jobs,before.jobs)||!same(g.pinned,before.pinned)||g.counts.unclassified!==before.counts.unclassified)throw Error('population-invariant');
   if(db.prepare('UPDATE nb_district SET revision=?,state=? WHERE city=? AND district=? AND revision=?').run(next.revision,JSON.stringify(checked.state),city,district,row.revision).changes!==1)throw Error('district-version-conflict');
   const receipt={ok:true,formal:false,synthetic:true,modeled:true,confirmedEmployment:false,replay:false,reason:r.reason,count:r.count,
    from:r.from,to:r.to,sourceCohort:src.id,resultCohort:derived?.id??src.id,employerId:r.employerId,roleKey:r.roleKey,
    wageOffer:r.wageOffer,currency:'联邦币',paid:0,formalWorkersChanged:0,populationDelta:0,revision:next.revision};
   db.prepare('INSERT INTO nb_command VALUES(?,?,?)').run(id,key,JSON.stringify(receipt));db.prepare('UPDATE nb_meta SET clock=? WHERE id=1').run(JSON.stringify(now));
   db.exec('COMMIT');return receipt;
  }catch(e){db.exec('ROLLBACK');return fail(e.message)}
 }
 function cancelPass(id,permit){
  requireOwner(permit);if(!isolated(db))throw Error('not-isolated');
  return {ok:db.prepare('UPDATE nb_pass SET district_index=-1 WHERE id=? AND district_index BETWEEN 0 AND 295').run(id).changes===1,
   note:'committed district work is retained'};
 }
 return {read,applyMarket,cancelPass,apply:(city,district,q,p)=>typeof q?.batchId==='string'&&/^(annual|market):/.test(q.batchId)?fail('reserved-pass-command'):commit(city,district,q,p),advanceAgePass};
}
