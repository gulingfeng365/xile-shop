// Isolated taxi/ride-hail roadside directory. This is location metadata only.
// Do not feed player positions, map pixels, or a browser-invented dwell into this reader.
// No official survey or operator source is connected.
const officialRegistrations=Object.freeze([]);
const notConnected=Object.freeze({state:'not-connected',points:Object.freeze([])});
const exactKey=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9:_-]{1,95}$/.test(s);
const timestamp=Number.isSafeInteger;
const point=q=>!!q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&q.layer===0;
const samePoint=(a,b)=>point(a)&&point(b)&&a.x===b.x&&a.y===b.y;
const windowOpen=(q,at)=>timestamp(q.validFrom)&&timestamp(q.validUntil)&&q.validFrom>=0&&q.validFrom<=at&&at<q.validUntil;

function validatedDirectory(rows,{at,findPublicPlace,inspectAccess,topologyRevision,synthetic}={}){
 if(!timestamp(at)||at<0||!exactKey(topologyRevision)||typeof findPublicPlace!=='function'||typeof inspectAccess!=='function')return [];
 const duplicates=new Map();
 for(const q of rows)if(exactKey(q?.id))duplicates.set(q.id,(duplicates.get(q.id)??0)+1);
 const result=[];
 for(const q of rows){
  if(!q||duplicates.get(q.id)!==1||!exactKey(q.placeId)||q.enabled!==true||
   q.synthetic!==synthetic||!['pickup','dropoff','both'].includes(q.use)||
   q.topologyRevision!==topologyRevision||!point(q.foot)||!windowOpen(q,at))continue;
  let place,access;
  try {
   place=findPublicPlace(q.placeId);
   if(!place||place.id!==q.placeId||place.public!==true||place.closed!==false||
     typeof place.name!=='string'||!place.name.trim()||place.layer!==0)continue;
   access=inspectAccess({placeId:q.placeId,foot:{...q.foot},topologyRevision});
  }catch{continue}
  // Both a same-level walking connection and a lawful curb are required.
  // A successful generic route or an available shoulder does not suffice.
  if(!access||access.placeId!==q.placeId||access.topologyRevision!==topologyRevision||
   !samePoint(access.foot,q.foot)||access.sameLevel!==true||access.publicWalkingConnection!==true||
   access.surface!=='roadside-footway'||access.motorLane!==false||access.lawfulVehicleCurb!==true||
   access.blocked!==false)continue;
  result.push({id:q.id,placeId:place.id,name:place.name.trim(),use:q.use,
   foot:{x:q.foot.x,y:q.foot.y,layer:0},validUntil:q.validUntil,synthetic});
 }
 return result;
}

export function readOfficialTaxiPickupDirectory(deps){
 if(!officialRegistrations.length)return notConnected;
 const points=validatedDirectory(officialRegistrations,{...deps,synthetic:false});
 return points.length?{state:'locations-only',points}:notConnected;
}

export function readSyntheticTaxiPickupDirectory(rows,deps){
 const points=validatedDirectory(Array.isArray(rows)?rows:[],{...deps,synthetic:true});
 return {state:points.length?'synthetic-locations-only':'synthetic-not-connected',synthetic:true,points};
}
