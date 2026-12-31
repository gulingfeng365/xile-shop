// Closed field-response statistics, not a case archive or a legal consequence.
// The trusted host may stage this anonymous aggregate in its ORIGINAL
// world/receipt CAS batch. No DB schema, separate write, route or public grant.
import {existingWorld63,validWorld63} from './world63-boundary.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {publicSafetyStatisticsAuthority} from './world63-g10-public-safety-statistics.mjs';
import {policeHasFieldAssignment} from './legal.mjs';
import {column,row} from '../../site/city2d-region.js';
import {areaAt} from '../../site/city2d-atlas.js';
import {urbanFootprint} from '../../site/city2d-nation.js';
import {coreI,coreJ,national} from '../../site/city2d-grid.js';

export const publicSafetyClosureCommitAuthority=Symbol('trusted original receipt/CAS owner only');
const field='g10PublicSafetyClosed',schema='world63-g10-field-closure-summary-v1';
const enabled='owner-approved-receipt-cas-v1',bucketMs=300000;
const callBins=13,dispatchBins=6,dispatchLease=1800000,maxPeople=512,maxProofRows=4096;
const tokens=new WeakMap(),kindSet=new Set(['hazard','property','help']);
const nat=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const stamp=(v,min,max)=>nat(v,min)&&v<=max;
const key=v=>typeof v==='string'&&v.length>0&&v.trim()===v;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const cityValid=i=>nat(i)&&i<63;
const own=(v,k)=>object(v)&&Object.hasOwn(v,k);
const exactKeys=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>own(v,k));
const abort=code=>({ok:false,code});
const skip=code=>({ok:true,captured:false,code});
const scopesEqual=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a[0]===b[0]&&a[1]===b[1];
// This extension deliberately requires both explicit, durable fields. The
// legacy legalAction accepts inferred generation/null CID, but that is not a
// sufficiently verified historical subject or responding officer identity.
const identity=p=>nat(p?.generation,1)&&key(p?.cid)?[p.generation,p.cid]:null;
const peopleGet=(s,id)=>key(id)&&own(s.people,id)?s.people[id]:null;
const sameIdentity=(p,sc)=>scopesEqual(identity(p),sc);
function jurisdiction(at){
 if(!national||at?.room!=='street'||![at.x,at.y].every(Number.isSafeInteger))return null;
 const i=column(at.x),j=row(at.y);
 if(i===coreI&&j===coreJ)return 0;
 const city=areaAt(i,j)?.city??urbanFootprint(i,j)?.city;
 return cityValid(city)?city:null;
}
function epochVersion(epoch){
 if(epoch?.command!=='initial-national-world'||!nat(epoch.world_ms))return null;
 return epoch.request_id==='national-initial-world.formal.v1'?1:
  epoch.request_id==='national-initial-world.formal.v2'?2:null;
}
const sum=a=>a.reduce((n,x)=>n+x,0);
const binsValid=(a,n,total)=>Array.isArray(a)&&a.length===n&&a.every(x=>nat(x))&&sum(a)===total;
function validAggregate(h,epochAt,initialVersion,version){
 return exactKeys(h,['schema','epochAt','epochVersion','firstVersion','lastVersion','cities'])&&
 h.schema===schema&&h.epochAt===epochAt&&h.epochVersion===initialVersion&&
 stamp(h.firstVersion,initialVersion+1,version)&&stamp(h.lastVersion,h.firstVersion,version)&&
 object(h.cities)&&Object.keys(h.cities).length>0&&Object.entries(h.cities).every(([city,v])=>
 /^(?:[0-9]|[1-5][0-9]|6[0-2])$/.test(city)&&Array.isArray(v)&&v.length===3&&nat(v[0],1)&&
 binsValid(v[1],callBins,v[0])&&binsValid(v[2],dispatchBins,v[0]))&&
 nat(sum(Object.values(h.cities).map(x=>x[0])),1)&&sum(Object.values(h.cities).map(x=>x[0]))<=h.lastVersion-h.firstVersion+1;
}
const requestValid=r=>typeof r==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(r);
const commandValid=c=>object(c)&&c.type==='legal'&&c.op==='resolveCall'&&nat(c.number,1)&&requestValid(c.request);
const timeTuple=d=>[d.dispatchAt,d.until,d.departedAt,d.arrivedAt];
const sameTuple=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const callWitness=(p,q,d)=>JSON.stringify([
 identity(p),q?.number,q?.at,q?.kind,q?.subjectScope,
 [q?.location?.room,q?.location?.x,q?.location?.y],d?.actor,d?.actorScope,
 d?.dispatchAt,d?.until,d?.departedAt,d?.arrivedAt,d?.resolvedAt??null,d?.interruptedAt??null]);
