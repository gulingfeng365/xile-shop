// Private nonplayer service pilot. The owner supplies only a physically isolated
// binding with a distinct, pre-provisioned marker. No public handler or live
// permissions, formal identities, formal payroll, world time, or money writes.
import {address,industries} from '../../site/city2d-jobs.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {width,originY} from '../../site/city2d-region.js';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';

export const realm='world63:judicial:procedural-pilot:v1';
const city=1,sector=2,a=address(city,sector),room=a.id+':1',exit=[420,490];
const roles={clerk:['local-10631-10692-0',[330,250],4],reviewer:['local-10631-10691-0',[510,250],2],visitor:['local-10631-10693-0',[420,290],null]};
const types={complete:{match:true,signed:true,revision:1},incomplete:{match:true,signed:false,revision:1},mismatch:{match:false,signed:true,revision:1}};
const shift=[{startMinute:480,durationMinutes:240}],no=reason=>({ok:false,reason,formal:false});
const marker="(SELECT count(*) FROM judicial_seed)=1 AND EXISTS(SELECT 1 FROM judicial_seed WHERE realm=? AND mode='isolated-nonplayer') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger') AND NOT (type='table' AND (name IN ('judicial_seed','judicial_head') OR lower(name) IN ('_cf_metadata','_cf_kv') OR name GLOB 'sqlite_*')))";
export const judicialSchema='CREATE TABLE judicial_seed(realm TEXT PRIMARY KEY,mode TEXT NOT NULL); CREATE TABLE judicial_head(realm TEXT PRIMARY KEY REFERENCES judicial_seed(realm),rev INTEGER NOT NULL CHECK(rev>=0),body TEXT NOT NULL CHECK(json_valid(body)));';
function makeActor(map,role){
 const [localId,goal,job]=roles[role],e=readLocalResidentEvidence({city,localId});
 if(!e.ok||e.mapIdentity.student)return null;
 const rest=locate(map,identity(localId),e.routineProof.sampleWorldMs,[],{},false);
 if(!rest||rest.room!==e.home.room)return null;
 const door=map.at(a.i*width,originY(a.j)).stops[a.id]?.slice(0,2);
 if(!door)return null;
 const start=[rest.x,rest.y],segments=[pilotScenePath(map,rest.room,city,start,exit),pilotScenePath(map,'street',city,e.home.door,door),pilotScenePath(map,room,city,exit,goal)];
 if(segments.some(x=>!x))return null;
 return {role:job===null?'材料提交人':industries[sector].jobs[job].title,localId,cid:realm+':'+localId+':g1',generation:1,city,room:rest.room,position:start,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[rest.room]};
}
function seed(){
 const m=pilotSceneMap(),site=civicWorksite(m,{city,sector,plotId:a.id,floor:1});if(!site)return null;
 const people=Object.fromEntries(Object.keys(roles).map(k=>[k,makeActor(m,k)]));
 if(Object.values(people).some(x=>!x)||people.clerk.role!=='书记员'||people.reviewer.role!=='法官')return null;
 return {people,site:site.place,startMs:Date.UTC(2026,11,25,0),elapsed:0,onDuty:{},docket:{},events:[],caseSlots:3,seq:0,last:null};
}
const at=(p,k)=>p.phase==='arrived'&&p.walked>0&&p.room===room&&p.crossedDoors===2&&p.position.every((v,i)=>v===roles[k][1][i]);
const project=s=>({ok:true,synthetic:true,formal:false,authority:'none',site:s.site,seq:s.seq,caseSlots:s.caseSlots,onDuty:s.onDuty,docket:s.docket,events:s.events,
 people:Object.fromEntries(Object.entries(s.people).map(([k,p])=>[k,{cid:p.cid,role:p.role,phase:p.phase,walkedMetres:p.walked/24,doors:p.crossedDoors}]))});
