// Private D1 adapter for #305. Inject sessionActor and the server's fleet.
// Never bind these readers to a request body or accept client roles, money,
// prices at checkout, motion samples, receipt IDs or account destinations.
import {apricotLines} from '../../site/city2d-apricot-lines.js';

const routes=new Map(apricotLines.flatMap(l=>l.runs.flatMap(r=>[[r.key,l.key],[r.reverseKey,l.key]])));
const fail=code=>({ok:false,code});
const fields=(v,keys)=>v&&Object.getPrototypeOf(v)===Object.prototype&&
 Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const token=v=>typeof v==='string'&&/^[a-z0-9-]{36}$/i.test(v);

export function ticketLedger({sessionActor,fleet,verifyAdminDuty}){
 const run=fn=>async(request,env,input)=>{
  try{
   const actor=await sessionActor(request,env);
   if(!actor?.ok||actor.clock?.paused!==false||!actor.cid||!actor.uid||!actor.worldEpoch||
    !Number.isSafeInteger(actor.expectedVersion)||!Number.isSafeInteger(actor.clock.worldMs))
    return fail('ticket-authority-unavailable');
   return await fn(env.XILE_DB,actor,input,request,env);
  }catch{return fail('ticket-unavailable')}
 };
 const tariff=run(async(db,a,v,request,env)=>{
  const proposal=v?.op==='propose';
  if(!fields(v,['op','line',proposal?'amount':'proposal'])||!apricotLines.some(l=>l.key===v.line)||
    (proposal?!Number.isSafeInteger(v.amount)||v.amount<1||v.amount>200:v.op!=='approve'||!token(v.proposal)))
   return fail('invalid-rate-input');
  const o=await db.prepare(`SELECT o.*,w.body,a.rate_id,a.revision,a.amount FROM bus_route_operators o
   JOIN society_world w ON w.singleton=1 AND w.version=? LEFT JOIN bus_active_rate a USING(grant_id)
   JOIN bank_accounts b ON b.user_id=o.payee AND b.frozen=0
   WHERE o.epoch=? AND o.line=? AND o.enabled=1`).bind(a.expectedVersion,a.worldEpoch,v.line).first();
  if(!o)return fail('no-operating-grant');
  const holder=await db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=? AND revision<=?")
    .bind(a.uid,a.expectedVersion).first();
  const self=holder&&JSON.parse(holder.body);
  if(!self||self.cid!==a.cid||self.suspended||self.incident||self.deceased)return fail('role-unavailable');
  const companies=JSON.parse(o.body).enterprises;
  const company=Object.hasOwn(companies??{},o.operator)&&companies[o.operator];
  if(!company||company.id!==o.operator||company.sector!=='transit'||!company.open||company.sealed)
   return fail('operator-unavailable');
  const role=(uid,name)=>company.owner===uid||Array.isArray(company[name])&&company[name].includes(uid);
  // Do not turn ordinary shop admins or a cosmetic owner flag into transit authority.
  const allowed=role(a.uid,proposal?'executives':'approvers')||
   (typeof verifyAdminDuty==='function'&&await verifyAdminDuty(env,{uid:a.uid,cid:a.cid,worldEpoch:a.worldEpoch,version:a.expectedVersion},o.grant_id,v.op)===true);
  if(!allowed)return fail('no-fare-duty');
  const now=a.clock.worldMs;
  if(proposal){
   if(o.amount===v.amount)return fail('rate-unchanged');
   const id=crypto.randomUUID();
   const ok=await db.prepare(`INSERT INTO bus_rate_proposals SELECT ?,?,?,?,?,?,?
    WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
    AND EXISTS(SELECT 1 FROM bus_route_operators WHERE grant_id=? AND enabled=1)
    AND (SELECT rate_id FROM bus_active_rate WHERE grant_id=?) IS ? RETURNING id`)
    .bind(id,o.grant_id,o.rate_id,a.uid,a.cid,now,v.amount,a.expectedVersion,o.grant_id,o.grant_id,o.rate_id).first();
   return ok?{ok:true,proposal:id}:fail('stale-rate');
  }
  const pending=await db.prepare('SELECT * FROM bus_rate_proposals WHERE id=? AND grant_id=?').bind(v.proposal,o.grant_id).first();
  if(!pending||pending.proposer===a.uid||pending.proposed_at>now||pending.prior!==o.rate_id)
   return fail('invalid-proposal');
  const proposer=await db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=? AND revision<=?")
    .bind(pending.proposer,a.expectedVersion).first();
  const person=proposer&&JSON.parse(proposer.body);
  if(!person||person.cid!==pending.proposer_cid||person.suspended||person.incident||person.deceased||
    (!role(pending.proposer,'executives')&&!(typeof verifyAdminDuty==='function'&&
      await verifyAdminDuty(env,{uid:pending.proposer,cid:person.cid,worldEpoch:a.worldEpoch,version:a.expectedVersion},o.grant_id,'propose')===true)))
    return fail('proposer-unavailable');
  const result=await db.prepare(`INSERT INTO bus_rates SELECT ?,?,?,?,?,?
   WHERE EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
   AND EXISTS(SELECT 1 FROM bus_route_operators WHERE grant_id=? AND enabled=1 AND payee=?)
   AND (SELECT rate_id FROM bus_active_rate WHERE grant_id=?) IS ?
   ON CONFLICT DO NOTHING RETURNING revision`)
   .bind(pending.id,o.grant_id,(o.revision??0)+1,a.uid,a.cid,now,a.expectedVersion,o.grant_id,o.payee,o.grant_id,o.rate_id).first();
  return result?{ok:true,revision:result.revision}:fail('stale-rate');
 });

 const quote=run(async(db,a,v,request,env)=>{
  if(!fields(v,['route'])||!routes.has(v.route))return fail('invalid-route');
  const event=await fleet.read(request,env,v.route);
  if(!event.ok||!event.doorOpen||!event.safe||event.route!==v.route||event.epoch!==a.worldEpoch||
     event.revision!==a.clock.revision||event.version!==a.expectedVersion)return fail('no-live-frame');
  const q=await db.prepare(`INSERT INTO bus_quote
    SELECT ?,a.rate_id,m.uid,m.cid,m.generation,m.world_epoch,?,f.capture_id,m.receipt,w.version,a.payee,a.amount,0,NULL
    FROM world63_bus_motion m JOIN bus_active_rate a ON a.epoch=m.world_epoch AND a.line=?
    JOIN world63_bus_vehicle_frames f ON f.world_epoch=m.world_epoch AND f.capture_id=?
    JOIN society_world w ON w.singleton=1 AND w.version=f.world_version
    JOIN bank_accounts b ON b.user_id=a.payee AND b.frozen=0
    WHERE m.uid=? AND m.cid=? AND m.generation=? AND m.world_epoch=? AND m.lease IS NULL
     AND m.seq>0 AND m.revision=f.revision AND f.world_version=? AND a.approved_at<=f.world_ms
     AND m.world_ms<=f.world_ms AND m.motion_ms<=f.motion_ms AND m.uid<>a.payee
    ON CONFLICT(rate_id,uid,cid,generation,epoch,route,capture,foot) DO UPDATE SET amount=bus_quote.amount
    RETURNING id,rate_id,amount`).bind(crypto.randomUUID(),v.route,routes.get(v.route),event.id,
    a.uid,a.cid,a.generation,a.worldEpoch,a.expectedVersion).first();
  return q?{ok:true,quote:q.id,amount:q.amount,rate:q.rate_id,currency:'federal-coins'}:fail('no-current-quote');
 });
 const accept=run(async(db,a,v,request,env)=>{
  const waiting=fields(v,['quote','route','sequence','offer']);
  if((!waiting&&!fields(v,['quote','route']))||!token(v.quote)||!routes.has(v.route)||
     (waiting&&(!token(v.offer)||!Number.isSafeInteger(v.sequence))))return fail('invalid-acceptance');
  const old=await db.prepare(`SELECT lease FROM bus_ticket WHERE quote=? AND uid=? AND cid=? AND generation=?
    AND epoch=? AND route=?`).bind(v.quote,a.uid,a.cid,a.generation,a.worldEpoch,v.route).first();
  if(old)return {ok:true,leaseId:old.lease,replay:true};
  const current=await db.prepare(`UPDATE bus_quote SET accepted=1,offer=? WHERE id=? AND uid=? AND cid=? AND generation=?
    AND epoch=? AND route=? AND version=? AND EXISTS(SELECT 1 FROM bus_active_rate a
    WHERE a.rate_id=bus_quote.rate_id AND a.payee=bus_quote.payee AND a.amount=bus_quote.amount)
    AND EXISTS(SELECT 1 FROM world63_bus_vehicle_frames f WHERE f.capture_id=bus_quote.capture)
    AND (accepted=0 OR offer IS ?)
    AND (? IS NULL OR EXISTS(SELECT 1 FROM bus_wait_offer t WHERE t.id=? AND t.sequence=?
      AND t.uid=bus_quote.uid AND t.cid=bus_quote.cid AND t.generation=bus_quote.generation
      AND t.epoch=bus_quote.epoch AND t.route=bus_quote.route AND t.rate_id=bus_quote.rate_id
      AND t.foot=bus_quote.foot AND t.revision=? AND t.issued<=? AND t.expires>?))
    RETURNING id`).bind(v.offer??null,v.quote,a.uid,a.cid,a.generation,a.worldEpoch,v.route,a.expectedVersion,
     v.offer??null,v.offer??null,v.offer??null,v.sequence??null,a.clock.revision,a.clock.motionMs,a.clock.motionMs).first();
  if(!current)return fail('expired-quote');
  // The seat insert's AFTER trigger is the only point that posts money.
  // An active seat with a different quote is not a sale of this ticket.
  const seat=await fleet.board(request,env,v.route,v.sequence);
  const ticket=await db.prepare('SELECT lease FROM bus_ticket WHERE quote=? AND uid=? AND cid=? AND generation=? AND epoch=?')
    .bind(v.quote,a.uid,a.cid,a.generation,a.worldEpoch).first();
  if(!ticket)return fail('ticket-not-issued');
  return {ok:true,leaseId:ticket.lease,replay:seat?.replay===true||!seat?.ok};
 });
 return {tariff,quote,accept};
}
