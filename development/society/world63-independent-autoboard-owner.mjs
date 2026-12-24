// One explicitly requested isolated boarding intent, persisted in the same
// named owner's private durable storage. No background authority to move,
// board another route, spend funds, or replay a missed historical window.
import {withIndependentBoard} from './world63-independent-board-owner.mjs';
import {prepareIndependentWait,independentWaitSessionToken} from './world63-independent-wait-owner.mjs';
import {isolatedD1ClockAuthority} from './world63-isolated-independent-clock.mjs';
import {hash} from './worker.mjs';
import {headway} from '../../site/city2d-apricot-network.js';
export const independentAutoBoardKey='world63-isolated-autoboard-v1';
const key=independentAutoBoardKey;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const reply=data=>Response.json(data,{status:data.ok?200:409,headers:{'Cache-Control':'private, no-store'}});
const safeRetry=new Set(['isolated-board-not-at-stopped-door','isolated-board-observation-expired','isolated-board-continuity-expired',
 'isolated-board-door-changed','isolated-board-deadline-or-race','isolated-board-clock-unavailable']);
const nat=v=>Number.isSafeInteger(v)&&v>=0;
export function independentBoardWindow(table,run,motion){
 if(!table?.policy||!run||!nat(motion)||!Number.isFinite(run.board)||!Number.isFinite(run.open)||!Number.isFinite(run.close))return null;
 const offset=table.policy.offset;
 let base=Math.floor((motion-offset-run.board+.001)/headway)*headway+offset;
 if(motion>=base+run.close)base+=headway;
 return {open:Math.ceil(base+run.open),close:Math.floor(base+run.close)};
}
const sameScope=(p,a,f)=>p.domain===a.domain&&p.uid===a.uid&&p.cid===a.cid&&p.generation===a.generation&&
 p.epoch===f.epoch&&p.topology===f.topology&&p.footReceipt===f.receipt&&p.sequence===f.seq&&p.route===f.waiting;
const valid=p=>p&&typeof p.session==='string'&&/^[0-9a-f]{64}$/.test(p.session)&&
 nat(p.sequence)&&typeof p.route==='string'&&nat(p.windowsLeft)&&p.windowsLeft<=2&&nat(p.deadlineMotion);
