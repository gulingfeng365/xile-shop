// Private nonplayer service pilot. The owner supplies only a physically isolated
// binding with a distinct, pre-provisioned marker. No public handler or live
// permissions, formal identities, formal payroll, world time, or money writes.
import {address,industries} from '../../site/city2d-jobs.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {width,originY} from '../../site/city2d-region.js';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';

export const realm='world63:pop-admin:yunbu:v1';
const city=1, venue=address(city,0), room=venue.id+':1', exit=[420,490];
const people={clerk:['local-10631-10693-0',[420,250]],resident:['local-10631-10692-0',[420,290]]};
const cases={register:['登记表','地址材料'],amend:['更正表','历史回执'],copy:['复印申请']};
const held=['登记表','地址材料','更正表','复印申请']; // Fixed synthetic dossier, not real registry data.
const shift=[{startMinute:480,durationMinutes:240}],guard="(SELECT count(*) FROM admin_pilot_marker)=1 AND EXISTS(SELECT 1 FROM admin_pilot_marker WHERE realm=? AND mode='isolated-nonplayer') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger') AND NOT (type='table' AND (name IN ('admin_pilot_marker','admin_pilot_session') OR lower(name) IN ('_cf_metadata','_cf_kv') OR name GLOB 'sqlite_*')))";
const no=reason=>({ok:false,reason,formal:false});
const at=(p,point)=>p.phase==='arrived'&&p.crossedDoors===2&&p.walked>0&&p.room===room&&p.position.every((v,i)=>v===point[i]);
function route(map,role){
 const [localId,target]=people[role],home=readLocalResidentEvidence({city,localId}),who=identity(localId);
 if(!home.ok||home.mapIdentity.student)return null;
 const rest=locate(map,who,home.routineProof.sampleWorldMs,[],{},false);
 const door=map.at(venue.i*width,originY(venue.j)).stops[venue.id]?.slice(0,2);
 if(!rest||rest.room!==home.home.room||!door)return null;
 const start=[rest.x,rest.y],segments=[pilotScenePath(map,rest.room,city,start,exit),pilotScenePath(map,'street',city,home.home.door,door),pilotScenePath(map,room,city,exit,target)];
 return segments.every(Boolean)?{localId,cid:realm+':'+localId+':g1',generation:1,city,room:rest.room,position:start,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[rest.room]}:null;
}
function seed(){
 const map=pilotSceneMap(),site=civicWorksite(map,{city,sector:0,plotId:venue.id,floor:1});
 if(!site||industries[0].jobs[1].title!=='办事员')return null;
 const clerk=route(map,'clerk'),resident=route(map,'resident');
 if(!clerk||!resident)return null;
 return {realm,site:site.place,post:'办事员',startMs:Date.UTC(2026,11,25,0),elapsed:0,clerk,resident,attendance:null,queue:[],results:[],supplies:2,minutesUsed:0,seq:0,last:null};
}
function project(s){return {formal:false,synthetic:true,site:s.site,post:s.post,elapsed:s.elapsed,seq:s.seq,attendance:s.attendance,queue:s.queue,receipts:s.results,supplies:s.supplies,minutesUsed:s.minutesUsed,
 people:Object.fromEntries(Object.keys(people).map(k=>[k,{cid:s[k].cid,phase:s[k].phase,room:s[k].room,walkedMetres:s[k].walked/24,doors:s[k].crossedDoors}]))};}
