// Synthetic social-insurance application window. Directory function and hall
// are verified; no statutory eligibility or formal insurance, appointment or asset.
import {address,industries,cities} from '../../site/city2d-jobs.js';
import {directory} from '../../site/city2d-institutions.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {width,originY} from '../../site/city2d-region.js';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';
export const realm='world63:pop-social-insurance:yunbu:v1',mode='isolated-nonplayer-v1';
const city=1,venue=address(city,0),room=venue.id+':1',exit=[420,490];
const roles={clerk:['local-10631-10692-0',[330,250],0,1],reviewer:['local-10631-10693-0',[510,250],0,2],resident:['local-10631-10694-0',[420,290],null,null]};
const cases=['qualified','missingMonths','duplicateMonth','wrongClaimant'];
const shift=[{startMinute:480,durationMinutes:240}];
const marker="(SELECT count(*) FROM social_insurance_pilot_marker)=1 AND EXISTS(SELECT 1 FROM social_insurance_pilot_marker WHERE realm=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger') AND NOT (type='table' AND (name IN ('social_insurance_pilot_marker','social_insurance_pilot_head') OR lower(name) IN ('_cf_metadata','_cf_kv') OR name GLOB 'sqlite_*')))";
export const insuranceSchema="CREATE TABLE social_insurance_pilot_marker(realm TEXT PRIMARY KEY,mode TEXT NOT NULL); CREATE TABLE social_insurance_pilot_head(realm TEXT PRIMARY KEY REFERENCES social_insurance_pilot_marker(realm),rev INTEGER NOT NULL CHECK(rev>=0),body TEXT NOT NULL CHECK(json_valid(body)));";
const no=reason=>({ok:false,formal:false,reason});
const at=(p,k)=>p.phase==='arrived'&&p.crossedDoors===2&&p.walked>0&&p.room===room&&p.position.every((v,i)=>v===roles[k][1][i]);
function person(map,k){
 const [localId,goal,sector,role]=roles[k],e=readLocalResidentEvidence({city,localId});
 if(!e.ok||e.mapIdentity.student)return null;
 const rest=locate(map,identity(localId),e.routineProof.sampleWorldMs,[],{},false);
 const door=map.at(venue.i*width,originY(venue.j)).stops[venue.id]?.slice(0,2);
 if(!rest||rest.room!==e.home.room||!door)return null;
 const start=[rest.x,rest.y],segments=[pilotScenePath(map,rest.room,city,start,exit),pilotScenePath(map,'street',city,e.home.door,door),pilotScenePath(map,room,city,exit,goal)];
 if(segments.some(v=>!v))return null;
 return {role:sector===null?'申领居民':industries[sector].jobs[role].title,cid:realm+':'+localId+':g1',generation:1,localId,city,room:rest.room,position:start,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[rest.room]};
}
function seed(){
 const map=pilotSceneMap(),site=civicWorksite(map,{city,sector:0,plotId:venue.id,floor:1}),dept=directory(cities[city].id).find(x=>x.id===cities[city].id+'/labor/3'&&x.name==='社会保险'),people=Object.fromEntries(Object.keys(roles).map(k=>[k,person(map,k)]));
 if(!site||!dept||Object.values(people).some(x=>!x)||people.clerk.role!=='办事员'||people.reviewer.role!=='科长')return null;
 const claimant=people.resident.cid,months=Array.from({length:6},(_,i)=>({period:'training-month-'+(i+1),holder:claimant,contribution:10}));
 return {site:site.place,department:dept.id,departmentName:dept.name,people,startMs:Date.UTC(2026,11,25,0),elapsed:0,duties:{},cases:{},evidence:{
 qualified:months,missingMonths:months.slice(0,3),duplicateMonth:[...months.slice(0,5),months[0]],wrongClaimant:months.map(v=>({...v,holder:realm+':other-training-resident'}))},staffMinutes:0,cost:0,events:[],seq:0,last:null};
}
const project=s=>({ok:true,formal:false,synthetic:true,site:s.site,department:s.department,departmentName:s.departmentName,scope:'synthetic-social-insurance-notice-only',grantsFormalBenefit:false,
 seq:s.seq,duties:s.duties,staffMinutes:s.staffMinutes,administrativeCost:s.cost,currency:'联邦币',cases:s.cases,events:s.events,
 people:Object.fromEntries(Object.entries(s.people).map(([k,p])=>[k,{cid:p.cid,role:p.role,phase:p.phase,walkedMetres:p.walked/24,doors:p.crossedDoors}]))});