export const withIndependentAutoBoard=(Base=withIndependentBoard())=>class IndependentAutoBoardOwner extends Base{
 autoBoardEnabled(){return this.outer.WORLD63_ISOLATED_AUTOBOARD_ROLLOUT==='independent-d1-autoboard-v1'&&
  this.outer.WORLD63_ISOLATED_BOARD_ROLLOUT==='independent-d1-board-v1'&&!!this.outer[isolatedD1ClockAuthority]&&
  ['get','put','delete','setAlarm','deleteAlarm'].every(k=>typeof this.ctx.storage?.[k]==='function')}
 async autoClock(){
  const r=await this.outer.WORLD_CLOCK.fetch(new Request('https://isolated-motion.internal/api/world/clock'));
  if(!r.ok)return null;const c=await r.json();return c.ok&&nat(c.motionMs)?c:null
 }
 // Hooks permit a composed arrival scheduler to arbitrate the one DO
 // alarm without either service clearing the other's durable intent.
 async setAutoBoardAlarm(at){return this.ctx.storage.setAlarm(at)}
 async clearAutoBoardAlarm(){return this.ctx.storage.deleteAlarm()}
 async cancelAutoBoard(){
  await this.ctx.storage.delete(key);await this.clearAutoBoardAlarm();
 }
 async scheduleAutoBoard(p,c,window){
  const storage=this.ctx.storage;
  if(c.motionMs>=p.deadlineMotion||p.windowsLeft<1){await this.cancelAutoBoard();return false}
  // Alarm scheduling is advisory, not physics. Use actual D1 elapsed motion
  // for the relative delay; never compare its server wall to Worker wall.
  const delay=c.motionMs<window.open-5000?window.open-c.motionMs-5000:
   c.motionMs<window.open?Math.max(80,window.open-c.motionMs):100;
  await storage.put(key,p);await this.setAutoBoardAlarm(Date.now()+delay);return true
 }
 async boardIndependent(req,intent){
  const result=await super.boardIndependent(req,intent);
  if(!this.autoBoardEnabled())return result;
  const payload=await result.clone().json();
  if(payload.ok){await this.cancelAutoBoard();return result}
  if(!safeRetry.has(payload.code)||!this.a||!this.boardCatalog)return result;
  const token=independentWaitSessionToken(req);if(!token)return result;
  const session=await hash(token),db=this.outer.WORLD63_PRIVATE_SIM_DB,a=this.a;
  const f=await prepareIndependentWait(db,a,session);
  if(!f||f.seq!==intent.sequence||f.waiting!==intent.route)return result;
  const run=this.boardCatalog.table.runs.find(r=>r.r.key===intent.route),c=await this.autoClock();
  const window=c&&independentBoardWindow(this.boardCatalog.table,run,c.motionMs);if(!window)return result;
  const old=await this.ctx.storage.get(key);
  // Repeated explicit calls for this same waiting foot must not extend the
  // already bounded authorization or switch to a different session.
  const p=valid(old)&&sameScope(old,a,f)&&old.session===session?old:{
   domain:a.domain,uid:a.uid,cid:a.cid,generation:a.generation,epoch:f.epoch,topology:f.topology,footReceipt:f.receipt,
   session,route:intent.route,sequence:intent.sequence,windowsLeft:2,windowOpen:window.open,
   deadlineMotion:window.close+headway};
  if(!await this.scheduleAutoBoard(p,c,window))return result;
  return reply({ok:true,state:'waiting',route:intent.route,seq:f.seq,x:f.x,y:f.y,from:run.from,to:run.to,
   autoBoard:true,nextWindowMotionMs:window.open})
 }
 async alarm(){
  if(!this.autoBoardEnabled())return super.alarm();
  const p=await this.ctx.storage.get(key);if(!valid(p))return super.alarm();
  if(this.lakeRun||this.lakeBusy||this.controller?.lakeTask||this.controller?.lakeRequest){await this.cancelAutoBoard();return}
  if(this.fencedBusy){await this.setAutoBoardAlarm(Date.now()+300);return}
  this.fencedBusy=true;
  try{
   if(!await this.init()){await this.cancelAutoBoard();return}
   const a=this.a,db=this.outer.WORLD63_PRIVATE_SIM_DB;
   const current=()=>prepareIndependentWait(db,a,p.session);
   const f=await current();
   if(!f||!sameScope(p,a,f)){await this.cancelAutoBoard();return}
   let c=await this.autoClock();if(!c||c.motionMs>=p.deadlineMotion){await this.cancelAutoBoard();return}
   const intent={op:'board',route:p.route,sequence:p.sequence};
   // An evicted owner may need to re-survey the actual map. Run the normal
   // proven handler once during the early alarm to prepare its live catalog.
   if(!this.boardCatalog){
    const r=await(await this.boardIndependentSession(p.session,intent)).json();
    if(r.ok){await this.cancelAutoBoard();return}
    if(!safeRetry.has(r.code)){await this.cancelAutoBoard();return}
    c=await this.autoClock();if(!c||!this.boardCatalog){await this.cancelAutoBoard();return}
   }
   const table=this.boardCatalog.table,run=table.runs.find(r=>r.r.key===p.route);
   let window=independentBoardWindow(table,run,c.motionMs);
   if(!window){await this.cancelAutoBoard();return}
   const reconcile=()=>{
    if(window.open!==p.windowOpen){p.windowsLeft-=Math.max(1,Math.round((window.open-p.windowOpen)/headway));p.windowOpen=window.open}
   };
   reconcile();
   if(p.windowsLeft<1||c.motionMs>=p.deadlineMotion){await this.cancelAutoBoard();return}
   // No long-running busy loop. Each alarm tries at most eight observations
   // during the actual live dwell. All samples remain the original #390
   // strict primary-writer evidence, not precomputed future frames.
   for(let attempt=0;attempt<8&&c.motionMs>=window.open&&c.motionMs<window.close&&c.motionMs<p.deadlineMotion;attempt++){
    const f=await current();
    if(!f||!sameScope(p,a,f)){await this.cancelAutoBoard();return}
    const r=await(await this.boardIndependentSession(p.session,intent)).json();
    if(r.ok){await this.cancelAutoBoard();return}
    if(!safeRetry.has(r.code)){await this.cancelAutoBoard();return}
    await pause(120);c=await this.autoClock();if(!c){await this.cancelAutoBoard();return}
   }
   window=independentBoardWindow(table,run,c.motionMs);
   if(!window){await this.cancelAutoBoard();return}
   reconcile();
   await this.scheduleAutoBoard(p,c,window);
  }catch{await this.cancelAutoBoard()}
  finally{this.fencedBusy=false}
 }
};
export const IndependentAutoBoardOwner=withIndependentAutoBoard();
