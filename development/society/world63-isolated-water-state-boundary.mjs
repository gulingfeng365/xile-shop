// Default-closed integration of the two existing isolated write phases.
// No Worker route, migration, credentials, form or client action is built here.
export const isolatedWaterStateBoundaryPolicy=Object.freeze({mode:'isolated-water-state-boundary'});
const no=reason=>Object.freeze({mode:'no-op',reason});
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const nonceOk=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,100}$/.test(x);
const fields=['uid','cid','generation','worldEpoch','scope','session','revision'];
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const valid=x=>x&&['uid','cid','worldEpoch','session'].every(k=>key(x[k]))&&
 typeof x.scope==='string'&&/^[a-f0-9]{64}$/.test(x.scope)&&
 ['generation','revision'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=1);
const same=(a,b)=>a&&b&&fields.every(k=>a[k]===b[k]);

export function createIsolatedWaterStateBoundary({policy,env,enableWrites=false,owner,db,
 readCurrentIdentity,readSnapshot,issueExisting,consumeExisting,observeResult}={}){
 const known=policy===isolatedWaterStateBoundaryPolicy&&!!owner&&typeof owner==='object';
 const writeEnabled=known&&env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&enableWrites===true&&
  typeof db?.prepare==='function'&&typeof issueExisting==='function'&&typeof consumeExisting==='function';
 const safeLog=mode=>{try{observeResult?.(Object.freeze({component:'isolated-water-state',mode}))}catch{}};
 return async function run(caller,request){
  if(!known||caller!==owner||!object(request))return no('authority-unavailable');
  if(Object.hasOwn(request,'readOnly')&&request.readOnly===true&&Object.keys(request).length===1){
   if(typeof readCurrentIdentity!=='function'||typeof readSnapshot!=='function')return no('no-current-read-source');
   try{
    const current=await readCurrentIdentity();
    if(!valid(current))return no('no-current-read-source');
    const pin=Object.freeze(Object.fromEntries(fields.map(k=>[k,current[k]])));
    const view=await readSnapshot(pin);
    if(!same(pin,await readCurrentIdentity())||!object(view))return no('no-current-read-source');
    return Object.freeze({mode:'read-only',view});
   }catch{return no('no-current-read-source')}
  }
  if(!Object.hasOwn(request,'readOnly')||!Object.hasOwn(request,'nonce')||request.readOnly!==false||
     Object.keys(request).length!==2||!nonceOk(request.nonce))
   return no('invalid-request');
  if(!writeEnabled)return no('writes-disabled');
  if(typeof readCurrentIdentity!=='function')return no('no-current-read-source');
  try{
   const pin=await readCurrentIdentity();
   if(!valid(pin))return no('no-current-read-source');
   // A verified current life and a server-committed sealed source must
   // intersect in the authority DB. The request has only an opaque nonce.
   // The issuer+consumer themselves recheck guards in their transactions.
   const e=db.prepare(`SELECT e.actor_revision AS sourceRevision,a.revision AS currentRevision
    FROM fixture_committed_game_event e JOIN fixture_vital_actor a
     ON a.uid=e.uid AND a.cid=e.cid AND a.generation=e.generation
      AND a.world_epoch=e.world_epoch AND a.scope=e.scope
    WHERE e.world_epoch=? AND e.nonce=? AND e.uid=? AND e.cid=? AND e.generation=?
      AND e.scope=? AND e.opaque_session=? AND e.opaque_session=fixture_pinned_water_session()
      AND e.stage='committed' AND e.authority_kind='isolated-game-scene-owner-v1'
      AND e.event_class='fictional-water-effect-completed-v1' AND e.coverage='continuous-complete-deep'`)
    .get(pin.worldEpoch,request.nonce,pin.uid,pin.cid,pin.generation,pin.scope,pin.session);
   if(!e||e.currentRevision!==pin.revision||
      e.currentRevision!==e.sourceRevision&&e.currentRevision!==e.sourceRevision+1)return no('no-current-committed-source');
   const issued=issueExisting(request.nonce);
   if(issued?.ok!==true){safeLog('issue-held');return no('issuer-did-not-admit')}
   const applied=consumeExisting(request.nonce);
   if(applied?.ok!==true){safeLog('settlement-held');return no('consumer-did-not-commit')}
   const mode=applied.replay===true?'replayed':'committed';
   safeLog(mode);
   return Object.freeze({mode});
  }catch{return no('committed-source-unavailable')}
 };
}
