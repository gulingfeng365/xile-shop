import {outdoorFarmTrial} from '../../site/city2d-farm-sites.js';

const canonicalPlot=outdoorFarmTrial.id;
const verdict=reason=>Object.freeze({ok:false,reason});
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const opaque=value=>typeof value==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(value);

// Internal advisory check. A reader is supplied by the server composition,
// never by an action request. No deployed service currently mints this proof.
// Use with the server's authenticated readAuthority result. Do not expose the
// result to clients as a capability or use it as permission to change assets.
export function createOfficialFarmArrivalCheck(readVerifiedArrival){
 return async (env,authority,action)=>{
  if(action?.site!==canonicalPlot)return verdict('unsupported-plot');
  if(!authority?.ok||!opaque(authority.uid)||!natural(authority.clock?.worldMs)||
     !natural(authority.clock?.revision)||typeof authority.clock?.paused!=='boolean'||
     !natural(authority.world?.version)||authority.world.version===0)
   return verdict('world-authority-unavailable');
  if(authority.clock.paused)return verdict('world-paused');
  if(typeof readVerifiedArrival!=='function')return verdict('verified-arrival-reader-unavailable');

  const {uid}=authority,{worldMs,revision:clockRevision}=authority.clock,
   {version:worldVersion}=authority.world;
  let witness;
  try{
   // No request UID, coordinates, signature, room, timestamp or event goes
   // to the reader. It must read its own latest location and the transition.
   witness=await readVerifiedArrival(env,Object.freeze({uid,site:canonicalPlot,worldVersion,clockRevision}))
  }catch{return verdict('verified-arrival-reader-unavailable')}
  if(!witness)return verdict('verified-arrival-missing');
  if(witness.source!=='authoritative-map-transition'||witness.mode!=='national-63'||
     witness.uid!==uid||witness.site!==canonicalPlot||
     !opaque(witness.transitionId)||!natural(witness.transitionRevision)||witness.transitionRevision===0)
   return verdict('verified-arrival-invalid');
  if(witness.worldVersion!==worldVersion||witness.clockRevision!==clockRevision||
     !natural(witness.enteredAtWorldMs)||!natural(witness.validUntilWorldMs)||
     witness.enteredAtWorldMs>worldMs||witness.validUntilWorldMs<=worldMs)
   return verdict('verified-arrival-stale');
  const latest=witness.latest;
  if(latest?.site!==canonicalPlot||latest?.uid!==uid||
     latest.transitionId!==witness.transitionId||latest.revision!==witness.transitionRevision)
   return verdict('actor-no-longer-at-plot');

  return Object.freeze({
   ok:true,scope:'arrival-only',mutationAllowed:false,
   expected:Object.freeze({uid,site:canonicalPlot,worldVersion,clockRevision,
    transitionId:witness.transitionId,transitionRevision:witness.transitionRevision,
    validUntilWorldMs:witness.validUntilWorldMs})
  })
 }
}
