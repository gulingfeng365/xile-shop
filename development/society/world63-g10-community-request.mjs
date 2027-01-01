// Source-only extension for the fictional World63 nearby social flow.
// The authenticated server supplies current identities, world head, walking
// presence and CAS-scoped prior state. No public route or storage is opened.
import {inCustody} from '../../site/city2d-law.js';

export const communityRequestAuthority=Symbol('world63-g10-community-request');
const protocol='world63-g10-community-request-v1';
const kinds=new Set(['accompany','deescalate']);
const steps=new Set(['offer','accept','decline','withdraw','confirm','stop']);
const terminal=new Set(['declined','withdrawn','stopped','completed']);
const pendingMs=45_000,activeMs=120_000,maxDistance=155,maxPresenceAge=3_500,maxDecisionAge=5_000;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>nat(x)&&x>0;
const key=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:@-]{1,160}$/.test(x);
const requestKey=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{8,64}$/.test(x);
const plain=x=>!!x&&Object.getPrototypeOf(x)===Object.prototype;
const has=(x,k)=>Object.hasOwn(x,k);
const same=(a,b)=>a?.actorKey===b?.actorKey&&a?.cid===b?.cid&&a?.generation===b?.generation;
const fail=code=>({ok:false,code,changed:false});

function identity(subject){
 if(!plain(subject)||subject.verified!==true||!key(subject.actorKey)||!key(subject.cid)||!positive(subject.generation)||
    !['player','npc'].includes(subject.kind)||!plain(subject.record)||subject.record.cid!==subject.cid||
    subject.record.generation!==subject.generation)return null;
 return {actorKey:subject.actorKey,cid:subject.cid,generation:subject.generation,kind:subject.kind};
}
// A server observation does not substitute for a response. Player consent comes
// from the authenticated action; NPC consent comes from the existing routine
// authority, with neither permission inferred from proximity or job title.
function decision(subject,id,peer,cmd,clock){
 const d=subject.decision;
 return plain(d)&&d.verified===true&&same(d,id)&&d.actorKind===id.kind&&
  d.peerActorKey===peer.actorKey&&d.peerCid===peer.cid&&d.peerGeneration===peer.generation&&d.peerKind===peer.kind&&
  d.epochId===clock.epochId&&d.epochAt===clock.epochAt&&
  d.source===(id.kind==='npc'?'npc-routine':'game-session')&&d.op===cmd.op&&d.request===cmd.request&&
  (cmd.op==='offer'?d.kind===cmd.kind:d.offer===cmd.offer)&&nat(d.observedRealMs)&&
  d.observedRealMs<=clock.realMs&&clock.realMs-d.observedRealMs<=maxDecisionAge;
}
function usable({record:r},now){
 return !r.deceased&&!['deceased','incapacitated'].includes(r.lifeStatus)&&r.health!==0&&!r.incident&&!r.tram&&
  !(r.knockedOutUntil>now)&&!inCustody(r.armory?.case);
}
function walking(subject,id,at){
 const p=subject.presence;
 if(!plain(p)||p.verified!==true||!same(p,id)||p.vehicle!==false||
    typeof p.room!=='string'||!(/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/).test(p.room)||
    !Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||!nat(p.observedRealMs)||
    p.observedRealMs>at||at-p.observedRealMs>maxPresenceAge)return null;
 return p;
}
function nearby(a,b,x,y,now){
 const p=walking(a,x,now),q=walking(b,y,now);
 return !!(p&&q&&p.room===q.room&&Math.hypot(p.x-q.x,p.y-q.y)<=maxDistance);
}
function scope(clock){
 return !!(plain(clock)&&clock.verified===true&&key(clock.epochId)&&nat(clock.epochAt)&&nat(clock.worldMs)&&
   clock.worldMs>=clock.epochAt&&nat(clock.realMs)&&clock.realMs<=Number.MAX_SAFE_INTEGER-activeMs&&
   typeof clock.paused==='boolean');
}
function ensureCommand(c){
 if(!plain(c)||!steps.has(c.op)||!requestKey(c.request))return false;
 const fields=c.op==='offer'?['op','request','kind']:['op','request','offer'];
 return Object.keys(c).length===fields.length&&fields.every(k=>has(c,k))&&
   (c.op==='offer'?kinds.has(c.kind):requestKey(c.offer));
}
function validRecord(v){
 if(!plain(v)||v.protocol!==protocol||!requestKey(v.offer)||!kinds.has(v.kind)||!key(v.epochId)||
    !nat(v.epochAt)||!nat(v.lastWorldMs)||v.lastWorldMs<v.epochAt||
    !nat(v.updatedAt)||!nat(v.expiresAt)||!positive(v.revision)||v.revision>4||
    !['pending','active',...terminal].includes(v.stage)||!plain(v.confirmed)||
    typeof v.confirmed.from!=='boolean'||typeof v.confirmed.to!=='boolean'||
    !Array.isArray(v.receipts)||v.receipts.length!==v.revision)return false;
 const validParty=p=>plain(p)&&key(p.actorKey)&&key(p.cid)&&positive(p.generation)&&['player','npc'].includes(p.kind);
 if(!validParty(v.from)||!validParty(v.to)||v.from.actorKey===v.to.actorKey||v.from.cid===v.to.cid)return false;
 const seen=new Set(),confirmed={from:false,to:false};
 let stage='none';
 for(const r of v.receipts){
  if(!plain(r)||!['from','to'].includes(r.side)||!requestKey(r.request)||seen.has(r.side+':'+r.request))return false;
  seen.add(r.side+':'+r.request);
  if(stage==='none'&&r.side==='from'&&r.op==='offer')stage='pending';
  else if(stage==='pending'&&r.side==='to'&&r.op==='accept')stage='active';
  else if(stage==='pending'&&r.side==='to'&&r.op==='decline')stage='declined';
  else if(stage==='pending'&&r.side==='from'&&r.op==='withdraw')stage='withdrawn';
  else if(stage==='active'&&r.op==='stop')stage='stopped';
  else if(stage==='active'&&r.op==='confirm'&&!confirmed[r.side]){
   confirmed[r.side]=true;
   if(confirmed.from&&confirmed.to)stage='completed';
  }else return false;
 }
 return v.stage===stage&&v.confirmed.from===confirmed.from&&v.confirmed.to===confirmed.to;
}
const sameParty=(p,id)=>same(p,id)&&p?.kind===id?.kind;
const role=(v,actor)=>sameParty(v.from,actor)?'from':sameParty(v.to,actor)?'to':null;
function currentClock(v,clock){
 return scope(clock)&&clock.epochId===v.epochId&&clock.epochAt===v.epochAt&&
   clock.worldMs>=v.lastWorldMs&&clock.realMs>=v.updatedAt;
}
const status=(v,clock)=>!terminal.has(v.stage)&&clock.realMs>=v.expiresAt?'expired':v.stage;
function view(v,side,clock){
 const stage=status(v,clock);
 const can=stage==='pending'?(side==='from'?['withdraw']:['accept','decline']):
   stage==='active'?(v.confirmed[side]?['stop']:['confirm','stop']):[];
 // No identity keys, peer aliases, coordinates, queues or internal receipts.
 return {offer:v.offer,kind:v.kind,stage,direction:side==='from'?'outgoing':'incoming',
   ownConfirmed:v.confirmed[side],counterpartConfirmed:v.confirmed[side==='from'?'to':'from'],
   availableActions:clock.paused?[]:can};
}
function write(code,next,prior,side,clock){
 // Internal state is intentionally non-enumerable as a defense in depth:
 // even accidental JSON encoding of the full planner result cannot leak it.
 const result={ok:true,code,changed:true,view:view(next,side,clock)};
 return Object.defineProperties(result,{next:{value:next},expectedRevision:{value:prior?.revision??null},
  expectedOffer:{value:prior?.offer??null}});
}
export function communityRequestView(authority,prior,viewer,clock){
 if(authority!==communityRequestAuthority||!validRecord(prior)||!currentClock(prior,clock))return null;
 const who=identity(viewer),side=who&&role(prior,who);
 return side?view(prior,side,clock):null;
}

