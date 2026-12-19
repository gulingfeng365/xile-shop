// Managed testing only. Not imported by the app, not an employment or payroll
// adapter. The actor must come from the calling preview's authenticated session.
import {readClock} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';
import {readWorld63Epoch} from '../development/society/world63-visual-return.mjs';
import {cleanerAtLobby,cleanerFirm,cleanerRole,cleanerLobbyRoom,jobAt} from '../site/city2d-jobs.js';
import {createCleanerLobbyShiftEvidence} from './cleaner-lobby-shift-evidence.mjs';
import {cleanerLobbyStain as target} from './cleaner-lobby-work-order-fixture.mjs';

export function isolatedCleanerSceneReceipt(env,{actor,managed}={}){
 const db=env?.db;
 if(env?.SOCIETY!=='sandbox'||managed!==true||typeof db?.location!=='function'||db.location()!==null||
    typeof actor!=='string'||!actor)throw Error('Managed in-memory cleaner evidence only');
 const recent=db.prepare("SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>?");
 const tail=db.prepare("SELECT request_id,command,version,world_ms,delta FROM society_receipts WHERE actor=? AND version<=? AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type') IN ('apply','quit','start','cancel','handover','continueLife') ORDER BY version DESC LIMIT 24");
 function get(q){
  const exists=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='isolated_cleaner_scene_receipt'").get();
  return exists?db.prepare('SELECT body FROM isolated_cleaner_scene_receipt WHERE subject=? AND epoch=? AND generation=? AND start_version=?').get(actor,q.epoch,q.generation,q.startVersion):null;
 }
 async function readCompletion(){
  const q=await read(),row=q&&get(q);
  if(!row)return null;
  let r;try{r=JSON.parse(row.body)}catch{return null}
  if(r?.kind!=='isolated.cleaner-scene-receipt'||r.subject!==actor||r.epoch!==q.epoch||r.generation!==q.generation||
     r.firm!==cleanerFirm||r.role!==cleanerRole||r.room!==cleanerLobbyRoom||r.target!==target.id||
     r.startRequest!==q.startReceipt||r.startVersion!==q.startVersion||
     !Number.isSafeInteger(r.completedAt)||r.completedAt<q.start.world_ms)return null;
  return Object.freeze({status:'complete',completedAt:r.completedAt});
 }
 const clock=()=>readClock({...env,WORLD63_DUAL_PHASE:'isolated-v1'});
 const fail=code=>({ok:false,code});
 let ticket=null;
 async function read(){
  const {state,version}=await readState(env.XILE_DB),p=state?.people?.[actor],f=state?.firms?.[cleanerFirm],w=p?.work;
  if(!p||p.firm!==cleanerFirm||p.role!==cleanerRole||!Array.isArray(f?.staff)||f.staff.filter(k=>k===actor).length!==1||
     p.suspended||f.open!==true||f.sealed||!jobAt(f,cleanerRole)?.cleaning||!w||w.done!==false)return null;
  const generation=p.generation??1;if(!Number.isSafeInteger(generation)||generation<1)return null;
  const epoch=await readWorld63Epoch(env.XILE_DB);if(!epoch)return null;
  const rows=tail.all(actor,version).map(q=>({...q,a:JSON.parse(q.command)}));
  const [start]=rows;
  const apply=rows.slice(1).find(q=>['apply','quit','continueLife'].includes(q.a.type));
  if(!start||start.delta!==0||start.a.type!=='start'||start.a.request!==start.request_id||
     start.world_ms<epoch.world_ms||start.world_ms>w.last||!apply||apply.delta!==0||apply.a.type!=='apply'||
     apply.a.firm!==cleanerFirm||apply.a.role!==cleanerRole||apply.a.request!==apply.request_id||
     apply.world_ms<epoch.world_ms||apply.world_ms>start.world_ms)return null;
  return {epoch:epoch.request_id+'@'+epoch.world_ms,generation,start,
   firm:cleanerFirm,role:cleanerRole,startReceipt:start.request_id,startVersion:start.version,active:true}
 }
 const key=q=>JSON.stringify([q.epoch,q.generation,q.startReceipt,q.startVersion]);
 async function current(){
  const q=await read();if(!q)return null;
  if(ticket?.key!==key(q)){
   const k=key(q),bench=createCleanerLobbyShiftEvidence(async who=>{
    if(who!==actor)return null;
    const fresh=await read();
    return fresh&&key(fresh)===k?fresh:null
   });
   ticket={key:k,bench};
  }
  return {q,bench:ticket.bench}
 }
 async function present(){
  const c=await clock(),s=recent.get(actor,Date.now()-5000);
  return !c.paused&&cleanerAtLobby(s,true)&&Math.hypot(s.x-target.x,s.y-target.y)<=26?{...s,worldMs:c.worldMs,paused:false}:null
 }
 async function sample(){
  const active=await current();if(!active)return fail('no-certified-active-shift');
  const spot=await present();if(!spot)return fail('scene-not-current');
  return active.bench.sample(actor,spot)
 }
 async function step(op){
  if(!['claim','complete'].includes(op))return fail('not-a-scene-action');
  const active=await current();if(!active)return fail('no-certified-active-shift');
  if(!await present())return fail('scene-not-current');
  const {q,bench}=active,prior=get(q);
  if(prior)return op==='complete'?{ok:true,replay:true,receipt:JSON.parse(prior.body)}:fail('scene-work-already-closed');
  const result=await bench.dispatch(actor,target.id,op);
  if(!result.ok||op!=='complete')return result;
  const fresh=await read(),scene=await present();
  const evidence=result.receipt;
  if(!fresh||key(fresh)!==key(q)||!scene||evidence?.kind!=='isolated.lobby-task-completed'||
     evidence.targetId!==target.id||evidence.shiftReceipt!==q.startReceipt||evidence.shiftVersion!==q.startVersion||
     !Number.isSafeInteger(evidence.completedAt)||evidence.completedAt<q.start.world_ms||evidence.completedAt>scene.worldMs)
   return fail('missing-scene-or-shift-proof');
  const receipt={kind:'isolated.cleaner-scene-receipt',subject:actor,epoch:q.epoch,generation:q.generation,
   firm:cleanerFirm,role:cleanerRole,room:cleanerLobbyRoom,target:target.id,
   startRequest:q.startReceipt,startVersion:q.startVersion,completedAt:evidence.completedAt};
 db.exec("CREATE TABLE IF NOT EXISTS isolated_cleaner_scene_receipt(subject TEXT, epoch TEXT, generation INTEGER, start_version INTEGER, body TEXT, PRIMARY KEY(subject,epoch,generation,start_version))");
  const encoded=JSON.stringify(receipt),write=db.prepare('INSERT OR IGNORE INTO isolated_cleaner_scene_receipt VALUES(?,?,?,?,?)')
   .run(actor,q.epoch,q.generation,q.startVersion,encoded);
  return {ok:true,replay:write.changes===0,receipt:JSON.parse(get(q).body)}
 }
 return Object.freeze({sample,step,readCompletion});
}