const workWitness=p=>JSON.stringify([identity(p),p?.work?.policeDispatch?.caller,p?.work?.policeDispatch?.number,p?.work?.policeDispatch?.at]);
const dutyFields=p=>JSON.stringify([p?.firm,p?.role,p?.work?.last,p?.work?.elapsed,p?.work?.done,p?.work?.offSite]);
function previousPerson(previous,id){
 try{return JSON.parse(previous.get('people/'+id))}catch{return null}
}

// All receipt data are from the existing legal worker path. The request body
// did not bind the call's server number; its actor, timestamp and kind alone
// are not enough as a historical city/CID source. Require the COMMITTED
// retained call and matching dispatch chain, never backfill from receipts.
// A previously committed resolveCall in this same assignment window also
// invalidates capture, even if a subsequent reset reopened the state or the
// caller supplied a different request id. Never replay historical closures.
const proofSQL=`
 SELECT version,world_ms,
 CASE WHEN json_valid(command) THEN json_extract(command,'$.op') END AS op
 FROM society_receipts
 WHERE (actor=?1 OR actor=?2) AND version<=?3 AND version>?4 AND delta=0
 AND CASE WHEN json_valid(command) THEN
   json_extract(command,'$.type')='legal' AND
   json_extract(command,'$.request')=request_id AND (
     actor=?1 AND world_ms=?5 AND json_extract(command,'$.op')='call' AND json_extract(command,'$.kind')=?6
     OR actor=?2 AND json_extract(command,'$.number')=?7 AND (
       world_ms=?8 AND json_extract(command,'$.op')='dispatchCall'
       OR world_ms=?9 AND json_extract(command,'$.op')='departCall'
       OR world_ms=?10 AND json_extract(command,'$.op')='arriveCall'
       OR world_ms>=?10 AND world_ms<?11 AND json_extract(command,'$.op')='resolveCall'))
 ELSE 0 END
 ORDER BY version LIMIT 5`;
async function proof(db,caller,actor,q,d,version,epVersion){
 // The original receipt PK begins with actor, but has no relevant zero-delta
 // time/op index. Bound the scan BEFORE projecting JSON stage evidence. No
 // unbounded historical query on a high-activity formal account.
 const limits=await db.prepare(`SELECT
  (SELECT COUNT(*) FROM (SELECT 1 FROM society_receipts WHERE actor=?1 LIMIT ${maxProofRows+1})) a,
  (SELECT COUNT(*) FROM (SELECT 1 FROM society_receipts WHERE actor=?2 LIMIT ${maxProofRows+1})) b`)
  .bind(caller,actor).first();
 if(!nat(limits?.a)||!nat(limits?.b)||limits.a>maxProofRows||limits.b>maxProofRows)return false;
 const r=await db.prepare(proofSQL).bind(caller,actor,version,epVersion,q.at,q.kind,q.number,d.dispatchAt,d.departedAt,d.arrivedAt,d.until).all();
 const rows=r?.results;
 return r?.success===true&&Array.isArray(rows)&&rows.length===4&&
  rows.every((v,i)=>v.op===['call','dispatchCall','departCall','arriveCall'][i]&&
    v.world_ms===[q.at,d.dispatchAt,d.departedAt,d.arrivedAt][i]&&
    stamp(v.version,i?rows[i-1].version+1:epVersion+1,version));
}

