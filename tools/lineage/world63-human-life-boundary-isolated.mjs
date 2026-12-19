// Isolated finite GET preview, never imported by the World63 router.
// The expected basis is an exact read tuple for future comparison, not a
// bearer permit, a charge, an actual reservation or a commit authorization.
import {makeIsolatedHumanContinuation} from './world63-human-adoption-candidate-isolated.mjs';
const scope='isolated-human-life-preview-v1',path='/__lineage_qa/human-preview';
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(s);
const int=n=>Number.isSafeInteger(n)&&n>=0;
const wait=code=>({status:'waiting',code});
const reply=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store'}});

export function makeIsolatedHumanLifeBoundary({db,mode,authorize,clock}={}){
 if(mode!==scope||typeof authorize!=='function'||typeof clock!=='function'||
  db.prepare('PRAGMA database_list').all().some(r=>r.file))throw Error('isolated in-memory contract required');
 const view=db.prepare('SELECT version FROM human_world_read WHERE world=? AND epoch=?');
 const ended=db.prepare(`SELECT world,epoch,owner,cid,generation,event,world_ms,receipt FROM human_terminal_read
  WHERE event=? AND world=? AND epoch=? AND owner=? AND type='life.ended' AND committed=1 AND state='confirmed-death'`);
 const intent=db.prepare(`SELECT * FROM human_consent_read WHERE intent=? AND event=? AND world=? AND epoch=? AND owner=?
  AND confirmed=1 AND active=1`);
 const eligible=db.prepare(`SELECT * FROM human_avatar_read WHERE cid=? AND world=? AND epoch=? AND reservation_event=?
  AND reservation_uid=? AND state='available'`);
 const validClock=(x,p)=>x?.worldId===p.worldId&&x.epochId===p.epochId&&x.running===true&&int(x.worldMs);
 return async request=>{
  const url=new URL(request.url);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!==path)return reply({code:'isolated-only'},404);
  if(request.method!=='GET')return reply({code:'read-only'},405);
  const principal=await authorize(request);
  if(principal?.scope!==scope||![principal.uid,principal.worldId,principal.epochId].every(id))
   return reply({code:'authorized-owner-required'},403);
  const event=url.searchParams.get('terminal'),intentId=url.searchParams.get('intent');
  if(!id(event)||!id(intentId)||url.searchParams.size!==2)return reply({code:'invalid-references'},400);
  const {uid,worldId,epochId}=principal;
  const now=clock();
  if(!validClock(now,principal))return reply(wait('authority-clock-unavailable'));
  let world,term,yes,row;
  // Read these existing tables in one SQLite snapshot. No writer or allocator.
  db.exec('BEGIN');
  try{
   world=view.get(worldId,epochId);
   term=ended.get(event,worldId,epochId,uid);
   yes=term&&intent.get(intentId,event,worldId,epochId,uid);
   row=yes&&eligible.get(yes.next_cid,worldId,epochId,event,uid);
  }finally{db.exec('ROLLBACK')}
  if(!term||!id(term.receipt)||!int(term.world_ms)||term.world_ms>now.worldMs)return reply(wait('unconfirmed-life'));
  if(!yes||!id(yes.receipt)||yes.from_cid!==term.cid||yes.generation!==term.generation||
     !int(yes.expires)||yes.expires<=now.worldMs)return reply(wait('awaiting-owner-choice'));
  if(!world||!int(world.version)||!row||!id(row.reservation_receipt)||!int(row.revision)||
     !int(row.until)||row.until<=now.worldMs||row.from_cid!==term.cid||row.generation!==term.generation)
   return reply(wait('avatar-unavailable'));
  const choose=makeIsolatedHumanContinuation({scope:'human-lineage-ephemeral-v1',authorityClock:clock,
   readOwnAvatar:()=>row.kind==='own'&&['create-own','select-own'].includes(yes.method)
     ?{cid:row.cid,ownerId:row.owner,reservedFor:row.reservation_event,state:row.state}:null,
   readAdoptionRegistry:()=>row.kind==='unattended-npc'&&yes.method==='select-unmanaged'
     ?{registrar:'isolated-adoption-register-v1',worldId,cid:row.cid,kind:'npc',ownerId:row.owner,
       controllerUid:row.controller,custody:row.custody,state:row.state,allowsContinuation:row.opt_in===1,
       reservation:{ownerId:row.reservation_uid,eventId:row.reservation_event,fromCid:row.from_cid,generation:row.generation,until:row.until}}:null});
  const candidate=await choose({terminal:{state:'confirmed-death',actorKind:'human',ownerId:uid,cid:term.cid,
   eventId:event,generation:term.generation,worldId,worldMs:term.world_ms},authenticatedUid:uid,
   selection:{confirmed:true,method:yes.method,eventId:event,currentCid:yes.from_cid,nextCid:yes.next_cid}});
  if(candidate.status!=='candidate')return reply(candidate);
  const latest=clock();
  if(!validClock(latest,principal)||latest.worldMs<now.worldMs||latest.worldMs>=Math.min(row.until,yes.expires))
   return reply(wait('preview-expired'));
  if(view.get(worldId,epochId)?.version!==world.version)return reply(wait('stale-world-version'));
  return reply({status:'preview-only',ownerId:uid,currentCid:term.cid,nextCid:candidate.nextCid,method:candidate.source,
   basis:{worldId,epochId,worldVersion:world.version,terminalEvent:event,terminalReceipt:term.receipt,consentReceipt:yes.receipt,
    fromCid:term.cid,fromGeneration:term.generation,nextCid:candidate.nextCid,reservationReceipt:row.reservation_receipt,
    reservationRevision:row.revision,validUntil:Math.min(row.until,yes.expires)}});
 };
}
