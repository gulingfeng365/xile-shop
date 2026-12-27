// Isolated POP construction/maintenance service on a synthetic training floor.
// Not the formal land-construction, enterprise, housing or property owner.
import {address,industries} from '../../site/city2d-jobs.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {width,originY} from '../../site/city2d-region.js';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';

export const realm='world63:pop-construction:yunbu:v1';
const city=1,sector=9,adr=address(city,sector),room=adr.id+':1',exit=[420,490];
const roster={worker:['local-10634-10690-0',[420,250],0],inspector:['local-10635-10690-0',[510,250],4]};
const plans={trainingFloorA:{tiles:3,adhesive:2},trainingFloorB:{tiles:4,adhesive:2}};
const shift=[{startMinute:480,durationMinutes:240}],price={tile:4,adhesive:1};
const marker="(SELECT count(*) FROM construction_pilot_marker)=1 AND EXISTS(SELECT 1 FROM construction_pilot_marker WHERE realm=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger') AND NOT (type='table' AND (name IN ('construction_pilot_marker','construction_pilot_head') OR lower(name) IN ('_cf_metadata','_cf_kv') OR name GLOB 'sqlite_*')))";
export const constructionSchema='CREATE TABLE construction_pilot_marker(realm TEXT PRIMARY KEY,mode TEXT NOT NULL); CREATE TABLE construction_pilot_head(realm TEXT PRIMARY KEY REFERENCES construction_pilot_marker(realm),rev INTEGER NOT NULL CHECK(rev>=0),body TEXT NOT NULL CHECK(json_valid(body)));';
const no=reason=>({ok:false,formal:false,reason});
const at=(p,k)=>p.phase==='arrived'&&p.crossedDoors===2&&p.walked>0&&p.room===room&&p.position.every((v,i)=>v===roster[k][1][i]);
function person(map,k){
 const [localId,goal,job]=roster[k],e=readLocalResidentEvidence({city,localId});
 if(!e.ok||e.mapIdentity.student)return null;
 const rest=locate(map,identity(localId),e.routineProof.sampleWorldMs,[],{},false);
 const door=map.at(adr.i*width,originY(adr.j)).stops[adr.id]?.slice(0,2);
 if(!rest||rest.room!==e.home.room||!door)return null;
 const pos=[rest.x,rest.y],segments=[pilotScenePath(map,rest.room,city,pos,exit),pilotScenePath(map,'street',city,e.home.door,door),pilotScenePath(map,room,city,exit,goal)];
 if(segments.some(v=>!v))return null;
 return {role:industries[sector].jobs[job].title,cid:realm+':'+localId+':g1',generation:1,localId,city,room:rest.room,position:pos,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[rest.room]};
}
function seed(){
 const map=pilotSceneMap(),site=civicWorksite(map,{city,sector,plotId:adr.id,floor:1}),worker=person(map,'worker'),inspector=person(map,'inspector');
 if(!site||!worker||!inspector||worker.role!=='建筑工'||inspector.role!=='项目经理')return null;
 return {site:site.place,worker,inspector,startMs:Date.UTC(2026,11,25,0),elapsed:0,onDuty:{},seq:0,last:null,
 stock:{tile:5,adhesive:3},cost:0,staffMinutes:0,records:[],jobs:Object.fromEntries(Object.entries(plans).map(([k,p])=>[k,{id:realm+':'+k,wanted:p,stage:'unassigned',cleared:false,tiles:0,adhesive:0,receipts:[]}]))};
}
const project=s=>({ok:true,synthetic:true,formal:false,site:s.site,seq:s.seq,costCurrency:'联邦币',costLedger:'synthetic-supplies-only',stock:s.stock,materialsUsedCost:s.cost,staffMinutes:s.staffMinutes,onDuty:s.onDuty,jobs:s.jobs,records:s.records,
 people:Object.fromEntries(Object.keys(roster).map(k=>[k,{cid:s[k].cid,role:s[k].role,phase:s[k].phase,walkedMetres:s[k].walked/24,doors:s[k].crossedDoors}]))});
