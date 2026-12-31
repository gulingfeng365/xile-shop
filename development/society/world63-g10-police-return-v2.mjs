// Independent, default-off #1085 successor. Internal only, no HTTP entry.
// Reuses original formal employee/field selection, the original resolver and
// original return walking verifier. It neither appoints nor dispatches anyone.
export const policeReturnV2Enabled=false;
export const policeReturnV2Authority=Symbol('existing owner return transaction');
const contract='world63-police-return-v2',receiptKey='lastReturnV2';
const natural=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>natural(n)&&n>0;
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:/-]{1,128}$/.test(x);
const request=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const point=x=>record(x)&&Number.isSafeInteger(x.x)&&Number.isSafeInteger(x.y);
const freshSeen=(spot,realNow)=>natural(realNow)&&natural(spot?.seen)&&spot.seen<=realNow&&realNow-spot.seen<=5000;
const scope=p=>positive(p?.generation)&&key(p.cid)?[p.generation,p.cid]:null;
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a[0]===b[0]&&a[1]===b[1];
const clockOK=c=>c?.protocol==='world63-dual-phase-v1'&&c.paused===false&&natural(c.worldMs)&&natural(c.motionMs)&&natural(c.revision);
const sameClock=(a,b)=>clockOK(a)&&clockOK(b)&&['worldMs','motionMs','revision'].every(k=>a[k]===b[k]);
const person=(s,id)=>Object.hasOwn(s?.people??{},id)?s.people[id]:null;
const okScope=(p,a)=>same(scope(p),a);
const rootOf=p=>p?.privatePoliceService===undefined?{}:record(p.privatePoliceService)?p.privatePoliceService:null;
const accepted=(authority)=>authority===policeReturnV2Authority;
const deny=code=>({ok:false,code});
const context=(s,id,worldKey)=>key(id)&&key(worldKey)&&natural(s?.now)&&person(s,id);
const anchorValid=(r,p,worldKey)=>record(r)&&r.contract===contract&&r.worldKey===worldKey&&okScope(p,r.scope)&&
 r.firm===p.firm&&r.role===p.role&&positive(r.number)&&natural(r.shiftLast)&&natural(r.shiftElapsed)&&
 natural(p.work?.last)&&natural(p.work?.elapsed)&&p.work.last>=r.shiftLast&&p.work.elapsed>=r.shiftElapsed;
const clone=structuredClone;

