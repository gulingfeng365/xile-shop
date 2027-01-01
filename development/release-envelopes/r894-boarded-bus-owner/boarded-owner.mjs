// Boarded ordinary-bus continuation contract. Source-only, not an HTTP
// installation and not a fare/seat ledger. All writers must be trusted
// existing authoritative role/timetable/seat/finance owner adapters.
const id=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const safe=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...keys].sort().join('|');
const ownerKeys=['uid','cid','generation','epoch','scope'];
const sameOwner=(a,b)=>a&&b&&ownerKeys.every(k=>a[k]===b[k]);
const validContext=(c,uid)=>c?.source==='official-self-bus-context-v1'&&id(uid)&&c.uid===uid&&id(c.cid)&&
 Number.isSafeInteger(c.generation)&&c.generation>0&&id(c.epoch)&&/^[a-f0-9]{64}$/.test(c.scope)&&
 c.admitted===true&&c.live===true&&typeof c.paused==='boolean'&&safe(c.motionMs)&&safe(c.authorityRevision)&&
 ['foot','bus'].includes(c.movement)&&safe(c.positionRevision)&&id(c.positionProof);
const rideKeys=['journeyId','intentId','runId','vehicleId','seatId','departureId','route','from','to','topology','farePolicy'];
const validRide=(r,c)=>r?.source==='official-boarded-bus-receipt-v1'&&sameOwner(r,c)&&rideKeys.every(k=>id(r[k]))&&
 r.from!==r.to&&r.status==='boarded'&&safe(r.fareAmount)&&safe(r.departMotion)&&safe(r.arriveMotion)&&
 r.arriveMotion>r.departMotion&&id(r.boardReceiptId);
const view=r=>({journeyId:r.journeyId,runId:r.runId,vehicleId:r.vehicleId,seatId:r.seatId,departureId:r.departureId,
 route:r.route,from:r.from,to:r.to,departMotion:r.departMotion,arriveMotion:r.arriveMotion,
 fareAmount:r.fareAmount,receiptId:r.boardReceiptId});
const res=(status,body)=>({status,body});
const no=error=>res(409,{error});
const command=(input)=>JSON.stringify(input.action==='board'?['board',input.intentId]:['arrive',input.journeyId]);
const receiptOkay=(r,c,input)=>r&&sameOwner(r,c)&&r.requestId===input.requestId&&r.action===input.action&&
 r.command===command(input)&&id(r.journeyId)&&id(r.receiptId)&&Number.isSafeInteger(r.delta)&&r.delta<=0;
function validBoardProof(p,c,intent){
 return p?.source==='official-bus-boarding-proof-v1'&&sameOwner(p,c)&&p.intentId===intent&&
 p.authorityRevision===c.authorityRevision&&p.positionRevision===c.positionRevision&&p.positionProof===c.positionProof&&
 p.approvedIntent===true&&p.doorOpen===true&&p.seatVerified===true&&p.fareAuthorized===true&&
 rideKeys.every(k=>id(p[k]))&&id(p.seatReservationProof)&&id(p.fareAuthorityProof)&&p.from!==p.to&&
 safe(p.fareAmount)&&safe(p.boardStart)&&safe(p.boardEnd)&&safe(p.departMotion)&&safe(p.arriveMotion)&&
 p.boardStart<=c.motionMs&&c.motionMs<=p.boardEnd&&p.arriveMotion>p.departMotion&&p.arriveMotion>c.motionMs;
}
const arrivalKeys=['journeyId','runId','vehicleId','seatId','departureId','route','to','topology'];
function validArrivalProof(p,c,ride){
 return p?.source==='official-bus-arrival-proof-v1'&&sameOwner(p,c)&&p.authorityRevision===c.authorityRevision&&
 p.positionRevision===c.positionRevision&&p.positionProof===c.positionProof&&p.doorOpen===true&&p.arrivedAtDestination===true&&
 arrivalKeys.every(k=>p[k]===ride[k])&&safe(p.confirmedMotion)&&p.confirmedMotion>=ride.arriveMotion&&
 p.confirmedMotion<=c.motionMs&&id(p.arrivalAuthorityProof);
}
/**
 * Required trusted adapters:
 * - authorize: existing website session, no caller-supplied UID/CID.
 * - readContext: official live role / epoch / cumulative motion clock /
 *   position proof and current subject movement. Not society_presence alone.
 * - inspect(ctx, requestId|null): atomically fenced *own* active normal role
 *   ride, revision, optional existing ledger receipt; no client seat restore.
 * - proveBoard: normal accepted intent (#1616 once connected), exact official
 *   same-run vehicle, legitimate physical stop/open door and real seat owner,
 *   existing authorized fare policy. Not a timetable projection alone.
 * - proveArrival: actual same vehicle/run/seat at the authorized stop with
 *   legitimate alight door; not elapsed time alone.
 * - transact(ctx, revision, command, proof): one atomic canonical role CAS,
 *   actual seat claim/release, existing authorized finance debit, and
 *   existing society_receipts insertion/replay fence. It MUST recheck current
 *   role/world/position/clock, physical boarding/alighting evidence, fare
 *   policy, capacity and request uniqueness inside the commit. Return null
 *   on conflict. No new wallet, fare ledger, or direct balance workaround.
 * A production deployment lacking any adapter must remain closed.
 */