export function maintenancePilot(db){
 const sql=(q,...vs)=>db.prepare(q).bind(...vs),read=()=>sql('SELECT rev,body FROM construction_pilot_head WHERE realm=? AND '+marker,realm,realm).first();
 async function get(){const r=await read();return r?project(JSON.parse(r.body)):no('uninitialized');}
 async function initialize(){if(!await sql('SELECT 1 AS ok WHERE '+marker,realm).first())return no('wrong-realm');if(await read())return get();
  const s=seed();if(!s)return no('worksite-unavailable');await sql('INSERT INTO construction_pilot_head SELECT ?,0,? WHERE '+marker+' ON CONFLICT(realm) DO NOTHING',realm,JSON.stringify(s),realm).run();return get();}
 async function action(q){
  if(!q||!['walk','sign-in','assign','clear','prepare','lay','inspect'].includes(q.op)||!Object.hasOwn(roster,q.actor)||!Number.isSafeInteger(q.rev)||q.rev<0||Object.keys(q).some(k=>!['op','actor','rev','job'].includes(k)))return no('invalid-request');
  if(['walk','sign-in'].includes(q.op)?q.job!==undefined:!Object.hasOwn(plans,q.job))return no('invalid-job');
  const r=await read();if(!r)return no('uninitialized');const s=JSON.parse(r.body),token=JSON.stringify([q.rev,q.op,q.actor,q.job??null]);if(s.last===token)return {...project(s),replayed:true};if(q.rev!==r.rev)return no('stale-revision');
  const k=q.actor,p=s[k],now=s.startMs+s.elapsed,sh=scheduleIntent(shift,0,now);
  const duty=k=>sh?.scheduled&&s.onDuty[k]?.shift===sh.shiftStart&&at(s[k],k);
  if(q.op==='walk'){
   if(p.phase==='arrived')return no('already-arrived');
   s[k]=pilotSceneAdvance(pilotSceneMap(),p,[s[k==='worker'?'inspector':'worker']],{worldMs:now,motionMs:s.elapsed});s.elapsed+=stepMs;
  }else if(q.op==='sign-in'){
   if(!sh?.scheduled||!at(p,k)||s.onDuty[k]?.shift===sh.shiftStart)return no('cannot-sign-in');
   s.onDuty[k]={cid:p.cid,shift:sh.shiftStart,at:now,room};
  }else{
   const j=s.jobs[q.job],duration={assign:1,clear:3,prepare:2,lay:2,inspect:3}[q.op]*60000,finish=now+duration,end=scheduleIntent(shift,0,finish-1);
   if(!duty(k)||!end?.scheduled||end.shiftStart!==sh.shiftStart)return no('outside-duty-or-worksite');
   const checkRole=['assign','inspect'].includes(q.op)?'inspector':'worker';
   if(k!==checkRole)return no('wrong-role');
   let resources={tile:0,adhesive:0};
   if(q.op==='assign'){
    if(j.stage!=='unassigned'||!duty('worker'))return no('worker-or-task-unavailable');
    if(s.stock.tile<j.wanted.tiles||s.stock.adhesive<j.wanted.adhesive)return no('insufficient-materials');
    const reserved=Object.values(s.jobs).some(x=>!['unassigned','accepted'].includes(x.stage));if(reserved)return no('complete-previous-job');
    j.worker=p.cid===s.worker.cid?null:s.worker.cid;j.assignedBy=p.cid;j.stage='assigned';
   }else if(q.op==='clear'){
    if(j.stage!=='assigned'||j.worker!==p.cid)return no('task-not-assigned');
    j.cleared=true;j.stage='cleared';
   }else if(q.op==='prepare'){
    if(j.stage!=='cleared'||!j.cleared||j.worker!==p.cid||s.stock.adhesive<j.wanted.adhesive)return no('surface-or-material-not-ready');
    resources.adhesive=j.wanted.adhesive;j.adhesive+=resources.adhesive;j.stage='prepared';
   }else if(q.op==='lay'){
    if(!['prepared','laying'].includes(j.stage)||j.adhesive!==j.wanted.adhesive||j.worker!==p.cid||s.stock.tile<1)return no('surface-or-material-not-ready');
    resources.tile=1;j.tiles++;j.stage=j.tiles===j.wanted.tiles?'awaiting-inspection':'laying';
   }else{
    if(j.stage==='accepted')return no('already-inspected');
    if(j.stage!=='awaiting-inspection'||j.tiles!==j.wanted.tiles||j.adhesive!==j.wanted.adhesive||!j.cleared||j.worker===p.cid)return no('incomplete-work');
    j.stage='accepted';j.acceptedBy=p.cid;j.acceptedAt=finish;j.affectsProperty=false;
   }
   s.stock.tile-=resources.tile;s.stock.adhesive-=resources.adhesive;
   const cost=resources.tile*price.tile+resources.adhesive*price.adhesive;s.cost+=cost;s.staffMinutes+=duration/60000;s.elapsed+=duration;
   const event={id:j.id+':'+q.op+(q.op==='lay'?':'+j.tiles:''),actor:p.cid,role:p.role,op:q.op,finishedAt:finish,resources,cost,staffMinutes:duration/60000};
   if(j.receipts.includes(event.id))return no('duplicate-work-receipt');
   j.receipts.push(event.id);s.records.push(event);
  }
  s.seq++;s.last=token;const w=await sql('UPDATE construction_pilot_head SET rev=?,body=? WHERE realm=? AND rev=? AND '+marker,s.seq,JSON.stringify(s),realm,r.rev,realm).run();
  return w.meta?.changes===1?project(s):no('concurrent-update');
 }
 return Object.freeze({initialize,get,action});
}
