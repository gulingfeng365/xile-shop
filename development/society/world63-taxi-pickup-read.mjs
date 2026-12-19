import { readOfficialTaxiPickupDirectory } from './world63-taxi-pickup-directory.mjs';

// Development only. This module neither mounts HTTP nor schedules/quotes/rents a vehicle.
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9:_-]{1,95}$/.test(s);
const tick=x=>Number.isSafeInteger(x)&&x>=0;
const principalOk=p=>p&&typeof p.scope==='string'&&!!p.scope&&id(p.world)&&Number.isSafeInteger(p.generation)&&p.generation>0;
const compatible=(a,b)=>principalOk(a)&&principalOk(b)&&a.scope===b.scope&&a.world===b.world&&a.generation===b.generation;
const samePoint=(a,b)=>a&&b&&a.layer===0&&b.layer===0&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&a.x===b.x&&a.y===b.y;

// The future handler must derive readPrincipal only from its authenticated session/current persisted role.
// It must derive captureFrame only from committed walking/access and actual operator supply, not traffic art.
export function makeTaxiPickupRead({source='disabled',readClock,readPrincipal,readTopology,readDirectory=readOfficialTaxiPickupDirectory,
 captureFrame,maxAgeMs=3000}={}){
 const synthetic=source==='isolated';
 const report=(state,{pickup=null,reachable=null,availability='unknown'}={})=>({
  state,pickup,reachable,availability,...(synthetic?{synthetic:true}:{})
 });
 const goodAge=Number.isSafeInteger(maxAgeMs)&&maxAgeMs>=1&&maxAgeMs<=5000;
 return async function inspectPickup(pickupId){
  if(!['operator-committed','isolated'].includes(source))return report('not-connected');
  if(!id(pickupId))return report('invalid-pickup');
  if(!goodAge||[readClock,readPrincipal,readTopology,readDirectory].some(f=>typeof f!=='function'))return report('not-connected');
  try{
   const principal=await readPrincipal();
   if(!principalOk(principal))return report('not-authorized');
   const own={scope:principal.scope,world:principal.world,generation:principal.generation};
   const topology=await readTopology(),requestedAt=await readClock();
   if(!id(topology)||!tick(requestedAt))return report('not-connected');
   const directory=await readDirectory({topologyRevision:topology,at:requestedAt});
   const ready=synthetic?'synthetic-locations-only':'locations-only';
   if(directory?.state!==ready||!Array.isArray(directory.points))return report('not-connected');
   const matches=directory.points.filter(p=>p.id===pickupId&&p.synthetic===synthetic&&
     (p.use==='pickup'||p.use==='both')&&id(p.placeId)&&typeof p.name==='string'&&p.name.trim()&&
     samePoint(p.foot,p.foot)&&tick(p.validUntil)&&p.validUntil>requestedAt);
   if(matches.length!==1)return report('pickup-unavailable');
   const place=matches[0],foot={x:place.foot.x,y:place.foot.y,layer:0},validUntil=place.validUntil;
   const pickup={id:place.id,name:place.name.trim()};
   if(typeof captureFrame!=='function')return report('checking',{pickup});
   const frame=await captureFrame({principal:{...own},pickupId:pickup.id,foot:{...foot},topologyRevision:topology});
   const latestTopology=await readTopology(),now=await readClock(),current=await readPrincipal();
   if(!compatible(own,current))return report('not-authorized');
   if(!tick(now)||now<requestedAt||now>=validUntil||latestTopology!==topology)return report('checking');
   if(!frame||frame.source!==source||!compatible(own,frame.principal)||
      frame.pickupId!==pickup.id||frame.topologyRevision!==topology||!samePoint(frame.foot,foot)||
      !tick(frame.observedAt)||frame.observedAt>now||now-frame.observedAt>maxAgeMs||
      frame.accessComplete!==true||typeof frame.reachable!=='boolean')return report('checking',{pickup});
   if(!frame.reachable)return report('not-reachable',{pickup,reachable:false});
   if(frame.supplyComplete!==true||!tick(frame.eligibleCount))return report('checking',{pickup,reachable:true});
   return report('ready',{pickup,reachable:true,availability:frame.eligibleCount?'available-now':'unavailable-now'});
  }catch{return report('checking')}
 };
}