/**
 * Plan a single update against an already loaded state. The host must persist
 * state only on changed:true using this exact expectedRevision, *atomically*
 * with any existing action receipt. A failed CAS means reread and replan;
 * it must never force-persist the stale candidate. No caller data is used
 * to grant identity, walking or NPC decisions.
 */
export function planCommunityRequest(authority,{prior=null,actor,peer,clock,command,newOffer}={}){
 if(authority!==communityRequestAuthority)return fail('authority-required');
 if(!scope(clock))return fail('clock-unverified');
 if(!ensureCommand(command))return fail('command-invalid');
 const from=identity(actor),to=identity(peer),{op,request}=command;
 if(!from||!to||from.actorKey===to.actorKey||from.cid===to.cid)return fail('identities-unverified');
 if(!decision(actor,from,to,command,clock))return fail('decision-unverified');
 if(prior!==null&&!validRecord(prior))return fail('prior-invalid');
 const side=prior&&role(prior,from);
 const previousPeer=side==='from'?prior?.to:side==='to'?prior?.from:null;
 if(prior&&(!currentClock(prior,clock)||!side||!sameParty(previousPeer,to)))return fail('scope-changed');
 const repeated=prior?.receipts.find(r=>r.side===side&&r.request===request);
 if(repeated){
  if(repeated.op!==op||(op==='offer'?command.kind!==prior.kind:command.offer!==prior.offer))
   return fail('request-conflict');
  return {ok:true,code:'already-recorded',changed:false,view:view(prior,side,clock)};
 }
 if(clock.paused)return fail('clock-paused');

 if(op==='offer'){
  if(!requestKey(newOffer)||newOffer===request||newOffer===prior?.offer)return fail('offer-key-unverified');
  if(prior&&!terminal.has(status(prior,clock))&&status(prior,clock)!=='expired')return fail('request-open');
  if(!usable(actor,clock.worldMs)||!usable(peer,clock.worldMs)||
     !nearby(actor,peer,from,to,clock.realMs))return fail('walking-peer-required');
  const next={
   protocol,offer:newOffer,kind:command.kind,epochId:clock.epochId,epochAt:clock.epochAt,
   from,to,stage:'pending',lastWorldMs:clock.worldMs,updatedAt:clock.realMs,expiresAt:clock.realMs+pendingMs,
   revision:1,confirmed:{from:false,to:false},receipts:[{side:'from',request,op}]
  };
  return write('offered',next,prior,'from',clock);
 }
 if(!prior||command.offer!==prior.offer)return fail('offer-unavailable');
 if(status(prior,clock)==='expired')return fail('offer-expired');
 if(terminal.has(prior.stage))return fail('offer-closed');
 const pending=prior.stage==='pending';
 if(pending&&!(side==='from'?op==='withdraw':['accept','decline'].includes(op))||
    !pending&&!['confirm','stop'].includes(op))return fail('decision-not-available');
 if(['accept','confirm'].includes(op)&&(!usable(actor,clock.worldMs)||!usable(peer,clock.worldMs)||
     !nearby(actor,peer,from,to,clock.realMs)))return fail('walking-peer-required');
 if(op==='confirm'&&prior.confirmed[side])return {ok:true,code:'already-confirmed',changed:false,view:view(prior,side,clock)};
 const next={...prior,from:{...prior.from},to:{...prior.to},updatedAt:clock.realMs,lastWorldMs:clock.worldMs,revision:prior.revision+1,
   receipts:[...prior.receipts.map(r=>({...r})),{side,request,op}],confirmed:{...prior.confirmed}};
 if(op==='accept'){next.stage='active';next.expiresAt=clock.realMs+activeMs}
 else if(op==='decline')next.stage='declined';
 else if(op==='withdraw')next.stage='withdrawn';
 else if(op==='stop')next.stage='stopped';
 else{
  next.confirmed[side]=true;
  if(next.confirmed.from&&next.confirmed.to)next.stage='completed';
 }
 return write(next.stage===prior.stage?'confirmation-recorded':next.stage,next,prior,side,clock);
}