// Call only after the original worker's replay check and authoritative
// walking presence lookup, immediately before the actual act() invocation.
// The token is in-memory, private, non-serializable and single-use.
export async function beginPublicSafetyClosure({env,state,actor,command,previousVersion,previous,spot,replay,paused}={},authority){
 if(authority!==publicSafetyClosureCommitAuthority||env?.[existingWorld63]!==true||
    env?.SOCIETY!=='enabled'||env?.WORLD63_G10_FIELD_CLOSURE_HISTORY!==enabled||
    replay!==false||paused!==false||!national||!commandValid(command))return null;
 try{
  const s=state,officer=peopleGet(s??{},actor),number=command.number;
 if(!s||s.format!==2||!nat(previousVersion,1)||previousVersion===Number.MAX_SAFE_INTEGER||
    !nat(s.now)||!nat(s.policeDeskSeq,number)||!identity(officer)||!validWorld63(s)||
    !policeHasFieldAssignment(s,actor))return null;
 const caller=officer.work?.policeDispatch?.caller,p=peopleGet(s,caller),q=p?.policeCall,d=q?.dispatch;
 if(caller===actor||!sameIdentity(p,q?.subjectScope)||!sameIdentity(officer,d?.actorScope)||
    d?.actor!==actor||q.number!==number||officer.work.policeDispatch.number!==number||
    !kindSet.has(q.kind)||!nat(q.at)||!stamp(d.dispatchAt,q.at,s.now)||
    !nat(d.until)||d.until-d.dispatchAt!==dispatchLease||s.now>=d.until||
    !stamp(d.departedAt,d.dispatchAt,s.now)||!stamp(d.arrivedAt,d.departedAt,s.now)||
    d.resolvedAt!=null||d.interruptedAt!=null)return null;
 const city=jurisdiction(q.location);
 if(city==null||officer.firm!==city*12+1||jurisdiction(spot)!==city||
    Math.hypot(spot.x-q.location.x,spot.y-q.location.y)>195)return null;
 // Existing legal review lookup assumes a unique number. Don't count a
 // corrupt duplicate, or unboundedly scan a future national player table.
 const ids=Object.keys(s.people);
 if(ids.length>maxPeople||ids.filter(id=>s.people[id]?.policeCall?.number===number).length!==1)return null;
 // readState().previous preserves the original committed entity raw JSON.
 const oldCaller=previousPerson(previous,caller),oldOfficer=previousPerson(previous,actor),
       retained=oldCaller?.policeCall,retainedDispatch=retained?.dispatch;
 const witness=callWitness(p,q,d),dutyWitness=workWitness(officer);
 if(!retainedDispatch||callWitness(oldCaller,retained,retainedDispatch)!==witness||
    workWitness(oldOfficer)!==dutyWitness)return null;
 const now=s.now,prior=s[field]===undefined?null:s[field],time=timeTuple(d);
 if(own(s,field)&&prior===null)return null;
 const priorJson=prior===null?null:JSON.stringify(prior),savedSubject=identity(p),savedOfficer=identity(officer),
       location=[q.location.room,q.location.x,q.location.y],kind=q.kind,callAt=q.at,
       commandJson=JSON.stringify(command),request=command.request,duty=dutyFields(officer),sequence=s.policeDeskSeq;
  const epoch=await readWorld63Epoch(env.XILE_DB),epVersion=epochVersion(epoch);
  if(epVersion==null||q.at<epoch.world_ms||previousVersion<epVersion||
     prior!==null&&!validAggregate(prior,epoch.world_ms,epVersion,previousVersion)||
     !await proof(env.XILE_DB,caller,actor,q,d,previousVersion,epVersion))return null;
  // Do not treat an old/known receipt as a new operation (the host also
  // checks this). Primary-key lookup only; no private history is exported.
  const duplicate=await env.XILE_DB.prepare('SELECT 1 AS present FROM society_receipts WHERE actor=? AND request_id=?')
   .bind(actor,command.request).first();
  if(duplicate||s.now!==now||JSON.stringify(s[field]??null)!==(priorJson??'null')||
     callWitness(peopleGet(s,caller),peopleGet(s,caller)?.policeCall,peopleGet(s,caller)?.policeCall?.dispatch)!==witness||
     workWitness(peopleGet(s,actor))!==dutyWitness||dutyFields(peopleGet(s,actor))!==duty||s.policeDeskSeq!==sequence||JSON.stringify(command)!==commandJson)return null;
  const token=Object.freeze({});
  tokens.set(token,{state:s,actor,caller,city,number,kind,callAt,savedSubject,savedOfficer,time,location,duty,sequence,
   now,epochAt:epoch.world_ms,epVersion,version:previousVersion+1,
   command:commandJson,request,prior:priorJson});
  return token;
 }catch{return null}
}