export const adminSchema="CREATE TABLE admin_pilot_marker(realm TEXT PRIMARY KEY,mode TEXT NOT NULL); CREATE TABLE admin_pilot_session(realm TEXT PRIMARY KEY REFERENCES admin_pilot_marker(realm),rev INTEGER NOT NULL CHECK(rev>=0),body TEXT NOT NULL CHECK(json_valid(body)));";
export function adminCounter(db){
 const sql=(q,...vals)=>db.prepare(q).bind(...vals);
 const read=()=>sql('SELECT rev,body FROM admin_pilot_session WHERE realm=? AND '+guard,realm,realm).first();
 const get=async()=>{const r=await read();return r?{ok:true,...project(JSON.parse(r.body))}:no('not-initialized');};
 async function initialize(){
   if(!await sql('SELECT 1 AS ok WHERE '+guard,realm).first())return no('wrong-isolated-store');
   if(await read())return get();
   const s=seed();if(!s)return no('base-map-proof-missing');
   await sql('INSERT INTO admin_pilot_session SELECT ?,0,? WHERE '+guard+' ON CONFLICT(realm) DO NOTHING',realm,JSON.stringify(s),realm).run();return get();
 }
 async function action(q){
   if(!q||!Number.isSafeInteger(q.expectedRevision)||q.expectedRevision<0||Object.keys(q).some(k=>!['op','expectedRevision','kind'].includes(k)))return no('invalid-action');
   const r=await read();if(!r)return no('not-initialized');const s=JSON.parse(r.body);
   const signature=JSON.stringify([q.op,q.kind??null,q.expectedRevision]);
   if(signature===s.last)return {ok:true,replayed:true,...project(s)};
   if(q.expectedRevision!==r.rev)return no('stale-revision');
   const sh=scheduleIntent(shift,0,s.startMs+s.elapsed),kind=q.kind;
   if(!['submit','review'].includes(q.op)&&kind!==undefined)return no('unexpected-kind');
   if(q.op==='walk-clerk'||q.op==='walk-resident'){
     const role=q.op==='walk-clerk'?'clerk':'resident';
     if(s[role].phase==='arrived')return no('already-at-window');
     s[role]=pilotSceneAdvance(pilotSceneMap(),s[role],[s[role==='clerk'?'resident':'clerk']],{worldMs:s.startMs+s.elapsed,motionMs:s.elapsed});
     s.elapsed+=stepMs;
   }else if(q.op==='check-in'){
     if(!sh?.scheduled||!at(s.clerk,people.clerk[1])||s.attendance)return no('no-new-attendance');
     s.attendance={cid:s.clerk.cid,shift:sh.shiftStart,at:s.startMs+s.elapsed,post:s.post,room};
   }else if(q.op==='submit'||q.op==='review'){
     if(!Object.hasOwn(cases,kind)||!at(s.resident,people.resident[1]))return no('resident-or-form-missing');
     if(!sh?.scheduled||s.attendance?.shift!==sh.shiftStart||s.attendance.cid!==s.clerk.cid||!at(s.clerk,people.clerk[1]))return no('no-on-duty-clerk');
     const id=realm+':'+s.resident.localId+':'+kind;
     if(s.results.some(v=>v.id===id))return no('case-already-decided');
     if(q.op==='submit'){
       if(s.queue.some(v=>v.id===id))return no('already-queued');s.queue.push({id,kind,cid:s.resident.cid,at:s.startMs+s.elapsed});
     }else{
       if(s.queue[0]?.id!==id)return no('case-not-first-in-queue');
       if(s.supplies<1)return no('office-supplies-exhausted');
       const duration=3*60000,finish=s.startMs+s.elapsed+duration,after=scheduleIntent(shift,0,finish-1);
       if(!after?.scheduled||after.shiftStart!==sh.shiftStart)return no('not-enough-shift-time');
       const missing=cases[kind].filter(m=>!held.includes(m));
       s.queue.shift();s.supplies--;s.minutesUsed+=3;s.elapsed+=duration;
       s.results.push({id,applicant:s.resident.cid,clerk:s.clerk.cid,shift:sh.shiftStart,room,finishedAt:finish,
        decision:missing.length?'returned-incomplete':'accepted-for-review',missing,minutes:3,stationery:1,grantsPermit:false,payable:false});
     }
   }else return no('unknown-op');
   s.seq++;s.last=signature;
   const write=await sql('UPDATE admin_pilot_session SET rev=?,body=? WHERE realm=? AND rev=? AND '+guard,s.seq,JSON.stringify(s),realm,r.rev,realm).run();
   return write.meta?.changes===1?{ok:true,...project(s)}:no('concurrent-update');
 }
 return Object.freeze({initialize,get,action});
}
