// Isolated frontend contract only. Do not use the R134 visual-return key or
// an ordinary failed GET to manufacture the independently verified proof.
const tag=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const name=s=>typeof s==='string'&&s.length>0&&s.length<=320;
const time=n=>Number.isFinite(n)&&n>=0;
const safeRow=v=>v?.bus===false&&name(v.route)&&[v.x,v.y,v.angle].every(Number.isFinite);
const shortMs=450;

export function isolatedOrdinaryRoadContinuity({enabled=false}={}){
 let prior=null,latest=-Infinity;
 const clear=()=>{prior=null;return null};
 return function choose({now,viewKey,authority,packet,visible=true}={}){
  if(!time(now)||now<latest)return clear();
  latest=now;
  if(enabled!==true||visible!==true||!name(viewKey)||authority?.verified!==true||
    authority.checkedAt!==now||!tag(authority.sessionBinding)||!tag(authority.worldScope))return clear();
  if(prior&&(prior.sessionBinding!==authority.sessionBinding||prior.worldScope!==authority.worldScope||
    prior.viewKey!==viewKey))clear();
  if(packet?.kind==='complete'){
   if(!time(packet.phase)||packet.phase<(prior?.phase??0)||packet.sessionBinding!==authority.sessionBinding||
     packet.worldScope!==authority.worldScope||!Array.isArray(packet.ordinary)||packet.ordinary.length>160||
     !packet.ordinary.every(safeRow)||new Set(packet.ordinary.map(v=>v.route)).size!==packet.ordinary.length)return clear();
   const frame=Object.freeze({phase:packet.phase,ordinary:Object.freeze(packet.ordinary.map(v=>Object.freeze({...v})))});
   prior={frame,phase:packet.phase,receivedAt:now,sessionBinding:authority.sessionBinding,worldScope:authority.worldScope,viewKey};
   return {frame,held:false};
  }
  // Only the temporary failure of the vehicle inputs may be bridged. The
  // independent identity read must succeed for this decision; missing both
  // is not eligible. Never advance positions or extend this sample's lease.
  if(packet?.kind!=='retryable-packet-failure'||![502,503,504].includes(packet.status)||
    !prior||now-prior.receivedAt>shortMs)return clear();
  return {frame:prior.frame,held:true};
 };
}
