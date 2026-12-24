// Single isolated automatic arrival plan, authorized by a prior explicit
// automatic boarding intent or current explicit advance on that very lease.
// Real clock and same-vehicle #392 observations only. The one DO alarm is
// shared with auto-boarding, not unconditionally cleared by either service.
import {withIndependentArrival,readIndependentHeldLease} from './world63-independent-arrival-owner.mjs';
import {withIndependentAutoBoard,independentAutoBoardKey} from './world63-independent-autoboard-owner.mjs';
import {independentWaitSessionToken} from './world63-independent-wait-owner.mjs';
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {declaredIsolatedRoster} from './world63-exclusive-isolated-owner.mjs';
import {hash} from './worker.mjs';

const key='world63-isolated-autoarrival-v1',boardDue='world63-isolated-board-due-v1',arrivalDue='world63-isolated-arrival-due-v1';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const valid=p=>p&&typeof p.session==='string'&&/^[0-9a-f]{64}$/.test(p.session)&&
 typeof p.leaseId==='string'&&typeof p.boardingReceipt==='string'&&nat(p.windowsLeft)&&p.windowsLeft<=2&&nat(p.deadlineMotion);
const same=(p,a,h)=>p.domain===a.domain&&p.uid===a.uid&&p.cid===a.cid&&p.generation===a.generation&&
 p.epoch===h.epoch&&p.topology===h.topology&&p.leaseId===h.lease_id&&p.boardingReceipt===h.boarding_receipt&&
 p.seat===h.seat&&p.vehicle===h.vehicle&&p.cycle===h.cycle&&p.seq===h.seq&&p.route===h.route&&p.to===h.to_stop;
export const sameExplicitAutoBoardLease=(p,a,h,session)=>p&&p.session===session&&
 p.domain===a.domain&&p.uid===a.uid&&p.cid===a.cid&&p.generation===a.generation&&p.epoch===h.epoch&&
 p.topology===h.topology&&p.footReceipt===h.foot_receipt&&p.sequence+1===h.seq&&p.route===h.route&&
 nat(p.deadlineMotion)&&nat(p.windowsLeft)&&p.windowsLeft>0&&p.windowsLeft<=2&&nat(h.motion_ms)&&h.motion_ms<=p.deadlineMotion;
const temporary=new Set(['isolated-arrival-observation-expired','isolated-arrival-continuity-expired',
 'isolated-arrival-deadline-or-race','isolated-arrival-clock-unavailable']);
