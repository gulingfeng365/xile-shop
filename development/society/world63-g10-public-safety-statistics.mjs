// Government-internal, read-only candidate. Does not add a route or grant a role.
// Source: formal v2 committed world + existing policeCall and police duty state.
// No ledger, writes, NPC creation, scene history, or individual result leaves this file.
import {shiftMs} from '../../site/city2d-jobs.js';
import {areaAt} from '../../site/city2d-atlas.js';
import {urbanFootprint} from '../../site/city2d-nation.js';
import {coreI,coreJ,national,streetRow} from '../../site/city2d-grid.js';

export const publicSafetyStatisticsAuthority=Symbol('verified government aggregate reader only');
const schema='world63-public-safety-statistics-v1';
const cityCount=63,peopleLimit=512;
const reviewLease=180000,dutyFreshness=600000,dispatchLease=1800000;
const bandSize=5,responseBandMinutes=5;
const callKinds=new Set(['hazard','property','help']);
const custodyStages=new Set(['custody','criminalHold','sentence']);
const categories=['awaitingReview','underReview','deskReviewCompleted','dispatchAssigned','departed','arrived','fieldCompleted','needsReassignment','unverifiedProgress'];
const nat=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const stamp=(v,min,max)=>nat(v,min)&&v<=max;
const key=v=>typeof v==='string'&&v.length>0&&v.trim()===v;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(v,k)=>object(v)&&Object.hasOwn(v,k);
const reject=code=>({ok:false,code});
const cityValid=i=>nat(i)&&i<cityCount;
const parse=v=>{try{return JSON.parse(v)}catch{return null}};
const opt=(v,min,max)=>v==null||stamp(v,min,max);
const identity=v=>nat(v?.generation??1,1)&&(v?.cid==null||key(v.cid))
 ?[v?.generation??1,v?.cid??null]:null;
const scopeValid=v=>Array.isArray(v)&&v.length===2&&nat(v[0],1)&&(v[1]===null||key(v[1]));
const sameIdentity=(p,scope)=>{
 if(!p||!scopeValid(scope))return false;
 const i=identity(p);
 return !!i&&i[0]===scope[0]&&i[1]===scope[1];
};

// Match legal.mjs deskCity (not nearest-city inference). Only game-world
// jurisdictions resolved by the same authored district/continuous footprint.
function reportCity(at){
 if(!national||at?.room!=='street'||!Number.isSafeInteger(at.x)||!Number.isSafeInteger(at.y))return null;
 // Same 840-unit tile width and canonical row as region.column / region.row.
 const i=Math.floor(at.x/840),j=streetRow(at.y);
 if(i===coreI&&j===coreJ)return 0;
 const city=areaAt(i,j)?.city??urbanFootprint(i,j)?.city;
 return cityValid(city)?city:null;
}

// SQL projection is deliberately allow-listed before JS. Keep real JSON
// booleans (->), and do not read privatePoliceService, witnesses, full work,
// dispatch histories, return receipts, trace, departure vector, or account tables.
const keys=(doc,fs)=>fs.flatMap(k=>["'"+k+"'",doc+"->'$."+k+"'"]).join(',');
const json=(doc,fs)=>'json_object('+keys(doc,fs)+')';
const maybe=(doc,path,fields)=>`CASE WHEN json_type(${doc},'${path}')='object'
 THEN ${json(`(${doc}->'${path}')`,fields)} WHEN json_type(${doc},'${path}') IS NOT NULL
 AND json_type(${doc},'${path}')<>'null' THEN json('false') END`;
const dispatch=maybe('body','$.policeCall.dispatch',['actor','actorScope','dispatchAt','until','departedAt','arrivedAt','resolvedAt','interruptedAt']);
const review=maybe('body','$.policeCall.review',['actor','at','until','finishedAt']);
const location=maybe('body','$.policeCall.location',['room','x','y']);
const call=`CASE WHEN json_type(body,'$.policeCall')='object' THEN json_object(
 ${keys("(body->'$.policeCall')",['number','at','kind','subjectScope'])},
 'location',${location},'review',${review},'dispatch',${dispatch}) END`;
const work=`CASE WHEN json_type(body,'$.work')='object' THEN json_object(
 ${keys("(body->'$.work')",['done','elapsed','last','offSite'])},
 'dispatchRef',${maybe('body','$.work.policeDispatch',['caller','number','at'])}) END`;