export function createBoardedBusOwner({authorize,readContext,inspect,proveBoard,proveArrival,transact}){
 if([authorize,readContext,inspect,proveBoard,proveArrival,transact].some(fn=>typeof fn!=='function'))
  throw TypeError('complete existing authority and transaction adapters required');
 return async function handle(request,env){
  try{
   const uid=await authorize(request,env);
   if(!id(uid))return res(401,{error:'unauthorized'});
   const ctx=await readContext(env,uid);
   if(!validContext(ctx,uid))return no('current-authority-unavailable');
   if(request.method==='GET'){
    const state=await inspect(ctx,null);
    if(!state||!safe(state.revision))return no('current-ride-unavailable');
    if(!state.active)return res(200,{ride:null,revision:state.revision});
    if(!validRide(state.active,ctx)||ctx.movement!=='bus')return no('own-ride-unproven');
    const again=await readContext(env,uid);
    if(await authorize(request,env)!==uid||!validContext(again,uid)||!sameOwner(again,ctx)||
      again.authorityRevision!==ctx.authorityRevision||again.movement!=='bus')return no('read-context-changed');
    return res(200,{ride:view(state.active),revision:state.revision,resumeOnly:true});
   }
   if(request.method!=='POST')return res(405,{error:'method'});
   if(request.headers.get('Origin')!==new URL(request.url).origin)return res(403,{error:'same-origin-required'});
   if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')??''))return res(415,{error:'json-required'});
   const raw=await request.text();if(raw.length>4096)return res(413,{error:'command-too-large'});
   let input;try{input=JSON.parse(raw)}catch{return res(400,{error:'invalid-json'})}
   if(!input||!['board','arrive'].includes(input.action)||!id(input.requestId)||!safe(input.expectedRevision)||
     !(input.action==='board'?exact(input,['action','requestId','expectedRevision','intentId'])&&id(input.intentId):
       exact(input,['action','requestId','expectedRevision','journeyId'])&&id(input.journeyId)))return res(400,{error:'invalid-command'});
   const state=await inspect(ctx,input.requestId);
   if(!state||!safe(state.revision)||state.active&&!validRide(state.active,ctx))return no('own-ride-unproven');
   if(state.receipt){
    if(!receiptOkay(state.receipt,ctx,input)||input.action==='arrive'&&state.receipt.delta!==0)return no('request-id-conflict');
    // Existing receipt lookup only: no transaction, rebuy or historical trip
    // reconstruction. A lost response can replay the very same request.
    if(await authorize(request,env)!==uid)return res(401,{error:'session-changed'});
    const live=state.active&&state.active.journeyId===state.receipt.journeyId&&ctx.movement==='bus'&&input.action==='board';
    if(live&&(state.active.boardReceiptId!==state.receipt.receiptId||state.receipt.delta!==-state.active.fareAmount))return no('receipt-ride-mismatch');
    return res(200,{replay:true,receiptId:state.receipt.receiptId,ride:live?view(state.active):null,revision:state.revision});
   }
   if(input.expectedRevision!==state.revision)return no('revision-conflict');
   if(ctx.paused)return no('world-paused');
   let proof;
   if(input.action==='board'){
    if(ctx.movement!=='foot'||state.active)return no('already-riding-or-not-on-foot');
    proof=await proveBoard(env,ctx,input.intentId);
    if(!validBoardProof(proof,ctx,input.intentId))return no('official-board-seat-fare-proof-required');
   }else{
    if(ctx.movement!=='bus'||!state.active||state.active.journeyId!==input.journeyId)return no('own-active-ride-required');
    proof=await proveArrival(env,ctx,state.active);
    if(!validArrivalProof(proof,ctx,state.active))return no('original-vehicle-arrival-unconfirmed');
   }
   if(await authorize(request,env)!==uid)return res(401,{error:'session-changed'});
   const committed=await transact(ctx,state.revision,input,proof);
   if(!committed)return no('authority-or-transaction-conflict');
   if(!safe(committed.revision)||committed.revision<=state.revision||!receiptOkay(committed.receipt,ctx,input))return res(503,{error:'verify-original-request'});
   if(input.action==='board'){
    const ride=committed.active;
    if(!validRide(ride,ctx)||rideKeys.some(k=>ride[k]!==proof[k])||ride.departMotion!==proof.departMotion||
      ride.arriveMotion!==proof.arriveMotion||ride.fareAmount!==proof.fareAmount||committed.receipt.delta!==-proof.fareAmount||
      committed.receipt.journeyId!==ride.journeyId||ride.boardReceiptId!==committed.receipt.receiptId)return res(503,{error:'verify-original-request'});
    return res(200,{ride:view(ride),receiptId:committed.receipt.receiptId,revision:committed.revision});
   }
   if(committed.active||committed.receipt.delta!==0||committed.receipt.journeyId!==input.journeyId)return res(503,{error:'verify-original-request'});
   return res(200,{ride:null,receiptId:committed.receipt.receiptId,revision:committed.revision});
  }catch{return res(503,{error:'owner-unavailable-verify-original-request'})}
 }
}