// The trusted host calls this AFTER act() returns without error and BEFORE
// constructing writeState() statements, with the exact pending receipt it
// will INSERT in its EXISTING db.batch. This is a staged result, not evidence
// of commit; a conflict discards the entire in-memory state and token.
export function stagePublicSafetyClosure(state,token,{pendingReceipt,posted,replay}={},authority){
 if(authority!==publicSafetyClosureCommitAuthority)return abort('forbidden');
 const c=tokens.get(token);
 if(!c)return skip('no-capture-token');
 tokens.delete(token);
 try{
 const r=pendingReceipt;
 if(state!==c.state||posted!==true||replay!==false||state.now!==c.now||state.policeDeskSeq!==c.sequence||
    !r||r.actor!==c.actor||r.request_id!==c.request||r.command!==c.command||
    r.delta!==0||r.version!==c.version||r.world_ms!==c.now)return skip('receipt-mismatch');
 const p=peopleGet(state,c.caller),officer=peopleGet(state,c.actor),q=p?.policeCall,d=q?.dispatch;
 if(!sameIdentity(p,c.savedSubject)||!sameIdentity(officer,c.savedOfficer)||!object(officer.work)||dutyFields(officer)!==c.duty||
    !scopesEqual(q?.subjectScope,c.savedSubject)||!scopesEqual(d?.actorScope,c.savedOfficer)||
    q.number!==c.number||q.at!==c.callAt||q.kind!==c.kind||d.actor!==c.actor||
    !sameTuple(timeTuple(d),c.time)||!sameTuple([q.location?.room,q.location?.x,q.location?.y],c.location)||
    d.resolvedAt!==c.now||d.interruptedAt!=null||officer.work?.policeDispatch!=null)return skip('closure-transition-unverified');
 const old=state[field];
 if(own(state,field)&&old==null)return skip('summary-conflict');
 if((old===undefined||old===null?null:JSON.stringify(old))!==c.prior||
    old!=null&&!validAggregate(old,c.epochAt,c.epVersion,c.version-1))return skip('summary-conflict');
 const h=old?JSON.parse(c.prior):{schema,epochAt:c.epochAt,epochVersion:c.epVersion,firstVersion:c.version,lastVersion:c.version,cities:{}};
 const v=h.cities[c.city]??=[0,Array(callBins).fill(0),Array(dispatchBins).fill(0)];
 const callBucket=Math.min(callBins-1,Math.floor((d.arrivedAt-q.at)/bucketMs)),
       dispatchBucket=Math.floor((d.arrivedAt-d.dispatchAt)/bucketMs);
 if(!nat(dispatchBucket)||dispatchBucket>=dispatchBins||!nat(callBucket)||v[0]===Number.MAX_SAFE_INTEGER)return skip('duration-or-count-invalid');
 v[0]++;v[1][callBucket]++;v[2][dispatchBucket]++;h.lastVersion=c.version;
 if(!validAggregate(h,c.epochAt,c.epVersion,c.version))return skip('summary-invalid');
 state[field]=h;
 return {ok:true,captured:true,staged:true};
 }catch{return skip('summary-stage-unavailable')}
}