const snapshotSQL=`
WITH RECURSIVE
 city(i) AS (VALUES(0) UNION ALL SELECT i+1 FROM city WHERE i<${cityCount-1}),
 epoch AS (
   SELECT request_id,command,version,world_ms FROM society_receipts
   WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
      OR (request_id='national-initial-world.formal.v2' AND version=2))
   ORDER BY version DESC LIMIT 1
 ),
 raw_head AS (
   SELECT version, CASE WHEN json_valid(body) THEN body END body FROM society_world WHERE singleton=1
 ),
 head AS (
   SELECT r.version wv,json_extract(r.body,'$.now') wm,
          json_extract(r.body,'$.policeDeskSeq') sequence,e.world_ms epochAt
   FROM raw_head r CROSS JOIN epoch e
   WHERE json_type(r.body,'$.format')='integer' AND json_extract(r.body,'$.format')=2
     AND json_type(r.body,'$.now')='integer' AND e.command='initial-national-world'
     AND r.version>=e.version AND json_extract(r.body,'$.now')>=e.world_ms
 ),
 people AS (
   SELECT s.entity_id,s.revision,CASE WHEN json_valid(s.body) THEN s.body END body
   FROM society_entities s CROSS JOIN head h WHERE s.kind='people'
   ORDER BY s.entity_id LIMIT ${peopleLimit+1}
 ),
 units AS (
   SELECT s.entity_id,s.revision,CASE WHEN json_valid(s.body) THEN s.body END body
   FROM city c CROSS JOIN head h JOIN society_entities s
     ON s.kind='firms' AND s.entity_id=CAST(c.i*12+1 AS TEXT)
 )
SELECT 'head' AS kind, '' AS entityId, wv AS revision,
       json_object('processedWorldMs',wm,'epochAt',epochAt,'sequence',sequence) AS data FROM head
UNION ALL
SELECT 'player',entity_id,revision,CASE WHEN json_type(body)='object' THEN json_object(
 ${keys('body',['generation','cid','firm','role','suspended'])},
 'incidentPresent',CASE WHEN json_type(body,'$.incident') IN ('object','array','true') THEN 1 ELSE json_extract(body,'$.incident') END,
 'caseStage',json_extract(body,'$.armory.case.stage'),'work',${work},'call',${call}) END FROM people
UNION ALL
SELECT 'station',entity_id,revision,${json('body',['city','sector','owner','publicOffice','privateOwner','open','sealed','staff'])} FROM units
`;

function officer(people,stations,actor,city,now){
 const p=people.get(actor),u=stations.get(city),w=p?.work;
 return !!(p&&!p.suspended&&!p.incidentPresent&&!custodyStages.has(p.caseStage)&&u?.sector===1
  &&u.city===city&&u.owner==null&&!u.publicOffice&&!u.privateOwner&&u.open===true&&!u.sealed
  &&p.firm===city*12+1&&Array.isArray(u.staff)&&u.staff.includes(actor)&&nat(p.role)&&p.role<=4
  &&object(w)&&!w.done&&Number.isFinite(w.elapsed)&&w.elapsed>=0&&w.elapsed<shiftMs
  &&stamp(w.last,Math.max(0,now-dutyFreshness),now));
}

function dispatchState(q,actor,city,people,stations,now){
 const d=q.dispatch;
 if(!object(d)||!key(d.actor)||d.actor===actor||!scopeValid(d.actorScope)||!stamp(d.dispatchAt,q.at,now)||
  !nat(d.until)||d.until-d.dispatchAt!==dispatchLease||
  !opt(d.departedAt,d.dispatchAt,now)||
  (d.arrivedAt!=null&&(!stamp(d.departedAt,d.dispatchAt,now)||!stamp(d.arrivedAt,d.departedAt,now)))||
  (d.resolvedAt!=null&&(!stamp(d.arrivedAt,d.dispatchAt,now)||!stamp(d.resolvedAt,d.arrivedAt,now)||d.resolvedAt>=d.until))||
  (d.interruptedAt!=null&&(!stamp(d.interruptedAt,d.arrivedAt??d.departedAt??d.dispatchAt,now)||d.interruptedAt>d.until))||
  (d.resolvedAt!=null&&d.interruptedAt!=null)||
  (d.departedAt!=null&&d.departedAt>=d.until)||(d.arrivedAt!=null&&d.arrivedAt>=d.until))return 'unverifiedProgress';
 if(d.resolvedAt!=null)return 'fieldCompleted';
 if(d.interruptedAt!=null||now>=d.until)return 'needsReassignment';
 const assigned=people.get(d.actor);
 const ref=assigned?.work?.dispatchRef;
 if(!sameIdentity(assigned,d.actorScope)||!officer(people,stations,d.actor,city,now)||
   ref?.caller!==actor||ref?.number!==q.number||ref?.at!==d.dispatchAt)return 'needsReassignment';
 return d.arrivedAt!=null?'arrived':d.departedAt!=null?'departed':'dispatchAssigned';
}
function progress(q,actor,city,people,stations,now){
 if(q.dispatch!=null)return dispatchState(q,actor,city,people,stations,now);
 const r=q.review;
 if(r==null)return 'awaitingReview';
 if(!object(r)||!key(r.actor)||r.actor===actor||!stamp(r.at,q.at,now)||!nat(r.until)||r.until-r.at!==reviewLease)
  return 'unverifiedProgress';
 if(r.finishedAt!=null)return stamp(r.finishedAt,r.at,now)&&r.finishedAt<r.until?'deskReviewCompleted':'unverifiedProgress';
 const p=people.get(r.actor);
 return r.until>now&&p?.work?.offSite===false&&officer(people,stations,r.actor,city,now)?'underReview':'awaitingReview';
}
function band(n){
 if(n<bandSize)return null;
 const lower=Math.floor(n/bandSize)*bandSize;
 return {lower,upper:lower+bandSize-1};
}
function medianBand(durations){
 if(durations.length<bandSize)return null;
 durations.sort((a,b)=>a-b);
 const i=Math.floor(durations.length/2), median=durations.length%2?durations[i]:durations[i-1]/2+durations[i]/2;
 const lower=Math.floor(median/(responseBandMinutes*60000))*responseBandMinutes;
 return {lowerGameMinutes:lower,upperExclusiveGameMinutes:lower+responseBandMinutes};
}

