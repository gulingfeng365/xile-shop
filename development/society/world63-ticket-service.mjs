// Mount only alongside the same private #305 fleet. No HTTP route is enabled here.
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
import {ticketLedger} from './world63-ticket-ledger.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';

const lines=new Map(apricotLines.flatMap(l=>l.runs.flatMap(r=>[[r.key,l.key],[r.reverseKey,l.key]])));
const send=(value,status=value.ok?200:409)=>Response.json(value,{status,headers:{
 'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const deny=(code,status)=>send({ok:false,code},status);
const exact=(v,k)=>v&&Object.getPrototypeOf(v)===Object.prototype&&
 Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
async function parse(req){
 const reader=req.body?.getReader();if(!reader)return;
 const bytes=new Uint8Array(512);let offset=0;
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  if(offset+value.length>bytes.length){await reader.cancel();return}
  bytes.set(value,offset);offset+=value.length;
 }
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset)))}catch{return}
}

export function createWorld63TicketService({fleet,db,verifyAdminDuty}){
 if(!fleet||!db)return null;
 const ledger=ticketLedger({fleet,sessionActor,verifyAdminDuty});
 return async(req,env)=>{
  try{
   if(env?.XILE_DB!==db)return deny('invalid-scene',503);
   if(req.method!=='POST')return deny('method-unavailable',405);
   const url=new URL(req.url);
   if(url.protocol!=='https:'||req.headers.get('origin')!==url.origin||
      req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')
    return deny('origin-or-content',403);
   const v=await parse(req);
   if(v?.op==='propose'||v?.op==='approve')return send(await ledger.tariff(req,env,v));
   const buy=v?.op==='confirm';
   if((!buy&&v?.op!=='quote')||!exact(v,buy?['op','route','sequence','offer']:['op','route','sequence'])||
      !lines.has(v.route)||!Number.isSafeInteger(v.sequence)||v.sequence<1||
      (buy&&(typeof v.offer!=='string'||!/^[a-f0-9-]{36}$/.test(v.offer))))return deny('invalid-intent',400);
   const a=await sessionActor(req,env);
   if(!a.ok)return deny('ticket-session-unavailable',403);
   if(!Number.isSafeInteger(a.clock.motionMs))return deny('motion-required');
   const who=[a.uid,a.cid,a.generation,a.worldEpoch,v.route,v.sequence];
   const prior=()=>db.prepare(`SELECT t.lease,t.amount FROM bus_ticket t JOIN bus_quote q ON q.id=t.quote
    JOIN bus_wait_offer o ON o.id=q.offer WHERE t.uid=? AND t.cid=? AND t.generation=? AND t.epoch=?
    AND t.route=? AND o.sequence=? AND o.id=?`).bind(...who,v.offer).first();
   const issued=(ticket,replay)=>send({ok:true,state:'issued',leaseId:ticket.lease,
    amount:ticket.amount,currency:'federal-coins',replay});
   if(buy){
    const ticket=await prior();
    if(ticket)return issued(ticket,true);
   }
   const state=await fleet.status(req,env);
   if(state.state!=='waiting'||state.seq!==v.sequence||state.route!==v.route)
    return deny('waiting-intent-changed');
   const now=a.clock.motionMs;
   if(!buy){
    const q=await db.prepare(`INSERT INTO bus_wait_offer
     SELECT ?,r.rate_id,m.uid,m.cid,m.generation,m.world_epoch,w.route,m.seq,m.receipt,m.revision,?,?
     FROM world63_bus_motion m JOIN world63_bus_wait w ON w.receipt=m.receipt
     JOIN bus_active_rate r ON r.epoch=m.world_epoch AND r.line=?
     JOIN bank_accounts b ON b.user_id=r.payee AND b.frozen=0
     WHERE m.uid=? AND m.cid=? AND m.generation=? AND m.world_epoch=? AND w.route=? AND m.seq=?
     AND m.revision=? AND m.lease IS NULL AND r.approved_at<=? AND r.payee<>m.uid
     AND EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
     ON CONFLICT DO UPDATE SET id=bus_wait_offer.id
     RETURNING id,expires,rate_id,(SELECT amount FROM bus_rate_proposals p WHERE p.id=bus_wait_offer.rate_id) amount`)
      .bind(crypto.randomUUID(),now,now+30000,lines.get(v.route),...who,a.clock.revision,a.clock.worldMs,a.expectedVersion).first();
    return q?send({ok:true,state:'quoted',route:v.route,sequence:v.sequence,offer:q.id,
     from:state.from,to:state.to,amount:q.amount,currency:'federal-coins',expiresMotionMs:q.expires}):deny('no-current-quote');
   }
   const offer=await db.prepare(`SELECT o.rate_id FROM bus_wait_offer o JOIN bus_active_rate r USING(rate_id)
    WHERE o.uid=? AND o.cid=? AND o.generation=? AND o.epoch=? AND o.route=? AND o.sequence=?
    AND o.id=? AND o.revision=? AND o.issued<=? AND o.expires>?`).bind(...who,v.offer,a.clock.revision,now,now).first();
   if(!offer)return deny('expired-quote');
   const frame=await fleet.capture(req,env,v.route);
   if(!frame.ok||!frame.doorOpen)return deny('no-live-frame');
   const q=await ledger.quote(req,env,{route:v.route});
   if(!q.ok)return send(q);
   if(offer.rate_id!==q.rate)return deny('expired-quote');
   const seat=await ledger.accept(req,env,{route:v.route,sequence:v.sequence,offer:v.offer,quote:q.quote});
   const ticket=await prior();
   if(ticket)return issued(ticket,seat.replay===true);
   return deny(seat.ok?'ticket-not-issued':seat.code);
  }catch{return deny('ticket-unavailable',503)}
 };
}
