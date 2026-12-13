// Server-only; call with an authenticated session, never an identity/privilege in request JSON.
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const HASH=/^[a-f0-9]{64}$/;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
export function createReferendumPublicationRepository({db,gate,readClock}={}){
 if(typeof db?.prepare!=='function'||typeof gate?.check!=='function'||typeof gate?.recheck!=='function'||typeof readClock!=='function')
   throw Error('authoritative publication services required');
 return Object.freeze({async publish(session,id){
   if(!session||typeof id!=='string'||!ID.test(id))return {published:false,blockers:['invalid-request']};
   const ticket=await gate.check(id,session);
   if(!ticket?.ready||ticket.kind!=='referendum'||ticket.contestId!==id||!HASH.test(ticket.planDigest??''))
     return {published:false,blockers:ticket?.blockers??['unapproved-referendum']};
   const [checked,clock]=await Promise.all([gate.recheck(ticket,session),readClock()]);
   if(!checked?.ready||checked.planDigest!==ticket.planDigest||!clock||clock.rate!==50||!nat(clock.worldMs)
      ||String(clock.revision)!==String(ticket.clockRevision))
     return {published:false,blockers:['publication-evidence-changed']};
   const dp=typeof db.withSession==='function'?db.withSession('first-primary'):db;
   try{
     const result=await dp.prepare('INSERT INTO xile_ref_publication_seal VALUES (?,?,?,?)')
       .bind(id,ticket.planDigest,String(ticket.clockRevision),clock.worldMs).run();
     const confirmed=await dp.prepare('SELECT s.election_id,s.plan_digest,s.published_at_game_ms,e.start_ms,e.end_ms FROM xile_ref_publication_seal s JOIN xile_new_referendum e ON e.id=s.election_id WHERE s.election_id=?').bind(id).first();
     if(!result?.success||confirmed?.plan_digest!==ticket.planDigest)return {published:false,blockers:['publication-not-confirmed']};
     return {published:true,id,opensAt:confirmed.start_ms,closesAt:confirmed.end_ms,
       publishedAt:confirmed.published_at_game_ms,replayed:result.meta?.changes===0};
   }catch{return {published:false,blockers:['publication-rejected-at-write']};}
 }});
}