export function judicialPilot(db){
 const sql=(q,...vals)=>db.prepare(q).bind(...vals),read=()=>sql('SELECT rev,body FROM judicial_head WHERE realm=? AND '+marker,realm,realm).first();
 async function get(){const r=await read();return r?project(JSON.parse(r.body)):no('uninitialized');}
 async function initialize(){if(!await sql('SELECT 1 AS ok WHERE '+marker,realm).first())return no('wrong-realm');if(await read())return get();
  const s=seed();if(!s)return no('map-or-role-unavailable');await sql('INSERT INTO judicial_head SELECT ?,0,? WHERE '+marker+' ON CONFLICT(realm) DO NOTHING',realm,JSON.stringify(s),realm).run();return get();}
 async function action(q){
  if(!q||!['walk','sign-in','lodge','review','archive'].includes(q.op)||!Object.hasOwn(roles,q.actor)||!Number.isSafeInteger(q.rev)||q.rev<0||Object.keys(q).some(k=>!['op','actor','rev','dossier'].includes(k)))return no('invalid-request');
  if(['walk','sign-in'].includes(q.op)?q.dossier!==undefined:!Object.hasOwn(types,q.dossier))return no('invalid-dossier');
  const r=await read();if(!r)return no('uninitialized');const s=JSON.parse(r.body),token=JSON.stringify([q.rev,q.op,q.actor,q.dossier??null]);if(s.last===token)return {...project(s),replayed:true};if(q.rev!==r.rev)return no('stale-revision');
  const k=q.actor,p=s.people[k],now=s.startMs+s.elapsed,sh=scheduleIntent(shift,0,now),isDuty=k=>sh?.scheduled&&s.onDuty[k]?.shift===sh.shiftStart&&at(s.people[k],k);
  if(q.op==='walk'){
   if(p.phase==='arrived')return no('already-there');
   s.people[k]=pilotSceneAdvance(pilotSceneMap(),p,Object.values(s.people).filter(other=>other!==p),{worldMs:now,motionMs:s.elapsed});s.elapsed+=stepMs;
  }else if(q.op==='sign-in'){
   if(k==='visitor'||!sh?.scheduled||!at(p,k)||s.onDuty[k]?.shift===sh.shiftStart)return no('cannot-sign-in');
   s.onDuty[k]={cid:p.cid,shift:sh.shiftStart,at:now};
  }else{
   const type=q.dossier,rec=s.docket[type],example=types[type];
   if(!at(s.people.visitor,'visitor'))return no('visitor-not-present');
   const duration={lodge:1,review:4,archive:1}[q.op]*60000,finish=now+duration,end=scheduleIntent(shift,0,finish-1);
   if(!sh?.scheduled||end?.shiftStart!==sh.shiftStart||!end.scheduled)return no('outside-shift');
   if(q.op==='lodge'){
    if(k!=='clerk'||!isDuty(k))return no('clerk-required');if(rec||s.caseSlots<=0)return no('duplicate-or-no-capacity');
    s.caseSlots--;s.docket[type]={id:realm+':record:'+type,resident:s.people.visitor.cid,recordedBy:p.cid,receivedAt:now,fixtureRevision:example.revision,state:'lodged'};
   }else if(q.op==='review'){
    if(k!=='reviewer'||!isDuty(k)||!rec||rec.state!=='lodged'||p.cid===rec.recordedBy)return no('independent-review-required');
    rec.reviewedBy=p.cid;rec.reviewedAt=finish;rec.reason=!example.match?'source-mismatch':!example.signed?'statement-not-signed':null;
    rec.state=rec.reason?'returned-for-correction':'reviewed-for-archive';
   }else{
    if(k!=='clerk'||!isDuty(k)||!rec||rec.state!=='reviewed-for-archive'||rec.reviewedBy!==s.people.reviewer.cid)return no('record-not-archivable');
    rec.state='archived-training-transcript';rec.archivedAt=finish;rec.transcript=rec.id+':transcript:1';rec.hasLegalEffect=false;
   }
   s.events.push({id:s.docket[type].id+':'+q.op,actor:p.cid,role:p.role,op:q.op,finishedAt:finish,staffMinutes:duration/60000,hasLegalEffect:false});s.elapsed+=duration;
  }
  s.seq++;s.last=token;
  const w=await sql('UPDATE judicial_head SET rev=?,body=? WHERE realm=? AND rev=? AND '+marker,s.seq,JSON.stringify(s),realm,r.rev,realm).run();
  return w.meta?.changes===1?project(s):no('concurrent-update');
 }
 return Object.freeze({initialize,get,action});
}
