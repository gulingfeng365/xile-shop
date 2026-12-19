// Isolated compositional GET only; callers cannot supply a role kind or UID.
// Existing private candidates are rechecked against the same server role key.
const scope='isolated-shared-life-preview-v1', path='/__lineage_qa/preview';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const wait=code=>({status:'waiting',code});
const json=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store'}});

export function makeIsolatedSharedLifePreview({db,mode,authorize,readHuman,readNpc}={}){
 if(mode!==scope||[authorize,readHuman,readNpc].some(f=>typeof f!=='function')||
    db.prepare('PRAGMA database_list').all().some(x=>x.file))throw Error('isolated shared readonly adapter only');
 const proof=db.prepare(`SELECT t.event,r.cid,r.owner,r.kind,r.generation,t.receipt,r.world,r.epoch
  FROM shared_terminal_read t JOIN shared_canonical_role r
  ON r.cid=t.cid AND r.world=t.world AND r.epoch=t.epoch AND r.generation=t.generation
   AND r.owner=t.owner WHERE t.event=? AND t.world=? AND t.epoch=? AND t.committed=1`);
 return async request=>{
  const url=new URL(request.url);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!==path)return json({code:'isolated-only'},404);
  if(request.method!=='GET')return json({code:'read-only'},405);
  const principal=await authorize(request);
  if(principal?.scope!==scope||![principal.worldId,principal.epochId].every(id))return json({code:'reader-required'},403);
  const event=url.searchParams.get('terminal'),intent=url.searchParams.get('intent');
  if(!id(event)||url.searchParams.size!==(intent===null?1:2)||intent!==null&&!id(intent))
   return json({code:'invalid-references'},400);
  const authority=proof.get(event,principal.worldId,principal.epochId);
  if(!authority||![authority.owner,authority.cid,authority.receipt].every(id)||
     !Number.isSafeInteger(authority.generation)||authority.generation<1||!['human','npc'].includes(authority.kind))
   return json(wait('role-unverified'));
  const human=authority.kind==='human';
  if(human?authority.owner!==principal.uid:principal.npcReader!==true)return json(wait('role-unverified'));
  if(!human&&intent!==null)return json(wait('intent-not-for-npc'));
  if(human&&intent===null)return json(wait('awaiting-owner-choice'));
  try{
   // These closures bind the already verified server context to the existing
   // isolated adapters. They do not forward caller-supplied headers or identity.
   const response=human?await readHuman({authority,event,intent}):await readNpc({authority,event});
   if(!response?.ok)return json(wait('branch-unavailable'));
   const data=await response.json();
   const latest=proof.get(event,principal.worldId,principal.epochId);
   if(!latest||['event','cid','owner','kind','generation','receipt','world','epoch'].some(k=>latest[k]!==authority[k]))
    return json(wait('role-scope-changed'));
   if(data?.status==='waiting')return json(wait(id(data.code)?data.code:'branch-unavailable'));
   const basis=human?data?.basis:data?.birthSnapshot;
   const valid=data?.status===(human?'preview-only':'candidate')&&data.ownerId===authority.owner&&
    id(data.nextCid)&&data.nextCid!==authority.cid&&basis?.worldId===authority.world&&basis?.epochId===authority.epoch&&
    (human?(basis.terminalEvent===event&&basis.terminalReceipt===authority.receipt&&
      data.currentCid===authority.cid&&basis.fromCid===authority.cid&&basis.fromGeneration===authority.generation&&
      basis.nextCid===data.nextCid):
     (data.eventId===event&&data.terminalReceipt===authority.receipt&&data.fromCid===authority.cid&&data.generation===authority.generation+1));
   if(!valid)return json(wait('branch-role-mismatch'));
   if(human)return json({status:'preview-only',actorKind:'human',ownerId:authority.owner,currentCid:authority.cid,
    nextCid:data.nextCid,method:data.method,basis:{
     worldId:basis.worldId,epochId:basis.epochId,worldVersion:basis.worldVersion,terminalEvent:basis.terminalEvent,
     terminalReceipt:basis.terminalReceipt,consentReceipt:basis.consentReceipt,fromCid:basis.fromCid,
     fromGeneration:basis.fromGeneration,nextCid:basis.nextCid,reservationReceipt:basis.reservationReceipt,
     reservationRevision:basis.reservationRevision,validUntil:basis.validUntil}});
   return json({status:'candidate',actorKind:'npc',ownerId:authority.owner,eventId:event,
    terminalReceipt:authority.receipt,fromCid:authority.cid,nextCid:data.nextCid,generation:data.generation,
    source:data.source,birthSnapshot:{worldId:basis.worldId,epochId:basis.epochId,after:basis.after,
     through:basis.through,source:basis.source,worldVersion:basis.worldVersion,commitReceipt:basis.commitReceipt}});
  }catch{return json(wait('branch-unavailable'))}
 };
}
