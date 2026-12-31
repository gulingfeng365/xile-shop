// Synthetic municipal public-lighting service desk and training workpoint.
// Existing map hall and institutional directory are verified. The named
// training fixtures are not actual power infrastructure or formal jobs.
import {address,industries,cities} from '../../site/city2d-jobs.js';
import {directory} from '../../site/city2d-institutions.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {width,originY} from '../../site/city2d-region.js';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';
export const realm='world63:pop-utility:yunbu:v1',mode='isolated-nonplayer-v1';
const city=1,venue=address(city,0),room=venue.id+':1',exit=[420,490];
const roles={clerk:['local-10631-10692-0',[330,250],0,1],technician:['local-10631-10693-0',[510,250],7,3],resident:['local-10631-10694-0',[420,290],null,null]};
const cases={fixtureA:{fault:'training-module-unavailable',need:1},fixtureB:{fault:'training-module-unavailable',need:1}};
const shift=[{startMinute:480,durationMinutes:240}];
const marker="(SELECT count(*) FROM utility_pilot_marker)=1 AND EXISTS(SELECT 1 FROM utility_pilot_marker WHERE realm=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger') AND NOT (type='table' AND (name IN ('utility_pilot_marker','utility_pilot_head') OR lower(name) IN ('_cf_metadata','_cf_kv') OR name GLOB 'sqlite_*')))";
export const utilitySchema="CREATE TABLE utility_pilot_marker(realm TEXT PRIMARY KEY,mode TEXT NOT NULL); CREATE TABLE utility_pilot_head(realm TEXT PRIMARY KEY REFERENCES utility_pilot_marker(realm),rev INTEGER NOT NULL CHECK(rev>=0),body TEXT NOT NULL CHECK(json_valid(body)));";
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
 return {role:sector===null?'报障居民':industries[sector].jobs[role].title,cid:realm+':'+localId+':g1',generation:1,localId,city,room:rest.room,position:start,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[rest.room]};
}
function seed(){
 const map=pilotSceneMap(),site=civicWorksite(map,{city,sector:0,plotId:venue.id,floor:1}),dept=directory(cities[city].id).find(x=>x.id===cities[city].id+'/city/4'&&x.name==='公共照明'),people=Object.fromEntries(Object.keys(roles).map(k=>[k,person(map,k)]));
 if(!site||!dept||Object.values(people).some(x=>!x)||people.clerk.role!=='办事员'||people.technician.role!=='维修员')return null;
 return {site:site.place,department:dept.id,departmentName:dept.name,people,startMs:Date.UTC(2026,11,25,0),elapsed:0,duties:{},cases:{},stock:1,spent:0,staffMinutes:0,events:[],seq:0,last:null};
}
const project=s=>({ok:true,formal:false,synthetic:true,site:s.site,department:s.department,departmentName:s.departmentName,scope:'municipal-lighting-training-bench',actualUtilityNetwork:false,formalJobsCreated:0,
 seq:s.seq,duties:s.duties,stock:s.stock,cost:s.spent,currency:'联邦币',staffMinutes:s.staffMinutes,cases:s.cases,events:s.events,
 people:Object.fromEntries(Object.entries(s.people).map(([k,p])=>[k,{cid:p.cid,role:p.role,phase:p.phase,walkedMetres:p.walked/24,doors:p.crossedDoors}]))});
