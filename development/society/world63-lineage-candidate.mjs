// Planning only. This is not the World63 route and does not enable death.
// The future transaction must use, not replace, the existing society CAS and
// receipt system. The registrar must prove CID ownership, leases and births.
// The input must never be populated from raw client claims or gameplay hints.
const identity=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(value);
const integer=(value,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const wait=code=>({status:'waiting',code});
const terminalConfirmed=d=>d?.state==='confirmed-death'&&identity(d.eventId)&&identity(d.cid)&&identity(d.ownerId)&&
 ['human','npc'].includes(d.actorKind)&&integer(d.generation,1,Number.MAX_SAFE_INTEGER-1)&&integer(d.worldMs);

function already(d,claim){
 if(claim==null)return null;
 if(claim.eventId!==d.eventId||claim.ownerId!==d.ownerId||claim.fromCid!==d.cid||
  claim.generation!==d.generation+1||!identity(claim.nextCid)||claim.nextCid===d.cid)return wait('invalid-claim');
 return {status:'already-recorded',ownerId:d.ownerId,eventId:d.eventId,nextCid:claim.nextCid};
}

function plan(d,nextCid,source){
 return {status:'candidate',ownerId:d.ownerId,eventId:d.eventId,fromCid:d.cid,nextCid,
  generation:d.generation+1,source};
}

// `authenticatedUid` is the current server-derived session actor. An owned
// avatar candidate comes from the identity service after reservation or lookup.
// This plan merely authorizes selection; the existing human lineage path and
// authoritative account/inventory/firm ledgers continue to own the assets.
export function chooseOwnHumanContinuation({terminal,authenticatedUid,selection,avatar,claim}={}){
 if(!terminalConfirmed(terminal)||terminal.actorKind!=='human')return wait('unconfirmed-life');
 if(authenticatedUid!==terminal.ownerId)return wait('wrong-owner');
 const existing=already(terminal,claim);
 if(existing)return existing;
 if(selection?.confirmed!==true||!['create-own','select-own'].includes(selection.method)||
   selection.eventId!==terminal.eventId||selection.currentCid!==terminal.cid)return wait('awaiting-owner-choice');
 if(avatar?.ownerId!==authenticatedUid||avatar.state!=='available'||avatar.reservedFor!==terminal.eventId||
   !identity(avatar.cid)||avatar.cid===terminal.cid||selection.nextCid!==avatar.cid)return wait('avatar-unavailable');
 return plan(terminal,avatar.cid,selection.method);
}

// `births` is a bounded contiguous slice from the authoritative birth ledger,
// beginning immediately after the cursor recorded with the terminal event.
// `through` is the verified end of that slice. Time ties use ledger sequence.
// Gaps or partial/stale slices cannot be treated as evidence of no nearer birth.
export function chooseFirstNpcBirth({terminal,births,through,claim}={}){
 if(!terminalConfirmed(terminal)||terminal.actorKind!=='npc'||!integer(terminal.birthCursor))
  return wait('unconfirmed-life');
 const existing=already(terminal,claim);
 if(existing)return existing;
 const cursor=terminal.birthCursor;
 if(!integer(through,cursor)||through-cursor>2048||!Array.isArray(births)||births.length!==through-cursor)
  return wait('incomplete-birth-ledger');
 let previousAt=terminal.worldMs,first=null;
 const seen=new Set();
 for(const [i,b] of births.entries()){
  if(b?.sequence!==cursor+i+1||!integer(b.worldMs,previousAt)||!identity(b.cid)||seen.has(b.cid)||b.cid===terminal.cid||
    !['human','npc'].includes(b.actorKind)||!['available','reserved','claimed','terminal'].includes(b.state))
   return wait('invalid-birth-ledger');
  // An available NPC with unknown custody might be the first eligible birth.
  // A later candidate cannot displace it until the registrar proves custody.
  if(b.actorKind==='npc'&&b.state==='available'&&!identity(b.custody))
   return wait('unverified-birth-custody');
  seen.add(b.cid);previousAt=b.worldMs;
  if(!first&&b.actorKind==='npc'&&b.state==='available'&&b.custody==='unassigned')first=b;
 }
 return first?plan(terminal,first.cid,'first-npc-birth'):wait('no-eligible-birth');
}