function assess(rows,cid){
 if(rows.some(x=>x.holder!==cid))return {reason:'claimant-mismatch',months:0,contribution:0};
 const periods=new Set(rows.map(x=>x.period)),unique=periods.size,contribution=rows.filter((r,i)=>rows.findIndex(x=>x.period===r.period)===i).reduce((sum,x)=>sum+x.contribution,0);
 return {reason:unique!==rows.length?'duplicate-period':unique<6?'insufficient-training-months':null,months:unique,contribution};
}
export function socialInsurancePilot(db){
 const sql=(q,...vs)=>db.prepare(q).bind(...vs),read=()=>sql('SELECT rev,body FROM social_insurance_pilot_head WHERE realm=? AND '+marker,realm,realm).first();
 async function get(){const r=await read();return r?project(JSON.parse(r.body)):no('uninitialized');}
 async function initialize(){if(!await sql('SELECT 1 AS ok WHERE '+marker,realm).first())return no('wrong-realm');if(await read())return get();
  const s=seed();if(!s)return no('department-map-or-person-unavailable');await sql('INSERT INTO social_insurance_pilot_head SELECT ?,0,? WHERE '+marker+' ON CONFLICT(realm) DO NOTHING',realm,JSON.stringify(s),realm).run();return get();}
 async function action(q){
  if(!q||!['walk','sign-in','file','assess','review','collect'].includes(q.op)||!Object.hasOwn(roles,q.actor)||!Number.isSafeInteger(q.rev)||q.rev<0||Object.keys(q).some(k=>!['op','actor','rev','claim'].includes(k)))return no('invalid-request');
  if(['walk','sign-in'].includes(q.op)?q.claim!==undefined:!cases.includes(q.claim))return no('invalid-claim');
  const r=await read();if(!r)return no('uninitialized');const s=JSON.parse(r.body),token=JSON.stringify([q.rev,q.op,q.actor,q.claim??null]);if(s.last===token)return {...project(s),replayed:true};if(q.rev!==r.rev)return no('stale-revision');
  const k=q.actor,p=s.people[k],now=s.startMs+s.elapsed,sh=scheduleIntent(shift,0,now),duty=k=>sh?.scheduled&&s.duties[k]?.shift===sh.shiftStart&&at(s.people[k],k);
  if(q.op==='walk'){
   if(p.phase==='arrived')return no('already-arrived');
   s.people[k]=pilotSceneAdvance(pilotSceneMap(),p,Object.values(s.people).filter(other=>other!==p),{worldMs:now,motionMs:s.elapsed});s.elapsed+=stepMs;
  }else if(q.op==='sign-in'){
   if(k==='resident'||!sh?.scheduled||!at(p,k)||s.duties[k]?.shift===sh.shiftStart)return no('cannot-sign-in');s.duties[k]={cid:p.cid,shift:sh.shiftStart,at:now,room};
  }else{
   const f=q.claim,id=realm+':'+f,rec=s.cases[f],expected={file:'resident',assess:'clerk',review:'reviewer',collect:'resident'}[q.op];
   if(k!==expected||!at(s.people.resident,'resident')||!duty('clerk')||k==='reviewer'&&!duty(k))return no('role-or-attendance-required');
   const minutes={file:0,assess:3,review:2,collect:0}[q.op],cost={file:0,assess:2,review:1,collect:0}[q.op],finish=now+minutes*60000,end=scheduleIntent(shift,0,Math.max(now,finish-1));
   if(!end?.scheduled||end.shiftStart!==sh.shiftStart)return no('outside-shift');
   if(q.op==='file'){if(rec)return no('duplicate-application');s.cases[f]={id,resident:p.cid,state:'filed'};}
   if(q.op==='assess'){if(rec?.state!=='filed')return no('application-not-pending');rec.assessment=assess(s.evidence[f],rec.resident);rec.assessedBy=p.cid;rec.state='awaiting-independent-review';}
   if(q.op==='review'){
    if(rec?.state!=='awaiting-independent-review'||rec.assessedBy===p.cid)return no('independent-review-required');
    const result=assess(s.evidence[f],rec.resident);if(JSON.stringify(result)!==JSON.stringify(rec.assessment))return no('assessment-drift');
    rec.reviewedBy=p.cid;rec.notice=id+':notice';rec.state=result.reason?'returned':'training-eligibility-notice';rec.formalRights=false;rec.payout=0;
   }
   if(q.op==='collect'){if(!['returned','training-eligibility-notice'].includes(rec?.state)||rec.resident!==p.cid||rec.collected)return no('notice-not-collectable');rec.collected=true;rec.collectedAt=finish;}
   s.events.push({id:id+':'+q.op,actor:p.cid,role:p.role,op:q.op,minutes,cost,at:finish,formalRights:false});s.staffMinutes+=minutes;s.cost+=cost;s.elapsed+=minutes*60000;
  }
  s.seq++;s.last=token;const w=await sql('UPDATE social_insurance_pilot_head SET rev=?,body=? WHERE realm=? AND rev=? AND '+marker,s.seq,JSON.stringify(s),realm,r.rev,realm).run();
  return w.meta?.changes===1?project(s):no('concurrent-update');
 }
 return Object.freeze({initialize,get,action});
}
