// Private read-only time source for the anonymous current model.
// Official dual-phase protocol exposes monotone worldMs separate from optional
// display calendar; no economic cursor, settlement receipt or financial authority.
// A reset/rewind is never inferred from calendar revision or browser time.
import {pin} from './current-phase-host.mjs';
export const currentModelClockAuthority=Symbol('private official clock binding');
const N=x=>Number.isSafeInteger(x)&&x>=0;
export function createCurrentModelClock({worldClock,enabled},authority){
 if(authority!==currentModelClockAuthority||typeof worldClock?.fetch!=='function'||typeof enabled!=='function')throw Error('private clock authority');
 return async ()=>{
  if(!enabled())return null;
  const response=await worldClock.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock',{method:'GET',headers:{'Cache-Control':'no-store'}}));
  if(!response.ok||!enabled())return null;
  const raw=await response.json(),a=pin.anchor;
  if(raw?.protocol!=='world63-dual-phase-v1'||!N(raw.worldMs)||raw.worldMs<a[3]||!N(raw.motionMs)||!N(raw.revision)||typeof raw.paused!=='boolean'||(raw.paused?raw.rate!==0:![1.5,50].includes(raw.rate)))return null;
  return {ok:true,source:'authoritative-anonymous-model-elapsed-v1',epochId:a[0],epochAt:a[1],elapsedWorldMs:raw.worldMs-a[1],motionMs:raw.motionMs,clockRevision:raw.revision,rate:raw.rate,paused:raw.paused,formalWrites:0,clockWrites:0,authorizesPay:false};
 };
}

