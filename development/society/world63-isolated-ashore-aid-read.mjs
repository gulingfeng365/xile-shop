// Isolated view-side read only; accepts an explicit current game-rescue
// completion, never positions, medical instructions or a client status.
const sealedAshoreReads=new WeakSet();
export const isIsolatedVerifiedAshoreRead=value=>!!value&&sealedAshoreReads.has(value);
const keys=['uid','cid','generation','worldEpoch','scope','session','revision'];
const frameKeys=['source','commitId','frameRevision','blockerRevision','motionFromMs','motionAtMs'];
const clockKeys=['protocol','paused','rate','revision','worldMs','motionMs'];
const matching=(a,b,k=keys)=>a&&b&&k.every(x=>a[x]===b[x]);
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const valid=a=>a&&['uid','cid','worldEpoch','session'].every(k=>id(a[k]))&&
 int(a.generation,1)&&int(a.revision,1)&&typeof a.scope==='string'&&/^[0-9a-f]{64}$/.test(a.scope);

export function createIsolatedAshoreAidRead({owner,env,readLifeHead,makeCommittedObserver,
 readActiveDown,readLatestRescue,onVerifiedAshore,...movement}={}){
 if(!owner||typeof owner!=='object'||env?.SOCIETY!=='sandbox'||env.WORLD63_DUAL_PHASE!=='isolated-v1'||
    typeof readLifeHead!=='function'||typeof makeCommittedObserver!=='function'||
    typeof readActiveDown!=='function'||typeof readLatestRescue!=='function')return async()=>null;
 let cut=null;
 const current=async()=>{
  const pin=cut;if(!pin)return null;
  const head=await readLifeHead();
  if(cut!==pin||!head||!matching(pin.active,{
   uid:head.uid,cid:head.cid,generation:head.generation,worldEpoch:head.worldEpoch,scope:head.scope,
   session:head.sessionBinding,revision:head.version,
  })||head.clock?.protocol!=='world63-dual-phase-v1'||head.clock.rate!==1.5||head.clock.paused!==false||
    pin.head&&(!matching(head.clock,pin.head.clock,clockKeys)||head.topologyVersion!==pin.head.topologyVersion)){
   pin.invalid=true;return null;
  }
  pin.head??=Object.freeze({topologyVersion:head.topologyVersion,clock:Object.freeze({...head.clock})});
  return head;
 };
 const observe=makeCommittedObserver({...movement,owner,env,readLifeHead:current});
 return async function read(caller,active){
  if(caller!==owner||cut||!valid(active))return null;
  const attempt={active:Object.freeze(Object.fromEntries(keys.map(k=>[k,active[k]]))),invalid:false,head:null};
  cut=attempt;
  let lastConfirmedDown;
  try{
   if(!await current())return null;
   const down=await readActiveDown(attempt.active);
   if(!matching(down?.active,attempt.active)||down.source!=='isolated-current-aid-state-v1'||
      down.state!=='safe-down-awaiting-aid'||!id(down.nonce))return null;
   lastConfirmedDown=Object.freeze({source:down.source,state:down.state,nonce:down.nonce,active:attempt.active});
   const stillWaiting=()=>lastConfirmedDown;
   const supplied=await readLatestRescue(attempt.active);
   const resolved=supplied&&{...supplied,active:{...supplied.active},witness:supplied.witness&&
    {...supplied.witness,clock:{...supplied.witness.clock}}};
   if(!await current()||attempt.invalid)return null;
   const witness=resolved?.witness;
   if(!matching(resolved?.active,attempt.active)||resolved.nonce!==lastConfirmedDown.nonce||
      resolved.source!=='isolated-committed-game-rescue-v1'||resolved.state!=='safe-shore-completed'||
      resolved.committed!==true||!id(resolved.resultId)||resolved.topologyVersion!==attempt.head.topologyVersion||
      witness?.source!=='isolated-world63-committed-foot-v1'||!id(witness.commitId)||
      !int(witness.frameRevision,1)||!int(witness.blockerRevision,1)||!int(witness.motionFromMs)||
      !int(witness.motionAtMs,witness.motionFromMs+1)||!matching(witness.clock,attempt.head.clock,clockKeys))
    return stillWaiting();
   const shore=await observe(owner,witness.commitId);
   if(!await current()||attempt.invalid)return null;
   if(shore?.observed===true&&shore.maySettle===false&&shore.region==='dry'&&shore.completeDeep===false&&
      matching(shore.provenance,witness,frameKeys)&&matching(shore.provenance.clock,witness.clock,clockKeys)){
    const latest=await readLatestRescue(attempt.active);
    if(!await current()||attempt.invalid)return null;
    if(matching(latest?.active,resolved.active)&&latest.resultId===resolved.resultId&&latest.nonce===resolved.nonce&&
       latest.committed===true&&latest.state===resolved.state&&latest.source===resolved.source&&
       latest.topologyVersion===resolved.topologyVersion&&matching(latest.witness,witness,frameKeys)&&
       matching(latest.witness.clock,witness.clock,clockKeys)){
      const proof=Object.freeze({mode:'safe-shore-completed',active:attempt.active});
      sealedAshoreReads.add(proof);
      if(typeof onVerifiedAshore==='function')onVerifiedAshore(proof);
      return null;
    }
   }
   return stillWaiting();
  }catch{
   // Infrastructure errors never produce a confirmed recovery. The caller
   // can keep the last still-current original down record if no read exists.
   return attempt.invalid?null:lastConfirmedDown;
  }finally{if(cut===attempt)cut=null}
 };
}
