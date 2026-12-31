// #1086 candidate. Internal only: no public route, no scheduling, no production migration.
// Same canonical database world-version guard; never calls a care/financial mutation.
const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const requestKey=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const waitMs=120*60000,callMs=45*60000,shiftMs=4*3600000,staffFreshMs=12000*50;
const fail=reason=>({ok:false,reason});
const terminal=p=>p?.health===0||p?.deceased===true||p?.lifeStatus==='deceased'||p?.incident?.stage==='dead';
const generation=p=>p?.generation===undefined?1:p?.generation;
const same=(t,p)=>t?.cid===p?.cid&&t?.generation===generation(p);
const pending=t=>t?.status==='waiting'||t?.status==='called';
const live=(t,now)=>pending(t)&&t.expires_ms>now;
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const primary=(firm,f)=>integer(firm,4,755)&&firm%12===4&&f?.city===(firm-4)/12&&f?.sector===4;
function ticketView(t,now){
 if(!t)return null;
 const expired=pending(t)&&t.expires_ms<=now;
 return {ticket:t.ticket,firm:t.firm,status:expired?'expired':t.status,revision:t.revision,
  registeredAt:t.registered_ms,expiresAt:t.expires_ms,calledAt:t.called_ms??null,
  completedAt:t.completed_ms??null};
}
function commandShape(a){
 if(!a||typeof a!=='object'||Array.isArray(a)||!requestKey(a.request)||
    !integer(a.firm,4,755)||a.firm%12!==4||
    !['register','call','cancel','expire','complete'].includes(a.op))return null;
 const fields=a.op==='register'?['op','request','firm']:['op','request','firm','ticket','revision'];
 if(Object.keys(a).length!==fields.length||!fields.every(k=>Object.hasOwn(a,k)))return null;
 if(a.op!=='register'&&(!integer(a.ticket,1)||!integer(a.revision)))return null;
 return Object.fromEntries(fields.map(k=>[k,a[k]]));
}
export function createFormalClinicQueue({db,readAuthority}={}){
 // The caller is an authenticated server owner, never the browser. No owner
 // supplied means no queue operations or data exposure (including reads).
 const hasOwner=typeof readAuthority==='function'&&typeof db?.prepare==='function'&&typeof db?.batch==='function';
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const one=(sql,...args)=>q(sql,...args).first();
 const all=async(sql,...args)=>(await q(sql,...args).all()).results??[];
 const entity=async(kind,id)=>{
  const v=await one('SELECT revision,body FROM society_entities WHERE kind=? AND entity_id=?',kind,String(id));
  const data=parse(v?.body);return data&&integer(v.revision)?{data,revision:v.revision}:null;
 };
 async function canonical(uid,firm){
  if(!key(uid)||!integer(firm,4,755)||firm%12!==4)return null;
  const w=await one("SELECT version,json_extract(body,'$.now') AS now FROM society_world WHERE singleton=1");
  if(!integer(w?.version,1)||!integer(w.now))return null;
  const a=await entity('people',uid),h=await entity('firms',firm);
  if(!a||!h||a.revision>w.version||h.revision>w.version||!key(a.data.cid)||
     !integer(generation(a.data),1)||terminal(a.data)||!primary(firm,h.data))return null;
  return {uid,firm,version:w.version,now:w.now,p:a.data,hospital:h.data};
 }
 async function activeOwner(c,operation='view',ticketNumber=null){
  const e=await readAuthority(Object.freeze({actorId:c.uid,cid:c.p.cid,generation:generation(c.p),
    firmIndex:c.firm,worldVersion:c.version,worldMs:c.now,operation,ticket:ticketNumber}));
  if(e?.scope!=='formal-clinic-queue-owner-v1'||e.formal!==true||e.firmIndex!==c.firm||
     e.worldVersion!==c.version||e.worldMs!==c.now)return null;
  return e;
 }
 function arrival(c,e){
  const a=e.arrival;
  return a?.scope==='official-clinic-arrival-v1'&&a.formal===true&&same(a,c.p)&&
    a.firmIndex===c.firm&&a.worldMs===c.now&&integer(a.arrivedAt)&&a.arrivedAt<=c.now&&a.atCounter===true;
 }
 async function verifiedStaff(c,e){
  if(!Array.isArray(e.duty)||e.duty.length>64)return null;
  const seen=new Set(),seenRole=new Set(),staff=[];
  for(const d of e.duty){
   // Legacy generated slots are not identities. Until a canonical NPC
   // employment/attendance owner exists, admit only actual saved player staff.
   if(d?.scope!=='official-clinic-duty-v1'||d.formal!==true||d.kind!=='player'||
      d.firmIndex!==c.firm||d.worldMs!==c.now||!key(d.actorId)||!key(d.cid)||
      !integer(d.generation,1)||!integer(d.role,0,1)||d.checkedIn!==true)continue;
   const a=await entity('people',d.actorId),p=a?.data,w=p?.work;
   if(!p||a.revision>c.version||!same(d,p)||terminal(p)||p.firm!==c.firm||p.role!==d.role||
      p.suspended||!Array.isArray(c.hospital.staff)||!c.hospital.staff.includes(d.actorId)||
      !w||w.done||w.offSite!==false||!integer(w.last)||w.last>c.now||c.now-w.last>staffFreshMs||
      !integer(w.elapsed)||w.elapsed>=shiftMs||seen.has(d.cid))continue;
   if(seenRole.has(d.role))return null;
   seen.add(d.cid);seenRole.add(d.role);staff.push({uid:d.actorId,cid:d.cid,generation:d.generation,role:d.role});
  }
  return staff;
 }
 async function capacity(c,e){
  const v=e.capacity;
  if(v?.scope!=='official-clinic-capacity-v1'||v.formal!==true||v.firmIndex!==c.firm||
     v.worldVersion!==c.version||v.worldMs!==c.now||v.plotId!=='district-'+c.hospital.city+'-4'||
     !key(v.capacityReceipt)||!integer(v.waitingSeats,0,128)||!integer(v.consultSlots,0,32)||
     !integer(v.equipmentSlots,0,32))return null;
  const staff=await verifiedStaff(c,e);if(!staff)return null;
  return {waitingSeats:v.waitingSeats,slots:Math.min(v.consultSlots,v.equipmentSlots,staff.length),staff};
 }
 const ownerTicket=(t,c)=>t?.actor===c.uid&&same(t,c.p);
 const providerTicket=(t,c)=>t?.provider_actor===c.uid&&t.provider_cid===c.p.cid&&
   t.provider_generation===generation(c.p);
 function readOwnReceipt(c,a,raw){
  if(!raw)return null;
  if(raw.current_life!==1||raw.firm!==a.firm||raw.cid!==c.p.cid||raw.generation!==generation(c.p)||raw.command!==JSON.stringify(a))
   return fail('request-conflict');
  const result=parse(raw.result);
  return result?.ok===true?{...result,replay:true}:fail('receipt-invalid');
 }
 const heads=firm=>one('SELECT revision,serial FROM clinic_queue_heads WHERE firm=?',firm);
 const ticket=(firm,n)=>one('SELECT * FROM clinic_queue_tickets WHERE firm=? AND ticket=?',firm,n);
 // Use the actual canonical entity row, not the persisted ticket's old
 // identity, when calculating live queue order and capacity.
 const patientCurrent="EXISTS(SELECT 1 FROM society_entities p WHERE p.kind='people' AND p.entity_id=t.actor AND json_extract(p.body,'$.cid')=t.cid AND (CASE WHEN json_type(p.body,'$.generation') IS NULL THEN 1 WHEN json_type(p.body,'$.generation')='integer' THEN json_extract(p.body,'$.generation') ELSE -1 END)=t.generation AND COALESCE(json_extract(p.body,'$.health'),100)<>0 AND COALESCE(json_extract(p.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')<>'deceased' AND COALESCE(json_extract(p.body,'$.incident.stage'),'')<>'dead')";
 // Both initial recovery and recovery after a lost batch response must
 // verify the current life in the same SQL snapshot as the private receipt.
 const receipt=(c,a)=>one(`SELECT t.cid,t.generation,t.firm,t.command,t.result,
   ${patientCurrent} AS current_life FROM clinic_queue_receipts t
   WHERE t.actor=? AND t.request_id=?`,c.uid,a.request);
 const state=(firm,now)=>all("SELECT t.* FROM clinic_queue_tickets t WHERE t.firm=? AND t.status IN ('waiting','called') AND t.expires_ms>? AND "+patientCurrent+" ORDER BY t.ticket LIMIT 161",firm,now);
 async function careReceipt(c,e,t){
  const evidence=e.care;
  if(evidence?.scope!=='official-clinic-queue-care-v1'||evidence.formal!==true||evidence.committed!==true||
     evidence.firmIndex!==c.firm||evidence.worldVersion!==c.version||evidence.worldMs!==c.now||
     evidence.ticket!==t.ticket||evidence.requestId!==t.care_request||evidence.actorId!==t.actor||
     evidence.cid!==t.cid||evidence.generation!==t.generation||evidence.providerCid!==t.provider_cid||
     evidence.providerGeneration!==t.provider_generation||evidence.providerRole!==t.provider_role)return null;
  const row=await one('SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?',t.actor,t.care_request);
  const a=parse(row?.command);
  const link=await one('SELECT * FROM clinic_queue_care_links WHERE firm=? AND ticket=?',c.firm,t.ticket);
  if(!link||link.actor!==t.actor||link.cid!==t.cid||link.generation!==t.generation||link.request_id!==t.care_request||
     link.provider_actor!==t.provider_actor||link.provider_cid!==t.provider_cid||link.provider_generation!==t.provider_generation||
     link.provider_role!==t.provider_role||link.world_version!==row?.version||link.world_ms!==row?.world_ms)return null;
  if(row?.delta!==-12||!integer(row.version,1,c.version)||!integer(row.world_ms,t.called_ms,t.expires_ms)||
     a?.type!=='clinic'||a.firm!==c.firm||a.request!==t.care_request)return null;
  const p=await entity('people',t.actor);
  if(!p||p.revision>c.version||!same(t,p.data)||terminal(p.data))return null;
  const existing=Array.isArray(p.data.formalClinicReceipts)?p.data.formalClinicReceipts.find(x=>
    x?.schema==='world63-formal-clinic-receipt-v1'&&x.formal===true&&x.requestId===t.care_request&&
    x.cid===t.cid&&x.generation===t.generation&&x.firmId===c.firm&&x.city===c.hospital.city&&
    x.worldMs===row.world_ms&&x.amount===12&&x.currency==='联邦币'&&x.stockUsed===1&&
    x.hospitalPresenceVerified===true&&x.arrivalVerified===true&&x.providerVerified===true&&
    x.providerRole===t.provider_role&&x.settlement==='existing-society-receipt'):null;
  return existing?{worldMs:row.world_ms}:null;
 }
 async function command(uid,input){
  if(!hasOwner)return fail('owner-unavailable');
  const a=commandShape(input);if(!a)return fail('invalid-command');
  let c;
  try{
   c=await canonical(uid,a.firm);if(!c)return fail('formal-actor-or-hospital-unavailable');
   // Exact existing receipts are recoverable by the authenticated same life
   // even when the short physical scene/resource lease has since expired.
   // A missing receipt still enters the full current owner gate below.
   const prior=readOwnReceipt(c,a,await receipt(c,a));if(prior)return prior;
   const e=await activeOwner(c,a.op,a.ticket??null);if(!e)return fail('owner-unverified');
   const cap=await capacity(c,e),head=await heads(c.firm),rev=head?.revision??0,serial=head?.serial??0;
   if(!integer(rev)||!integer(serial)||rev>=Number.MAX_SAFE_INTEGER||serial>=Number.MAX_SAFE_INTEGER)return fail('queue-version-unavailable');
   const rows=await state(c.firm,c.now);if(rows.length>160)return fail('queue-overflow');
   const waiting=rows.filter(t=>t.status==='waiting'),called=rows.filter(t=>t.status==='called');
   let t=a.op==='register'?null:await ticket(c.firm,a.ticket),result,mutation,newSerial=serial;
   const open=c.hospital.open===true&&!c.hospital.sealed;
   if(a.op==='register'||a.op==='call'){
    if(!open||!cap||cap.slots<1)return fail('formal-capacity-unavailable');
    if(!integer(c.hospital.stock,1))return fail('care-stock-unavailable');
   }
   if(a.op==='register'){
    if(!arrival(c,e))return fail('formal-arrival-unverified');
    if(cap.staff.some(x=>x.uid===uid))return fail('on-duty-provider-cannot-register');
    if(!cap.waitingSeats||waiting.length>=cap.waitingSeats)return fail('waiting-capacity-full');
    if(!integer(c.now+waitMs))return fail('clock-overflow');
    const previous=await one("SELECT * FROM clinic_queue_tickets WHERE actor=? AND cid=? AND generation=? AND status IN ('waiting','called')",uid,c.p.cid,generation(c.p));
    if(previous&&(previous.firm!==c.firm||live(previous,c.now)))return fail('active-ticket-or-other-clinic-expiry');
    newSerial=serial+1;
    t={firm:c.firm,ticket:newSerial,status:'waiting',revision:0,registered_ms:c.now,expires_ms:c.now+waitMs};
    mutation=q("INSERT INTO clinic_queue_tickets(firm,ticket,actor,cid,generation,status,revision,registered_ms,expires_ms) VALUES(?,?,?,?,?,'waiting',0,?,?)",c.firm,t.ticket,uid,c.p.cid,generation(c.p),c.now,t.expires_ms);
    result={ok:true,ticket:ticketView(t,c.now)};
   }else{
    if(!t||t.revision!==a.revision)return fail('ticket-revision-conflict');
    if(a.op==='call'){
     const staff=cap.staff.find(x=>x.uid===uid&&same(x,c.p));
     if(!staff||t.actor===uid)return fail('provider-unverified');
     if(!live(t,c.now)||t.status!=='waiting'||waiting[0]?.ticket!==t.ticket)return fail('not-fifo-head');
     if(called.length>=cap.slots||called.some(x=>x.provider_actor===uid))return fail('consult-capacity-full');
     if(!integer(c.now+callMs))return fail('clock-overflow');
     // Exact request id for the original clinic route. This queue never sends it.
     const careRequest='clinicq-'+c.firm+'-'+t.ticket;
     mutation=q("UPDATE clinic_queue_tickets SET status='called',revision=revision+1,called_ms=?,expires_ms=?,provider_actor=?,provider_cid=?,provider_generation=?,provider_role=?,care_request=? WHERE firm=? AND ticket=? AND revision=? AND status='waiting'",
      c.now,c.now+callMs,uid,staff.cid,staff.generation,staff.role,careRequest,c.firm,t.ticket,t.revision);
     result={ok:true,ticket:ticketView({...t,status:'called',revision:t.revision+1,called_ms:c.now,expires_ms:c.now+callMs},c.now)};
    }else if(a.op==='expire'){
     if(!ownerTicket(t,c)||!pending(t)||t.expires_ms>c.now)return fail('not-own-expired-ticket');
     // The common sweep persists this exact expired ticket atomically.
     result={ok:true,ticket:ticketView({...t,status:'expired',revision:t.revision+1},c.now)};
    }else if(a.op==='cancel'){
     if(!ownerTicket(t,c)||!live(t,c.now))return fail('not-own-active-ticket');
     // Called appointments are not silently cancelled after possible care.
     // The real care owner must attest absent settlement and the canonical
     // receipt must still be absent under the same world-version fence.
     if(t.status==='called'){
      const v=e.care;
      if(v?.scope!=='official-clinic-queue-care-v1'||v.formal!==true||v.committed!==false||
         v.firmIndex!==c.firm||v.worldVersion!==c.version||v.worldMs!==c.now||v.ticket!==t.ticket||
         v.requestId!==t.care_request||v.actorId!==uid||!same(v,c.p)||
         await one('SELECT 1 AS present FROM society_receipts WHERE actor=? AND request_id=?',uid,t.care_request))
       return fail('called-care-status-unverified');
     }
     mutation=q("UPDATE clinic_queue_tickets SET status='cancelled',revision=revision+1 WHERE firm=? AND ticket=? AND revision=? AND status IN ('waiting','called')",c.firm,t.ticket,t.revision);
     result={ok:true,ticket:ticketView({...t,status:'cancelled',revision:t.revision+1},c.now)};
    }else{
     if(!providerTicket(t,c)||!['called','expired'].includes(t.status)||!integer(t.called_ms))return fail('not-assigned-provider');
     const p=await careReceipt(c,e,t);if(!p)return fail('canonical-care-receipt-unverified');
     // Exclude this ticket from the sweep so one exact transition/receipt wins.
     mutation=q("UPDATE clinic_queue_tickets SET status='completed',revision=revision+1,completed_ms=? WHERE firm=? AND ticket=? AND revision=? AND status IN ('called','expired')",p.worldMs,c.firm,t.ticket,t.revision);
     result={ok:true,ticket:ticketView({...t,status:'completed',revision:t.revision+1,completed_ms:p.worldMs},c.now)};
    }
   }
   const ignore=a.op==='complete'?a.ticket:-1;
   const signed=e.ownerEvidence==='signed-clinic-evidence-v1';
   if(signed&&(!integer(e.checkedRealMs,1)||!integer(e.validUntilRealMs,e.checkedRealMs+1)))return fail('owner-evidence-invalid');
   const receiptWrite=signed?
    q("INSERT INTO clinic_queue_receipts VALUES(?,?,?,?,?,?,?,?,CASE WHEN CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) BETWEEN ? AND ? THEN ? ELSE -1 END,?)",
      uid,a.request,c.p.cid,generation(c.p),c.firm,JSON.stringify(a),JSON.stringify(result),rev+1,e.checkedRealMs-2,e.validUntilRealMs-1,c.version,c.now):
    q('INSERT INTO clinic_queue_receipts VALUES(?,?,?,?,?,?,?,?,?,?)',uid,a.request,c.p.cid,generation(c.p),c.firm,JSON.stringify(a),JSON.stringify(result),rev+1,c.version,c.now);
   await db.batch([
    q('INSERT OR IGNORE INTO clinic_queue_heads(firm,revision,serial) VALUES(?,0,0)',c.firm),
    receiptWrite,
    q("UPDATE clinic_queue_tickets AS t SET status='invalidated',revision=revision+1 WHERE firm=? AND ticket<>? AND status IN ('waiting','called') AND NOT "+patientCurrent,c.firm,ignore),
    q("UPDATE clinic_queue_tickets SET status='expired',revision=revision+1 WHERE firm=? AND ticket<>? AND status IN ('waiting','called') AND expires_ms<=?",c.firm,ignore,c.now),
    ...(mutation?[mutation]:[]),
    q('UPDATE clinic_queue_heads SET revision=?,serial=? WHERE firm=? AND revision=?',rev+1,newSerial,c.firm,rev)
   ]);
   return result;
  }catch{
   // Ambiguous transport result: recover only the exact committed request.
   // Never retry with a new request or expose SQL/errors/actor identities.
   if(c){try{const prior=readOwnReceipt(c,a,await receipt(c,a));if(prior)return prior}catch{}}
   return fail('queue-conflict-or-unavailable');
  }
 }
 async function view(uid,firm){
  if(!hasOwner)return fail('owner-unavailable');
  try{
   const c=await canonical(uid,firm);if(!c)return fail('formal-actor-or-hospital-unavailable');
   const initial=await heads(firm),queueRevision=initial?.revision??0,serial=initial?.serial??0;
   if(!integer(queueRevision)||!integer(serial))return fail('queue-version-unavailable');
   const e=await activeOwner(c);if(!e)return fail('owner-unverified');
   const cap=await capacity(c,e);
   const mine=await all('SELECT * FROM clinic_queue_tickets WHERE firm=? AND actor=? AND cid=? AND generation=? ORDER BY ticket DESC LIMIT 12',firm,uid,c.p.cid,generation(c.p));
   const rows=await state(firm,c.now);
   if(rows.length>160)return fail('queue-overflow');
   const waiting=rows.filter(x=>x.status==='waiting'),called=rows.filter(x=>x.status==='called');
   const staff=cap?.staff.find(x=>x.uid===uid&&same(x,c.p));
   // Queue mutations update their independent head without changing the
   // canonical world version. Read both revisions in one final snapshot.
   const snapshot=await one("SELECT w.version, json_extract(w.body,'$.now') AS now, COALESCE(h.revision,0) AS queue_revision, COALESCE(h.serial,0) AS serial, CAST((julianday('now')-2440587.5)*86400000 AS INTEGER) AS real_ms, EXISTS(SELECT 1 FROM clinic_queue_tickets t WHERE t.actor=? AND t.cid=? AND t.generation=? AND t.status IN ('waiting','called') AND (t.firm<>? OR t.expires_ms>?)) AS own_blocked FROM society_world w LEFT JOIN clinic_queue_heads h ON h.firm=? WHERE w.singleton=1",uid,c.p.cid,generation(c.p),firm,c.now,firm);
   if(snapshot?.version!==c.version||snapshot.now!==c.now)return fail('world-snapshot-changed');
   if(snapshot.queue_revision!==queueRevision||snapshot.serial!==serial)return fail('queue-snapshot-changed');
   const signed=e.ownerEvidence==='signed-clinic-evidence-v1';
   if(signed&&(!integer(e.checkedRealMs,1)||!integer(e.validUntilRealMs,e.checkedRealMs+1)||!integer(snapshot.real_ms,e.checkedRealMs-2,e.validUntilRealMs-1)))return fail('owner-evidence-expired');
   const available=c.hospital.open===true&&!c.hospital.sealed&&!!cap&&cap.slots>0&&integer(c.hospital.stock,1);
   // Admission readiness is advisory only. A fresh command still validates
   // physical arrival, actor, stock, queue CAS, and capacity under its owner.
   const myActive=snapshot.own_blocked===1;
   const registrationReadiness=!cap?'capacity-unverified':!available?'unavailable':staff?'on-duty-provider':myActive?'active-ticket':
      waiting.length>=cap.waitingSeats?'waiting-full':!arrival(c,e)?'arrival-unverified':'ready';
   return {ok:true,firm,worldVersion:c.version,worldMs:c.now,queueRevision,ownTickets:mine.map(t=>ticketView(t,c.now)),
    available,capacityEvidence:cap?'verified':'unknown',registrationReadiness,
    waiting:waiting.length,called:called.length,waitingSeats:cap?.waitingSeats??null,consultSlots:cap?.slots??null,
    ...(staff?{nextTicket:waiting[0]?.ticket??null}:{}),
    // Private owner may read its assigned lease; public views never get
    // another character's UID/CID/health, internal care request or provider.
   };
  }catch{return fail('queue-unavailable')}
 }
 // Server-only lease for invoking the *existing* clinic transaction. Do
 // not serialize this return value to a player. The owner must include the
 // exact fence in the same society_receipts atomic D1 batch, not run it as
 // advisory preflight. No care or state mutation is performed here.
 async function careLease(uid,firm,n){
  if(!hasOwner)return fail('owner-unavailable');
  if(!integer(n,1))return fail('invalid-ticket');
  try{
   const c=await canonical(uid,firm);if(!c)return fail('formal-actor-or-hospital-unavailable');
   const e=await activeOwner(c,'care-lease',n);if(!e)return fail('owner-unverified');
   const cap=await capacity(c,e),t=await ticket(firm,n);
   if(c.version>=Number.MAX_SAFE_INTEGER||!cap||cap.slots<1||!arrival(c,e)||c.hospital.open!==true||c.hospital.sealed||!integer(c.hospital.stock,1)||
      !ownerTicket(t,c)||t.status!=='called'||!live(t,c.now)||
      !cap.staff.some(x=>x.uid===t.provider_actor&&x.cid===t.provider_cid&&x.generation===t.provider_generation&&x.role===t.provider_role))
    return fail('care-lease-unverified');
   const activeCalls=(await state(firm,c.now)).filter(x=>x.status==='called').slice(0,cap.slots);
   if(!activeCalls.some(x=>x.ticket===n))return fail('care-capacity-unverified');
   if(!await one("SELECT 1 AS current FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=?",c.version,c.now))
    return fail('world-snapshot-changed');
   return {ok:true,scope:'internal-clinic-queue-care-lease-v1',requestId:t.care_request,
    expectedProvider:{kind:'player',actorId:t.provider_actor,cid:t.provider_cid,generation:t.provider_generation,role:t.provider_role},
    providerRole:t.provider_role,worldVersion:c.version,worldMs:c.now,
    link:{sql:'INSERT INTO clinic_queue_care_links VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
     bind:[firm,n,uid,c.p.cid,generation(c.p),t.care_request,t.provider_actor,t.provider_cid,t.provider_generation,t.provider_role,c.version+1,c.now]},
    fence:{sql:"EXISTS(SELECT 1 FROM clinic_queue_tickets t JOIN society_world w ON w.singleton=1 WHERE t.firm=? AND t.ticket=? AND t.actor=? AND t.cid=? AND t.generation=? AND t.revision=? AND t.status='called' AND t.expires_ms>? AND t.provider_actor=? AND t.provider_cid=? AND t.provider_generation=? AND t.provider_role=? AND t.care_request=? AND w.version=? AND json_extract(w.body,'$.now')=?)",
     bind:[firm,n,uid,c.p.cid,generation(c.p),t.revision,c.now,t.provider_actor,t.provider_cid,t.provider_generation,t.provider_role,t.care_request,c.version,c.now]}};
  }catch{return fail('care-lease-unavailable')}
 }
 return {command,view,careLease};
}