const readSQL=`
 WITH epoch AS (
  SELECT version,world_ms,command FROM society_receipts WHERE actor='' AND delta=0 AND (
   (request_id='national-initial-world.formal.v1' AND version=1) OR
   (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1),
 raw AS (SELECT version,CASE WHEN json_valid(body) THEN body END body FROM society_world WHERE singleton=1)
 SELECT r.version AS version,e.version AS epochVersion,e.world_ms AS epochAt,
  json_extract(r.body,'$.now') AS gameMs,
  json_type(r.body,'$.g10PublicSafetyClosed') AS summaryType,json_extract(r.body,'$.g10PublicSafetyClosed') AS summary
 FROM raw r CROSS JOIN epoch e
 WHERE e.command='initial-national-world' AND r.version>=e.version
 AND json_type(r.body,'$.format')='integer' AND json_extract(r.body,'$.format')=2`;
const band=n=>n<5?null:{lower:Math.floor(n/5)*5,upper:Math.min(Number.MAX_SAFE_INTEGER,Math.floor(n/5)*5+4)};
function p50(buckets,count,overflow=false){
 if(count<5)return null;
 let remaining=Math.ceil(count/2);
 for(let i=0;i<buckets.length;i++)if((remaining-=buckets[i])<=0)
  return {lowerGameMinutes:i*5,upperExclusiveGameMinutes:overflow&&i===buckets.length-1?null:(i+1)*5};
 return null;
}
// Government service capability only. A front-end scope, a logged-in session
// or calling this function from a new open route does NOT grant this access.
export async function readCapturedPublicSafetyClosures(db,selection,authority){
 if(authority!==publicSafetyStatisticsAuthority)return abort('forbidden');
 if(!national||!exactKeys(selection,['city'])||selection.city!==null&&!cityValid(selection.city))return abort('invalid-area');
 try{
  const row=await db.prepare(readSQL).first();
  if(!row||!nat(row.version,1)||!nat(row.epochAt)||!nat(row.gameMs,row.epochAt))return abort('formal-world-unverified');
  if(![null,'object'].includes(row.summaryType)||![1,2].includes(row.epochVersion))return abort('source-unverified');
  const h=row.summary===null?null:JSON.parse(row.summary);
  if(h!==null&&!validAggregate(h,row.epochAt,row.epochVersion,row.version))return abort('source-unverified');
  let count=0,call=Array(callBins).fill(0),dispatch=Array(dispatchBins).fill(0);
  for(const [city,v] of Object.entries(h?.cities??{})){
   if(selection.city!==null&&Number(city)!==selection.city)continue;
   count+=v[0];call=call.map((x,i)=>x+v[1][i]);dispatch=dispatch.map((x,i)=>x+v[2][i]);
  }
  // Never a national crime rate, a complete historical case count, or even
  // coverage of ALL closed responses during rollout gaps. No exact counts,
  // per-case records, raw histogram, completion times or start/end IDs leave.
  return {ok:true,snapshot:{worldVersion:row.version},coverage:'captured-field-closures-only',coverageUnknown:true,
   fieldCompletedBand:band(count),response:{sampleBand:band(count),
    p50CallToArrival:p50(call,count,true),p50DispatchToArrival:p50(dispatch,count)},
   satisfaction:{status:'unknown',value:null,reason:'no-authorized-satisfaction-series'}};
 }catch{return abort('source-unavailable')}
}