// Only a government entry that already proves the appropriate official role
// can hold this capability. A URL, client payload or general authenticated
// session is not proof. This function cannot be used to authorize anything.
export async function readPublicSafetyStatistics(db,selection,authority){
 if(authority!==publicSafetyStatisticsAuthority)return reject('forbidden');
 const selected=object(selection)&&Object.getOwnPropertyDescriptor(selection,'city');
 if(!national||!selected||!own(selected,'value')||Object.keys(selection).length!==1||
    (selected.value!==null&&!cityValid(selected.value)))return reject('invalid-area');
 const city=selected.value;
 try{
  const read=await db.prepare(snapshotSQL).all();
  if(read?.success!==true||!Array.isArray(read.results))return reject('source-unavailable');
  const heads=read.results.filter(r=>r.kind==='head');
  if(heads.length!==1)return reject('formal-world-unverified');
  const h=parse(heads[0].data),version=heads[0].revision;
  if(!nat(version,1)||!nat(h?.epochAt)||!nat(h?.processedWorldMs,h.epochAt)||
    (h?.sequence!=null&&!nat(h.sequence)))return reject('formal-world-unverified');
  const now=h.processedWorldMs, people=new Map(),stations=new Map();
  let sampled=0;
  for(const r of read.results){
   if(r.kind==='head')continue;
   if(r.kind==='player'&&++sampled>peopleLimit)return reject('source-too-dense');
   if(!nat(r.revision)||r.revision>version)return reject('source-incoherent');
   const data=parse(r.data);
   if(!object(data))return reject('source-incoherent');
   if(r.kind==='player'){
    if(!key(r.entityId)||people.has(r.entityId))return reject('source-incoherent');
    people.set(r.entityId,data);
   }else if(r.kind==='station'){
    if(!cityValid(data.city)||r.entityId!==String(data.city*12+1)||stations.has(data.city))return reject('source-incoherent');
    stations.set(data.city,data);
   }else return reject('source-incoherent');
  }
  let excluded=false;
  const candidates=new Map();
  for(const [actor,p] of people){
   const q=p.call;
   if(q?.number==null)continue; // location-less records are not formal city calls
   if(!nat(q.number,1)||q.number>(h.sequence??0)||!stamp(q.at,h.epochAt,now)||
     !callKinds.has(q.kind)||!sameIdentity(p,q.subjectScope)){excluded=true;continue}
   const c=reportCity(q.location);
   if(c===null){excluded=true;continue}
   // Reject both distinct retained rows carrying an ambiguous packet number,
   // even if only one actor lives in the currently selected jurisdiction.
   if(candidates.has(q.number)){candidates.set(q.number,null);excluded=true}
   else candidates.set(q.number,{q,actor,city:c});
  }
  const stages=Object.fromEntries(categories.map(k=>[k,0]));
  const fromCall=[],fromDispatch=[];
  let observed=0;
  for(const item of candidates.values()){
   if(item===null||city!==null&&item.city!==city)continue;
   const {q,actor,city:c}=item;
   const stage=progress(q,actor,c,people,stations,now);
   stages[stage]++;observed++;
   if(stage==='arrived'||stage==='fieldCompleted'){
    fromCall.push(q.dispatch.arrivedAt-q.at);
    fromDispatch.push(q.dispatch.arrivedAt-q.dispatch.dispatchAt);
   }
  }
  return {
   ok:true,schema,area:{city},snapshot:{worldVersion:version,processedWorldMs:now},
   source:{
    kind:'committed-formal-police-calls',
    coverage:'latest-retained-call-per-character-not-a-complete-history',
    recordsWithUnverifiedIdentityOrJurisdictionExcluded:excluded
   },
   reports:{countBand:band(observed),
    progress:Object.fromEntries(categories.map(k=>[k,band(stages[k])])),
    response:{arrivalsSampleBand:band(fromCall.length),medianCallToArrival:medianBand(fromCall),
     medianDispatchToArrival:medianBand(fromDispatch),basis:'recorded-arrival-game-time'}},
   privacy:{smallCellsBelow:bandSize,countBandWidth:bandSize,responseBandGameMinutes:responseBandMinutes},
   judiciary:{status:'unknown',reason:'no-verified-court-series-in-this-source'},
   attendance:{status:'unknown',reason:'check-in-evidence-not-available-in-aggregate-source'},
   satisfaction:{status:'unknown',value:null,reason:'no-authorized-satisfaction-series'}
  };
 }catch{return reject('source-unavailable')}
}
