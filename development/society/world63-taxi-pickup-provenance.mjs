// Unwired candidate admission only. No surveyed taxi curb has been admitted to the official v0 directory.
// readRegistration and readRoad must be server-owned public registry/topology readers; never supplied by a browser.
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9:_-]{1,95}$/i.test(s);
const point=p=>!!p&&p.layer===0&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const same=(a,b)=>point(a)&&point(b)&&a.x===b.x&&a.y===b.y;
const time=t=>Number.isSafeInteger(t)&&t>=0;
const pickup='taxi-pickup-curb';

export function verifyTaxiRegistrationProvenance(candidate,{readRegistration,readRoad,topologyRevision,at,isolated=false}={}){
 if(!candidate||!id(candidate.id)||!id(topologyRevision)||!time(at)||
    typeof readRegistration!=='function'||typeof readRoad!=='function')return null;
 const source=isolated?'isolated-curb-registry':'municipal-curb-register';
 try {
  const registered=readRegistration(candidate.id);
  if(!registered||registered.id!==candidate.id||registered.synthetic!==isolated||registered.source!==source||
     registered.kind!==pickup||registered.permit!=='public-passenger-pickup'||registered.active!==true||
     !id(registered.proofRef)||!id(registered.cityId)||!id(registered.placeId)||!id(registered.roadId)||
     !point(registered.foot)||!time(registered.validFrom)||!time(registered.validUntil)||
     at<registered.validFrom||at>=registered.validUntil||registered.topologyRevision!==topologyRevision)return null;
  // Either role for a real curb is separate from station walls/platforms, car lanes, and bus-only stops.
  const road=readRoad(registered.roadId,{...registered.foot},topologyRevision);
  if(!road||road.id!==registered.roadId||road.cityId!==registered.cityId||
     road.topologyRevision!==topologyRevision||road.declaredUse!==pickup||
     road.walkingSurface!=='roadside-footway'||road.walkingConnection!==true||road.motorLane!==false||
     road.busOnly!==false||road.platform!==false||road.vehicleStopAllowed!==true||
     !same(road.foot,registered.foot))return null;
  return {id:registered.id,placeId:registered.placeId,cityId:registered.cityId,roadId:registered.roadId,
   foot:{x:registered.foot.x,y:registered.foot.y,layer:0},topologyRevision,enabled:true,
   use:'pickup',validFrom:registered.validFrom,validUntil:registered.validUntil,synthetic:isolated};
 }catch{return null}
}
