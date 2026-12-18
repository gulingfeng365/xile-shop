import {cleanerAtLobby,cleanerFirm,cleanerLobbyRoom,cleanerRole,jobAt,shiftMs} from '../../site/city2d-jobs.js';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const blocked=code=>({ok:false,code});
const query=`SELECT h.version, json_extract(h.body,'$.now') AS world_ms,
 p.body AS worker, f.body AS employer,
 presence.room, presence.x, presence.y, presence.vehicle, presence.seen
 FROM society_world h
 JOIN society_entities p ON p.kind='people' AND p.entity_id=?1 AND p.revision<=h.version
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=?4 AND f.revision<=h.version
 LEFT JOIN society_presence presence ON presence.actor=?1 AND presence.seen>?3-5000 AND presence.seen<=?3
 WHERE h.singleton=1 AND h.version=?2 AND json_extract(h.body,'$.format')=2`;

const entry=Object.freeze({firm:cleanerFirm,role:cleanerRole,room:cleanerLobbyRoom,
 task:'清扫营造社一楼门厅',targetKind:'existing-lobby'});
const result=(status,details={})=>({ok:true,readOnly:true,status,entry,...details});

// Authority is resolved by the existing authenticated world entry before
// calling. Server wall time is used only for location sample freshness. This
// status does not mutate a task, issue a receipt or make any payroll promise.
export async function readCleanerWorkStatus(db,authority,{formal=false,serverNowMs}={}){
 if(!formal||authority?.ok!==true||typeof authority.uid!=='string'||!authority.uid||
    !natural(authority.world?.version)||authority.world.version===0||
    !natural(authority.world?.processedMs)||!natural(authority.clock?.worldMs)||
    authority.world.processedMs>authority.clock.worldMs||
    typeof authority.clock.paused!=='boolean'||!natural(serverNowMs))
  return blocked('authority-unavailable');
 try{
  const row=await db.prepare(query).bind(authority.uid,authority.world.version,serverNowMs,String(cleanerFirm)).first();
  if(!row||row.version!==authority.world.version||row.world_ms!==authority.world.processedMs)
   return blocked('snapshot-unavailable');
  const worker=JSON.parse(row.worker),employer=JSON.parse(row.employer);
  const job=jobAt(employer,cleanerRole);
  if(!job?.cleaning||employer.open!==true||employer.sealed)return result('employer-unavailable');
  if(worker.firm!==cleanerFirm||worker.role!==cleanerRole)
   return result(worker.firm==null?'employment-required':'different-employment');
  if(!Array.isArray(employer.staff)||!employer.staff.includes(authority.uid))
   return blocked('staff-unconfirmed');
  if(authority.clock.paused)return result('world-paused');
  const work=worker.work;
  if(work!=null&&(!natural(work.elapsed)||work.elapsed>shiftMs||typeof work.done!=='boolean'))
   return blocked('shift-unconfirmed');
  if(work?.done){
   if(work.escrow!==job.pay)return blocked('reserve-unconfirmed');
   return result(work.elapsed===shiftMs?'settlement-review':'attendance-in-progress',{wageState:'retained-not-paid'});
  }
  const place=row.seen==null?'location-unconfirmed':cleanerAtLobby(row,true)?'lobby-desk':'walk-to-lobby';
  if(place!=='lobby-desk')return result(place);
  if(!natural(worker.energy)||worker.energy<10)return result('rest-required');
  if(!work&&worker.assignment)return result('another-assignment');
  if(work&&(!natural(employer.cash)||employer.cash<job.pay))return result('reserve-unavailable');
  return result(work?'lobby-task-entry':'lobby-shift-entry');
 }catch{return blocked('snapshot-unavailable')}
}
