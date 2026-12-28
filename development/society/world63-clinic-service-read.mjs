// #1086 read-only authenticated presentation of the existing formal
// hospital and (when genuinely authorized) the original queue. No routes,
// DDL, appointments, fee, stock or health mutations are introduced here.
import {createFormalClinicQueue} from './world63-formal-clinic-queue.mjs';
export const clinicServiceReadAuthority=Symbol('server-internal formal clinic read authority');
const nat=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const key=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v;
const unknownQueue=reason=>({status:'unverified',capacityEvidence:'unknown',registrationReadiness:reason,
 waiting:null,called:null,waitingSeats:null,verifiedConsultSlots:null,ownTickets:null});
const fail=reason=>({ok:false,reason});
const validFirm=n=>nat(n,4,755)&&n%12===4;
function projectQueue(q,firm,version,worldMs){
 if(!q?.ok||q.firm!==firm||q.worldVersion!==version||q.worldMs!==worldMs||!nat(q.queueRevision)||
    !nat(q.waiting,0,160)||!nat(q.called,0,160)||q.waiting+q.called>160||!Array.isArray(q.ownTickets)||q.ownTickets.length>12)return unknownQueue('owner-unverified');
 const tickets=[];
 for(const t of q.ownTickets){
  if(t.firm!==firm||!nat(t.ticket,1)||!nat(t.revision)||!['waiting','called','cancelled','expired','completed','invalidated'].includes(t.status)||
     !nat(t.registeredAt)||!nat(t.expiresAt,t.registeredAt)||t.calledAt!==null&&!nat(t.calledAt,t.registeredAt)||
     t.completedAt!==null&&!nat(t.completedAt,t.registeredAt))return unknownQueue('owner-unverified');
  tickets.push({ticket:t.ticket,firm,status:t.status,revision:t.revision,registeredAt:t.registeredAt,expiresAt:t.expiresAt,calledAt:t.calledAt,completedAt:t.completedAt});
 }
 const known=q.capacityEvidence==='verified'&&nat(q.waitingSeats,0,128)&&nat(q.consultSlots,0,32);
 const readiness=['unavailable','on-duty-provider','active-ticket','waiting-full','arrival-unverified','ready'].includes(q.registrationReadiness)?q.registrationReadiness:'owner-unverified';
 return {status:known?'verified':'unverified',capacityEvidence:known?'verified':'unknown',
  registrationReadiness:known?readiness:'capacity-unverified',queueRevision:q.queueRevision,
  waiting:q.waiting,called:q.called,waitingSeats:known?q.waitingSeats:null,
  verifiedConsultSlots:known?q.consultSlots:null,ownTickets:tickets};
}
export function createClinicServiceRead({authority,db,readQueueAuthority}={}){
 if(authority!==clinicServiceReadAuthority||typeof db?.prepare!=='function')return null;
 // Instantiate only the original queue over the exact canonical DB passed
 // to this trusted server owner. No callback means not even a queue SQL read.
 const queue=typeof readQueueAuthority==='function'?createFormalClinicQueue({db,readAuthority:readQueueAuthority}):null;
 const one=(sql,...v)=>db.prepare(sql).bind(...v).first();
 async function snapshot(uid,firm){
  return one(`SELECT w.version,json_extract(w.body,'$.now') world_ms,json_extract(w.body,'$.format') format,
   a.revision actor_revision,json_extract(a.body,'$.cid') cid,
   CASE WHEN json_type(a.body,'$.generation') IS NULL THEN 1
     WHEN json_type(a.body,'$.generation')='integer' THEN json_extract(a.body,'$.generation') ELSE -1 END generation,
   CASE WHEN json_extract(a.body,'$.health')=0 OR json_extract(a.body,'$.deceased')=1 OR json_extract(a.body,'$.lifeStatus')='deceased' OR json_extract(a.body,'$.incident.stage')='dead' THEN 1 ELSE 0 END terminal,
   h.revision hospital_revision,json_extract(h.body,'$.city') city,json_extract(h.body,'$.sector') sector,
   json_extract(h.body,'$.open') open,json_extract(h.body,'$.sealed') sealed,json_extract(h.body,'$.stock') stock,json_extract(h.body,'$.cash') cash
   FROM society_world w
   LEFT JOIN society_entities a ON a.kind='people' AND a.entity_id=?
   LEFT JOIN society_entities h ON h.kind='firms' AND h.entity_id=?
   WHERE w.singleton=1`,uid,String(firm));
 }
 return async function read(auth,uid,firm){
  // Auth is the output of the current authenticated readAuthority owner,
  // not a client request or user-selectable account.
  if(!auth?.ok||auth.uid!==uid||!key(uid)||!validFirm(firm)||!nat(auth.world?.version,1)||!nat(auth.world?.processedMs))return fail('authority-unavailable');
  try{
   const before=await snapshot(uid,firm);
   if(!before||before.format!==2||before.version!==auth.world.version||before.world_ms!==auth.world.processedMs)return fail('world-snapshot-changed');
   if(!nat(before.hospital_revision,1,before.version)||before.city!==(firm-4)/12||before.sector!==4)return fail('hospital-unverified');
   const role=nat(before.actor_revision,1,before.version)&&key(before.cid)&&nat(before.generation,1)&&before.terminal!==1;
   const stock=nat(before.stock)?before.stock>0:null;
   const open=before.open===1&&before.sealed!==1;
   const ordinaryCare=stock===null||!nat(before.cash)?'unverified':!open?'closed':!stock?'stock-unavailable':'facility-open';
   let status=unknownQueue(role?'owner-unverified':'identity-unverified');
   if(queue&&role){
    status=projectQueue(await queue.view(uid,firm),firm,before.version,before.world_ms);
    // Even a valid queue read must be paired with the same actual facility
    // and authenticated character snapshot; never present stale access.
    const after=await snapshot(uid,firm);
    if(JSON.stringify(after)!==JSON.stringify(before))return fail('world-snapshot-changed');
   }
   return {ok:true,scope:'formal-clinic-service-read-v1',readOnly:true,firm,city:before.city,
    worldVersion:before.version,worldMs:before.world_ms,identityVerified:role,
    ordinaryCare:{status:ordinaryCare,stockAvailable:stock,existingFee:12,currency:'联邦币',notAnAuthorization:true},
    queue:status,authorizesAdmission:false,authorizesCare:false,writes:0};
  }catch{return fail('hospital-unverified')}
 };
}