/**
 * Server adapter only; does not create a route, table, NPC or clock.
 * load() supplies the command's authenticated context plus an opaque fence.
 * commit() plugs into the existing guarded transaction/receipt, returns
 * {status:'committed',offer,revision} only if the exact state was retained.
 * A changed head or unknown result is never retried by this adapter.
 */
export function createCommunityRequestAction({load,commit}={}){
 if(typeof load!=='function'||typeof commit!=='function')throw new TypeError('host bridges required');
 return async (authority,session,command)=>{
  if(authority!==communityRequestAuthority)return fail('authority-required');
  if(!ensureCommand(command))return fail('command-invalid');
  let ctx;
  try{ctx=await load(session,command)}catch{return fail('context-unavailable')}
  if(!plain(ctx)||ctx.fence==null)return fail('context-unavailable');
  const planned=planCommunityRequest(authority,{...ctx,command});
  if(!planned.changed)return planned;
  let ack;
  try{ack=await commit({fence:ctx.fence,request:command.request,next:planned.next,
    expectedOffer:planned.expectedOffer,expectedRevision:planned.expectedRevision})}
  catch{return fail('write-outcome-unconfirmed')}
  if(ack?.status==='changed')return fail('state-changed');
  if(ack?.status!=='committed'||ack.offer!==planned.next.offer||ack.revision!==planned.next.revision)
   return fail('write-outcome-unconfirmed');
  return {ok:true,code:planned.code,changed:true,view:planned.view};
 };
}
