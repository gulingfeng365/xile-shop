import {westRailTicketServices} from '../../site/city2d-terminal.js';
import {westRailTicketCounter,blocker} from '../../site/city2d-geometry.js';
import {terminals} from '../../site/city2d-hubs.js';
import {blockKey} from '../../site/city2d-grid.js';

const west=terminals.find(t=>t.name==='喜乐西站'&&t.mode==='高铁');
const terminal='metro-'+blockKey(west.i,west.j);
const floor=westRailTicketCounter.floor,room=terminal+':'+floor;
const maximumAge=1000;
const quoteTTL=2500;
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{8,100}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const ms=v=>Number.isSafeInteger(v)&&v>=0;
const failed=(code,lines)=>({ready:false,code,services:lines,quote:null,order:null});
const contextKeys=['uid','cid','generation','epoch','epochAt','terminal','room','floor','scene','rev','clockRev'];
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);

function atDesk(world,x,y){
 const [u,v]=westRailTicketCounter.point;
 if(![x,y].every(Number.isFinite)||Math.hypot(x-u,y-v)>westRailTicketCounter.radius||
    y<westRailTicketCounter.box[1]+westRailTicketCounter.box[3]+8)return false;
 const n=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)/2));
 for(let i=0;i<=n;i++){
  const f=i/n;
  if(blocker(room,x+f*(u-x),y+f*(v-y),world,true))return false
 }
 return true;
}

/**
 * Private hand-off from the world scene to the existing lobby and tariff
 * verifiers. Nothing exported here accepts a browser request, confirms
 * payment, occupies a seat, or opens a ticket gate.
 */
export function isolatedWestRailTicketCounter({lobby,orders,world,readTrustedCounterAction,worldClock}={}){
 if(typeof lobby?.inspectActiveVisit!=='function'||typeof orders?.inspectFare!=='function'||typeof world?.at!=='function'||
   ![readTrustedCounterAction,worldClock].every(x=>typeof x==='function'))throw TypeError('counter needs a trusted world scene');
 const services=()=>westRailTicketServices(west,floor);
 const atVisit=(v)=>v?.room===room&&v.terminal===terminal&&v.floor===floor&&atDesk(world,v.x,v.y);
 function verifyVisit(uid,event){
  const v=lobby.inspectActiveVisit(uid);
  if(!v)return {code:'missing-trusted-lobby-entry'};
  if(v.room!==room||v.terminal!==terminal||v.floor!==floor)return {code:'wrong-public-lobby'};
  if(!atVisit(v))return {code:'not-at-west-ticket-counter'};
  const a=readTrustedCounterAction(Object.freeze({...v,event,counter:westRailTicketCounter.id}));
  if(!a||!same(a,v,contextKeys)||a.event!==event||a.counter!==westRailTicketCounter.id||
   a.type!=='rail-single-ticket-inquiry'||a.onFoot!==true||a.vehicle!==false||
   !ms(a.actionReal)||!ms(a.actionMotion)||!ms(a.sequence)||a.sequence>v.sequence||
   a.actionMotion>v.frameMotion||a.actionReal>v.frameReal||v.sampleReal-a.actionReal>maximumAge||
   !atDesk(world,a.x,a.y))return {code:'missing-trusted-counter-action'};
  const route=services().find(s=>same(s,a,['line','from','to']));
  return route?{v,a,route}:{code:'wrong-counter-service'};
 }
 async function prepare(uid,event){
  if(typeof uid!=='string'||!uid||!id(event))return failed('invalid-counter-work-item',services());
  const evidence=verifyVisit(uid,event);
  if(!evidence.a)return failed(evidence.code,services());
  const {v,a,route}=evidence;
  const fare=await orders.inspectFare(route.line,route.from,route.to);
  const now=verifyVisit(uid,event),c=worldClock();
  if(!now.a||!same(v,now.v,contextKeys)||!same(a,now.a,['event','actionMotion','actionReal','sequence','line','from','to'])||
   !ms(c?.worldMs)||!ms(c?.motionMs)||c.protocol!=='world63-dual-phase-v1'||c.paused!==false||
   c.rate!==1.5||c.revision!==v.clockRev)return failed('counter-work-item-no-longer-current',services());
  const q=fare?.quote;
  if(fare?.status!=='approved-fare'||!q||!same(q,route,['line','from','to'])||q.station!==terminal||
   !Number.isSafeInteger(q.amount)||q.amount<1||q.unit!=='federal-bank-unit'||!digest(q.approval)||
   !ms(q.validUntil)||q.validUntil<=c.worldMs||q.purchaseAvailable!==false)return failed('no-approved-station-account-or-fare',services());
  return {ready:true,code:'quote-only-no-settlement',services:services(),quote:q,order:null,
   // Internal contract for an eventual atomic implementation, not a token
   // to accept from the browser, and not permission to charge.
   futureBookingFence:{source:'trusted-west-ticket-counter-v1',action:event,terminal,count:1,
    uid:v.uid,cid:v.cid,generation:v.generation,epoch:v.epoch,epochAt:v.epochAt,
    scene:v.scene,visitRev:v.rev,clockRev:v.clockRev,approval:q.approval,
    expiresReal:Math.min(v.expiresReal,a.actionReal+maximumAge,now.v.sampleReal+quoteTTL),
    requirements:['same-visit-and-counter','operator-active-and-approval-current',
     'verified-exact-service-seat','confirmed-rider-amount','atomic-seat-order-debit-and-operator-credit',
     'once-per-authoritative-intent','manual-ticket-inspection'] }};
 }
 return {prepare,services};
}