export function municipalUtilityPilot(db){
 const sql=(q,...vs)=>db.prepare(q).bind(...vs),read=()=>sql('SELECT rev,body FROM utility_pilot_head WHERE realm=? AND '+marker,realm,realm).first();
 async function get(){const r=await read();return r?project(JSON.parse(r.body)):no('uninitialized');}
 async function initialize(){if(!await sql('SELECT 1 AS ok WHERE '+marker,realm).first())return no('wrong-realm');if(await read())return get();
  const s=seed();if(!s)return no('department-map-or-person-unavailable');await sql('INSERT INTO utility_pilot_head SELECT ?,0,? WHERE '+marker+' ON CONFLICT(realm) DO NOTHING',realm,JSON.stringify(s),realm).run();return get();}
 async function action(q){
  if(!q||!['walk','sign-in','report','dispatch','diagnose','replace','verify'].includes(q.op)||!Object.hasOwn(roles,q.actor)||!Number.isSafeInteger(q.rev)||q.rev<0||Object.keys(q).some(k=>!['op','actor','rev','fixture'].includes(k)))return no('invalid-request');
  if(['walk','sign-in'].includes(q.op)?q.fixture!==undefined:!Object.hasOwn(cases,q.fixture))return no('invalid-fixture');
  const r=await read();if(!r)return no('uninitialized');const s=JSON.parse(r.body),token=JSON.stringify([q.rev,q.op,q.actor,q.fixture??null]);if(s.last===token)return {...project(s),replayed:true};if(q.rev!==r.rev)return no('stale-revision');
  const k=q.actor,p=s.people[k],now=s.startMs+s.elapsed,sh=scheduleIntent(shift,0,now),duty=k=>sh?.scheduled&&s.duties[k]?.shift===sh.shiftStart&&at(s.people[k],k);
  if(q.op==='walk'){
   if(p.phase==='arrived')return no('already-arrived');
   s.people[k]=pilotSceneAdvance(pilotSceneMap(),p,Object.values(s.people).filter(other=>other!==p),{worldMs:now,motionMs:s.elapsed});s.elapsed+=stepMs;
  }else if(q.op==='sign-in'){
   if(k==='resident'||!sh?.scheduled||!at(p,k)||s.duties[k]?.shift===sh.shiftStart)return no('cannot-sign-in');
   s.duties[k]={cid:p.cid,shift:sh.shiftStart,at:now,room};
  }else{
   const f=q.fixture,rec=s.cases[f],id=realm+':'+f,expected={report:'resident',dispatch:'clerk',diagnose:'technician',replace:'technician',verify:'clerk'}[q.op];
   if(k!==expected||!at(s.people.resident,'resident')||!duty('clerk')||k==='technician'&&!duty(k))return no('role-or-attendance-required');
   const minutes={report:0,dispatch:1,diagnose:2,replace:4,verify:1}[q.op],finish=now+minutes*60000,end=scheduleIntent(shift,0,Math.max(now,finish-1));
   if(!end?.scheduled||end.shiftStart!==sh.shiftStart)return no('outside-shift');
   let parts=0,cost=0;
   if(q.op==='report'){if(rec)return no('duplicate-report');s.cases[f]={id,resident:p.cid,state:'reported',sampleFixture:true,formal:false};}
   if(q.op==='dispatch'){if(rec?.state!=='reported'||!duty('technician'))return no('report-or-technician-unavailable');rec.assignedTo=s.people.technician.cid;rec.state='dispatched';}
   if(q.op==='diagnose'){if(rec?.state!=='dispatched'||rec.assignedTo!==p.cid)return no('task-unassigned');rec.finding=cases[f].fault;rec.state='diagnosed';}
   if(q.op==='replace'){
    if(rec?.state!=='diagnosed'||rec.assignedTo!==p.cid)return no('diagnosis-required');
    if(s.stock<cases[f].need)return no('parts-unavailable');
    parts=cases[f].need;cost=parts*5;s.stock-=parts;s.spent+=cost;rec.parts=parts;rec.replacedBy=p.cid;rec.state='awaiting-review';
   }
   if(q.op==='verify'){if(rec?.state!=='awaiting-review'||rec.parts!==cases[f].need||rec.replacedBy===p.cid)return no('independent-review-unavailable');rec.verifiedBy=p.cid;rec.state='training-repair-confirmed';rec.affectsRealSupply=false;}
   s.events.push({id:id+':'+q.op,actor:p.cid,role:p.role,op:q.op,minutes,parts,cost,at:finish,virtualOnly:true});s.staffMinutes+=minutes;s.elapsed+=minutes*60000;
  }
  s.seq++;s.last=token;const w=await sql('UPDATE utility_pilot_head SET rev=?,body=? WHERE realm=? AND rev=? AND '+marker,s.seq,JSON.stringify(s),realm,r.rev,realm).run();
  return w.meta?.changes===1?project(s):no('concurrent-update');
 }
 return Object.freeze({initialize,get,action});
}