export function createPoliceReturnV2({policeEmployee,fieldFor,sameIdentity,legacy}={}){
 if([policeEmployee,fieldFor,sameIdentity,legacy?.beginPoliceReturn,legacy?.returningOnFoot,
  legacy?.acceptPoliceReturn,legacy?.policeReturnView].some(f=>typeof f!=='function'))throw TypeError('existing legal and return functions required');
 const captures=new WeakMap(),completions=new WeakMap();
 function pending(s,id,worldKey){
  const p=context(s,id,worldKey),r=p?.work?.policeReturn;
  if(!p||!anchorValid(r,p,worldKey)||policeEmployee(s,id,s.now)!==r.city||p.work.policeDispatch||
    p.work.post?.until>s.now||!natural(r.resolvedAt)||!natural(r.until)||s.now<r.resolvedAt||s.now>r.until)return null;
  return {p,r};
 }
 function capture({s,id,worldKey,command,spot,clock},authority){
  if(!accepted(authority))return deny('authority');
  const p=context(s,id,worldKey),city=p&&policeEmployee(s,id,s.now),f=p&&fieldFor(s,id,s.now);
  const c=f?.call,d=c?.dispatch,q=f&&person(s,f.caller);
  if(!p||city==null||!scope(p)||!record(p.work)||rootOf(p)===null||
   command?.type!=='legal'||command.op!=='resolveCall'||!request(command.request)||
   !positive(command.number)||command.number!==c?.number||c!==q?.policeCall||d?.actor!==id||
   !okScope(p,d.actorScope)||!okScope(q,c.subjectScope)||!natural(d.arrivedAt)||
   !natural(d.dispatchAt)||!natural(d.departedAt)||d.resolvedAt!=null||d.interruptedAt!=null||
   !clockOK(clock)||clock.worldMs!==s.now||spot?.room!=='street'||!point(spot)||
   d.departure?.revision!==clock.revision||!natural(d.departure?.motionMs)||d.departure.motionMs>clock.motionMs)
   return deny('not-existing-assignment');
  // Only the original accepted reducer can complete this same in-process
  // token. Client values cannot manufacture it or bridge another transaction.
  const token={};
  captures.set(token,{s,p,c,d,q,city,id,worldKey,request:command.request,
   scope:scope(p),firm:p.firm,role:p.role,work:p.work,shiftLast:p.work.last,shiftElapsed:p.work.elapsed,
   clock:clone(clock),spot:{room:spot.room,x:spot.x,y:spot.y},
   stages:[c.number,c.at,d.dispatchAt,d.departedAt,d.arrivedAt,d.until]});
  return {ok:true,privateOnly:true,token};
 }
 function afterResolve({s,id,worldKey,command,clock,token},authority){
  if(!accepted(authority))return deny('authority');
  const a=captures.get(token);if(!a)return deny('capture');captures.delete(token);
  const p=person(s,id),{c,d}=a;
  if(a.s!==s||a.p!==p||a.id!==id||a.worldKey!==worldKey||command?.type!=='legal'||command.op!=='resolveCall'||
   command.request!==a.request||command.number!==c.number||a.work!==p?.work||p.firm!==a.firm||p.role!==a.role||
   !okScope(p,a.scope)||!okScope(a.q,c.subjectScope)||a.q.policeCall!==c||c.dispatch!==d||
   policeEmployee(s,id,s.now)!==a.city||p.work.policeDispatch||p.work.post?.until>s.now||
   d.actor!==id||!same(d.actorScope,a.scope)||d.resolvedAt!==s.now||d.interruptedAt!=null||
   !sameClock(a.clock,clock)||clock.worldMs!==s.now||
   [c.number,c.at,d.dispatchAt,d.departedAt,d.arrivedAt,d.until].some((v,i)=>v!==a.stages[i]))
   return deny('not-original-resolution');
  const next=clone(p);delete next.work.policeReturn;
  legacy.beginPoliceReturn(next,c,a.spot,clock,a.city,a.request);
  const r=next.work?.policeReturn;
  if(!record(r)||r.number!==c.number||r.resolution!==a.request||r.resolvedAt!==s.now||!same(r.scope,a.scope))return deny('legacy-anchor');
  Object.assign(r,{contract,worldKey,firm:a.firm,shiftLast:a.shiftLast,shiftElapsed:a.shiftElapsed});
  return {ok:true,privateOnly:true,anchor:r};
 }
 function attendance({s,id,worldKey,spot,clock,realNow},authority){
  if(!accepted(authority))return false;
  const a=pending(s,id,worldKey);
  return !!(a&&clockOK(clock)&&clock.worldMs===s.now&&clock.revision===a.r.revision&&freshSeen(spot,realNow)&&legacy.returningOnFoot(a.p,a.r.city,s.now,spot,sameIdentity));
 }
 function prepareCompletion({s,id,worldKey,command,clock,spot,realNow},authority){
  if(!accepted(authority))return deny('authority');
  const a=pending(s,id,worldKey),p=a?.p,r=a?.r,root=rootOf(p);
  if(!a||!root||command?.type!=='pulse'||!request(command.request)||command.request===r.resolution||
   !clockOK(clock)||clock.worldMs!==s.now||clock.revision!==r.revision||!freshSeen(spot,realNow)||
   !point(spot)||spot.vehicle!==0||typeof spot.policeTrace!=='string')return deny('not-returning');
  const prior=root[receiptKey];
  if(prior!==undefined&&!record(prior))return deny('private-shape');
  if(root.number===r.number||prior?.number===r.number||prior?.proof===command.request)return deny('duplicate');
  const next=clone(p);
  // Old implementation replaced the entire privatePoliceService object.
  // Execute it only against a temporary copy; retain all sibling fields, incl.
  // original private visual-event proofs and historical receipts, untouched.
  next.privatePoliceService=clone(prior??{});
  legacy.acceptPoliceReturn(next,r.city,s.now,spot,clock,command.request,sameIdentity);
  const receipt=next.privatePoliceService;
  if(next.work.policeReturn||receipt?.number!==r.number||receipt.resolution!==r.resolution||
   receipt.proof!==command.request||receipt.returnedAt!==s.now||!same(receipt.scope,r.scope))return deny('walk-proof');
  const preserved=clone(root);
  preserved[receiptKey]={...receipt,contract,worldKey,firm:r.firm};
  const token={};
  completions.set(token,{s,p,id,worldKey,command:clone(command),spot:clone(spot),anchor:clone(r),record:clone(receipt),realNow});
  return {ok:true,privateOnly:true,token,removePoliceReturn:true,nextPrivate:preserved};
 }
 function guardedPulse(db,{s,id,worldKey,command,clock,token,version,realNow},authority){
  if(!accepted(authority)||!positive(version)||!request(command?.request))return null;
  const a=completions.get(token);if(!a)return null;
  const p=person(s,id),r=a.anchor,b=a.record,o=a.spot;
  // Guard is generated before applying the prepared changes; the original
  // society_guard must commit with the old-state optimistic version and the
  // same receipt, existing writeState and no bank posting.
  if(a.s!==s||a.p!==p||a.id!==id||a.worldKey!==worldKey||JSON.stringify(command)!==JSON.stringify(a.command)||
   !clockOK(clock)||clock.worldMs!==b.returnedAt||clock.revision!==r.revision||!freshSeen(o,realNow)||realNow<a.realNow||
   !pending(s,id,worldKey)||JSON.stringify(p.work.policeReturn)!==JSON.stringify(r))return null;
  completions.delete(token);
  return db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN EXISTS(
    SELECT 1 FROM society_presence p JOIN society_outfits o USING(actor)
      JOIN society_receipts r ON r.actor=p.actor
      JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor
    WHERE p.actor=? AND p.room=? AND p.x=? AND p.y=? AND p.vehicle=0 AND p.seen=?
      AND json_extract(o.detail,'$.policeTrace')=?
      AND json_extract(e.body,'$.work.policeReturn')=?
      AND json_extract(e.body,'$.generation')=? AND json_extract(e.body,'$.cid')=?
      AND json_extract(e.body,'$.firm')=? AND json_extract(e.body,'$.role')=?
      AND r.request_id=? AND r.world_ms=? AND r.delta=0 AND r.version<?
      AND json_extract(r.command,'$.type')='legal' AND json_extract(r.command,'$.op')='resolveCall'
      AND json_extract(r.command,'$.request')=r.request_id AND json_extract(r.command,'$.number')=?
    ) THEN ? ELSE 0 END,?)`).bind(id,command.request,JSON.stringify(command),id,o.room,o.x,o.y,o.seen,
     o.policeTrace,JSON.stringify(r),r.scope[0],r.scope[1],r.firm,r.role,b.resolution,b.resolvedAt,version,b.number,version,b.returnedAt);
 }
 function supersedeAfterDispatch({s,id,worldKey,command},authority){
  if(!accepted(authority))return deny('authority');
  const p=context(s,id,worldKey),r=p?.work?.policeReturn,f=p&&fieldFor(s,id,s.now);
  if(!p||!record(r)||r.contract!==contract||r.worldKey!==worldKey||command?.type!=='legal'||command.op!=='dispatchCall'||
    !positive(command.number)||f?.call.number!==command.number||f.call.dispatch?.actor!==id||
    f.call.dispatch.dispatchAt!==s.now||!okScope(p,f.call.dispatch.actorScope)||policeEmployee(s,id,s.now)!==r.city||
    !okScope(p,r.scope)||p.firm!==r.firm||p.role!==r.role)return deny('not-new-dispatch');
  return {ok:true,privateOnly:true,removePoliceReturn:true};
 }
 async function view(db,{s,id,worldKey,version},authority){
  if(!accepted(authority)||!positive(version))return {};
  const p=context(s,id,worldKey),a=p&&pending(s,id,worldKey),root=rootOf(p);
  if(!p||!root||!scope(p))return {};
  const q=clone(p);
  if(!a&&q.work)delete q.work.policeReturn;
  const r=root[receiptKey];
  q.privatePoliceService=record(r)&&r.contract===contract&&r.worldKey===worldKey&&okScope(p,r.scope)?clone(r):null;
  const result=await legacy.policeReturnView(db,q,id,a?.r.city??null,s.now,sameIdentity);
  if(!result.returnAssignment&&!result.returnReceipt)return {};
  // Verify the same durable current world version and own role after the
  // asynchronous receipt reads; never return a previous role's details.
  try{
   const [g,cid]=scope(p),row=await db.prepare(`SELECT 1 AS ok FROM society_entities e
    JOIN society_world w ON w.singleton=1 AND w.version=?
    WHERE e.kind='people' AND e.entity_id=? AND json_extract(e.body,'$.generation')=?
      AND json_extract(e.body,'$.cid')=?
      AND (?=0 OR json_extract(e.body,'$.work.policeReturn')=?)
      AND (?=0 OR json_extract(e.body,'$.privatePoliceService.lastReturnV2')=?)`).bind(
     version,id,g,cid,result.returnAssignment?1:0,a?JSON.stringify(a.r):null,
     result.returnReceipt?1:0,q.privatePoliceService?JSON.stringify(q.privatePoliceService):null).first();
   if(row?.ok!==1)return {};
  }catch{return {}}
  // Intentionally allow only the two legacy authorized summaries. No UID,
  // CID, request IDs, raw trace, private case location or movement samples.
  return {...(result.returnAssignment?{returnAssignment:result.returnAssignment}:{}),
   ...(result.returnReceipt?{returnReceipt:result.returnReceipt}:{})};
 }
 return Object.freeze({capture,afterResolve,attendance,prepareCompletion,guardedPulse,supersedeAfterDispatch,view});
}
