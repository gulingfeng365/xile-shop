// R762 production single-layer public scene: bound probe cadence across resets.
// No relaxation of the 7-second request deadline, 8-second launch cadence,
// server authority, freshness, model scope, or snapshot expiration.
export const initialOverlaySHA='c91cfe28cf9f56d6ab4178d2c1c1a977eebad2aef1a95d0f9881abd379b2707a';
export const resetAnchor="pending=null;current=null;viewer=null;snapshot=null;nextAt=0;lastResult=null;diagnostic='viewer-not-ready';";
export const resetReplacement="// An abort need not cancel server work or a stalled response body.\n  // Keep the existing launch deadline across view/identity resets; never retain scene data.\n  pending=null;current=null;viewer=null;snapshot=null;lastResult=null;diagnostic='viewer-not-ready';";
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const enc=new TextEncoder(),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const once=(s,a,b)=>{check(typeof s==='string'&&s.split(a).length===2,'missing or ambiguous bound anchor');return s.replace(a,()=>b)};
export function preserveSceneProbeCadence(overlay){
 check(!overlay.includes(resetReplacement)&&overlay.includes('pending=job;nextAt=stamp+8000;')&&overlay.includes('alarm=schedule(job.stop,7000);')&&overlay.includes('if(!pending&&stamp>=nextAt)void issue(c,stamp);'),'single-layer probe contract changed');
 return once(overlay,resetAnchor,resetReplacement);
}
export async function composeSceneProbeCadenceAssets(assets,pins){
 const {overlay,city,shell}=assets;
 check(pins?.overlay===initialOverlaySHA&&await sha(overlay)===pins.overlay&&await sha(city)===pins.city&&await sha(shell)===pins.shell,'exact verified assets required');
 const oRefs=[...city.matchAll(/\.\/city2d-formal-local-scene-overlay\.js\?v=[^'"]+/g)].map(x=>x[0]),cRefs=[...shell.matchAll(/\/world63-assets\/city2d\.js\?v=[^'"]+/g)].map(x=>x[0]);
 check(oRefs.length===1&&cRefs.length===1&&oRefs[0].includes(pins.overlay.slice(0,12))&&cRefs[0].includes(pins.city.slice(0,12)),'exact current cache chain required');
 const newOverlay=preserveSceneProbeCadence(overlay),oHash=await sha(newOverlay),nextORef=oRefs[0]+'-g10probe-'+oHash.slice(0,12);
 const newCity=once(city,oRefs[0],nextORef),cHash=await sha(newCity),nextCRef=cRefs[0]+'-g10probe-'+cHash.slice(0,12);
 const newShell=once(shell,cRefs[0],nextCRef),out={overlay:newOverlay,city:newCity,shell:newShell};
 const rollback=current=>{
  check(current?.overlay===out.overlay&&current?.city===out.city&&current?.shell===out.shell,'candidate changed after composition');
  const prior={overlay:once(current.overlay,resetReplacement,resetAnchor),city:once(current.city,nextORef,oRefs[0]),shell:once(current.shell,nextCRef,cRefs[0])};
  check(prior.overlay===overlay&&prior.city===city&&prior.shell===shell,'inexact inverse');return prior;
 };
 rollback(out);return {assets:out,rollback,report:{before:pins,after:{overlay:oHash,city:cHash,shell:await sha(newShell)},changedSlots:3,serverWrites:0}};
}