export function independentArrivalWindow(table,held,motion){
 const index=table?.runs?.findIndex(r=>r.r.key===held.route),origin=table?.runs?.[index],next=table?.runs?.[index+1];
 if(!origin||!next||next.dir!==origin.dir||next.from!==held.to_stop||!nat(motion)||
  !Number.isFinite(held.arrival_phase)||!Number.isFinite(table.policy?.period)||table.policy.period<=0)return null;
 // Following the ORIGINAL physical vehicle, not the next bus on this line.
 // Only full laps of its policy period can open a later legal exit window.
 const base=held.arrival_phase-origin.arrival,period=table.policy.period;
 let lap=Math.max(0,Math.floor((motion-(base+next.open))/period));
 if(motion>=base+next.close+lap*period)lap++;
 return {open:Math.ceil(base+next.open+lap*period),close:Math.floor(base+next.close+lap*period),period,cycle:held.cycle+lap};
}
export const withIndependentAutoArrival=(Base=withIndependentArrival(withIndependentAutoBoard()))=>class IndependentAutoArrivalOwner extends Base{
 autoArrivalEnabled(){return this.outer.WORLD63_ISOLATED_AUTOARRIVAL_ROLLOUT==='independent-d1-autoarrival-v1'&&
  this.outer.WORLD63_ISOLATED_ARRIVAL_ROLLOUT==='independent-d1-arrival-v1'&&!!this.outer[isolatedD1ClockAuthority]&&
  ['get','put','delete','setAlarm','deleteAlarm'].every(k=>typeof this.ctx.storage?.[k]==='function')}
 async reconcileIndependentAlarm(){
  const storage=this.ctx.storage;
  const [b,a]=await Promise.all([storage.get(boardDue),storage.get(arrivalDue)]);
  const times=[b,a].filter(nat);
  if(times.length)await storage.setAlarm(Math.min(...times));else await storage.deleteAlarm();
 }
 async setAutoBoardAlarm(at){
  if(!this.autoArrivalEnabled())return super.setAutoBoardAlarm(at);
  await this.ctx.storage.put(boardDue,at);await this.reconcileIndependentAlarm()
 }
 async clearAutoBoardAlarm(){
  if(!this.autoArrivalEnabled())return super.clearAutoBoardAlarm();
  await this.ctx.storage.delete(boardDue);await this.reconcileIndependentAlarm()
 }
 async clearAutoArrival(){
  await this.ctx.storage.delete(key);await this.ctx.storage.delete(arrivalDue);await this.reconcileIndependentAlarm()
 }
 async arrivalClock(){
  const r=await this.outer.WORLD_CLOCK.fetch(new Request('https://isolated-motion.internal/api/world/clock'));
  if(!r.ok)return null;const c=await r.json();return c.ok&&nat(c.motionMs)?c:null
 }
 async scheduleAutoArrival(p,c,w){
  if(c.motionMs>=p.deadlineMotion||p.windowsLeft<1){await this.clearAutoArrival();return false}
  const delay=c.motionMs<w.open-5000?w.open-c.motionMs-5000:c.motionMs<w.open?Math.max(80,w.open-c.motionMs):100;
  await this.ctx.storage.put(key,p);await this.ctx.storage.put(arrivalDue,Date.now()+delay);await this.reconcileIndependentAlarm();return true
 }
 async arrivalTable(h){
  const db=this.outer.WORLD63_PRIVATE_SIM_DB,roads=await readMunicipalRoadGround(db);
  if(!roads||roads.epoch!==h.epoch||roads.version!==h.world_version)return null;
  if(!this.autoArrivalCatalog||this.autoArrivalCatalog.signature!==roads.signature){
   const g=declaredIsolatedRoster(roads);if(!g)return null;this.autoArrivalCatalog={...g,signature:roads.signature}
  }
  return this.autoArrivalCatalog.table
 }
 async armAutoArrival(session,leaseId,boardPlan=null){
  if(!this.autoArrivalEnabled()||!this.a)return false;
  const a=this.a,db=this.outer.WORLD63_PRIVATE_SIM_DB,h=await readIndependentHeldLease(db,a,session);
  if(!h||h.lease_id!==leaseId||boardPlan&&!sameExplicitAutoBoardLease(boardPlan,a,h,session))return false;
  const [table,c]=await Promise.all([this.arrivalTable(h),this.arrivalClock()]);
  const w=c&&independentArrivalWindow(table,h,c.motionMs);if(!w)return false;
  const old=await this.ctx.storage.get(key);
  // Same lease and same explicit session may retry, never extend deadline.
  const p=valid(old)&&same(old,a,h)&&old.session===session?old:{domain:a.domain,uid:a.uid,cid:a.cid,generation:a.generation,
   epoch:h.epoch,topology:h.topology,leaseId:h.lease_id,boardingReceipt:h.boarding_receipt,seat:h.seat,vehicle:h.vehicle,cycle:h.cycle,
   seq:h.seq,route:h.route,to:h.to_stop,session,windowsLeft:2,windowOpen:w.open,deadlineMotion:w.close+w.period};
  return this.scheduleAutoArrival(p,c,w)
 }
 async boardIndependentSession(session,intent){
  // Snapshot the actual durable explicit AUTOBOARD intent before it can be
  // cleared on success. Manual immediate boarding without that plan does
  // not authorize background release; explicit advance can arm separately.
  const p=this.autoArrivalEnabled()?await this.ctx.storage.get(independentAutoBoardKey):null;
  const r=await super.boardIndependentSession(session,intent);
  if(p&&p.session===session&&p.route===intent.route&&p.sequence===intent.sequence){
   const b=await r.clone().json();
   if(b.ok&&b.state==='riding'&&b.leaseId){
    // Seat commit is already authoritative. An interruption before the
    // arrival plan is persisted is recoverable from the STILL-durable
    // explicit board intent and exact newly committed seat proof.
    try{await this.armAutoArrival(session,b.leaseId,p)}catch{}
   }
  }
  return r
 }
 // Recover the narrow commit→arm crash seam on the next durable wake.
 // The board intent must still exist and match the original waiting receipt,
 // while the new active lease cryptographically/session-scoped D1 proof
 // must be readable. Never derive consent from an arbitrary active seat.
 async recoverBoardedIntent(){
  if(!this.autoArrivalEnabled())return false;
  const storage=this.ctx.storage,p=await storage.get(independentAutoBoardKey);
  if(!p||typeof p.session!=='string'||!/^[0-9a-f]{64}$/.test(p.session)||!await this.init())return false;
  const a=this.a,h=await readIndependentHeldLease(this.outer.WORLD63_PRIVATE_SIM_DB,a,p.session);
  if(!h||!sameExplicitAutoBoardLease(p,a,h,p.session))return false;
  const already=await storage.get(key);
  if(valid(already)&&same(already,a,h)&&already.session===p.session)return true;
  try{if(await this.armAutoArrival(p.session,h.lease_id,p))return true}catch{}
  // Preserve the original authorized board intent until the arrival-plan
  // write is durable. A transient storage failure cannot silently discard it.
  await this.setAutoBoardAlarm(Date.now()+1000);return null
 }
 async cancelAutoBoard(){
  const recovered=await this.recoverBoardedIntent();
  if(recovered===null)return;
  return super.cancelAutoBoard()
 }
 async arrivalIndependent(req){
  const r=await super.arrivalIndependent(req);
  if(!this.autoArrivalEnabled())return r;
  const b=await r.clone().json();
  if(b.ok&&b.state==='walking'){await this.clearAutoArrival();return r}
  if(b.ok&&['riding','awaiting-exit'].includes(b.state)&&b.leaseId){
   const raw=independentWaitSessionToken(req);
   if(raw)await this.armAutoArrival(await hash(raw),b.leaseId);
  }
  return r
 }
 async autoArrivalAlarm(p){
  if(!valid(p)||p.windowsLeft<1){await this.clearAutoArrival();return}
  if(this.lakeRun||this.lakeBusy||this.controller?.lakeTask||this.controller?.lakeRequest){await this.clearAutoArrival();return}
  if(this.fencedBusy){
   await this.ctx.storage.put(arrivalDue,Date.now()+300);await this.reconcileIndependentAlarm();return
  }
  this.fencedBusy=true;
  try{
   if(!await this.init()){await this.clearAutoArrival();return}
   const a=this.a,db=this.outer.WORLD63_PRIVATE_SIM_DB,current=()=>readIndependentHeldLease(db,a,p.session);
   const h=await current();if(!h||!same(p,a,h)){await this.clearAutoArrival();return}
   let c=await this.arrivalClock();if(!c||c.motionMs>=p.deadlineMotion){await this.clearAutoArrival();return}
   const table=await this.arrivalTable(h);let w=independentArrivalWindow(table,h,c.motionMs);
   if(!w){await this.clearAutoArrival();return}
   const reconcile=()=>{if(w.open!==p.windowOpen){p.windowsLeft-=Math.max(1,Math.round((w.open-p.windowOpen)/w.period));p.windowOpen=w.open}};
   reconcile();
   if(p.windowsLeft<1){await this.clearAutoArrival();return}
   // Warm the real #392 geometry before the first actual window; its normal
   // observation will still refuse pre-arrival, and never release early.
   if(!this.arrivalCatalog&&c.motionMs<w.open){
    const r=await(await this.arrivalIndependentSession(p.session)).json();
    if(r.ok&&r.state==='walking'){await this.clearAutoArrival();return}
    if(!r.ok&&!temporary.has(r.code)){await this.clearAutoArrival();return}
    c=await this.arrivalClock();if(!c){await this.clearAutoArrival();return}
   }
   w=independentArrivalWindow(table,h,c.motionMs);
   if(!w){await this.clearAutoArrival();return}reconcile();
   for(let n=0;n<8&&p.windowsLeft>0&&c.motionMs>=w.open&&c.motionMs<w.close&&c.motionMs<p.deadlineMotion;n++){
    const h=await current();if(!h||!same(p,a,h)){await this.clearAutoArrival();return}
    const r=await(await this.arrivalIndependentSession(p.session)).json();
    if(r.ok&&r.state==='walking'){await this.clearAutoArrival();return}
    if(!r.ok&&!temporary.has(r.code)){await this.clearAutoArrival();return}
    await pause(120);c=await this.arrivalClock();if(!c){await this.clearAutoArrival();return}
   }
   w=independentArrivalWindow(table,h,c.motionMs);
   if(!w){await this.clearAutoArrival();return}reconcile();
   await this.scheduleAutoArrival(p,c,w)
  }catch{await this.clearAutoArrival()}
  finally{this.fencedBusy=false}
 }
 async alarm(){
  if(!this.autoArrivalEnabled())return super.alarm();
  const storage=this.ctx.storage,[p,a,b]=await Promise.all([storage.get(key),storage.get(arrivalDue),storage.get(boardDue)]);
  // Exactly one dispatcher per named owner. If both slots are live the
  // earlier due time wins; a stale board plan cannot erase an arrival.
  // Finally reconcile in case the inherited legacy alarm deleted its own slot.
  try{
   // If the owner was evicted just after the board transaction, its prior
   // intent remains durable. Recover before stale-wait cancellation.
   if(await storage.get(independentAutoBoardKey)&&!this.fencedBusy&&!this.lakeRun&&!this.lakeBusy){
    this.fencedBusy=true;let recovered;try{recovered=await this.recoverBoardedIntent()}finally{this.fencedBusy=false}
    if(recovered===true){await super.cancelAutoBoard();return}
    if(recovered===null)return;
   }
   if(valid(p)&&nat(a)&&(!nat(b)||a<=b))await this.autoArrivalAlarm(p);
   else await super.alarm()
  }finally{
   if(!await storage.get(independentAutoBoardKey))await storage.delete(boardDue);
   if(!await storage.get(key))await storage.delete(arrivalDue);
   await this.reconcileIndependentAlarm()
  }
 }
};
export const IndependentAutoArrivalOwner=withIndependentAutoArrival();
