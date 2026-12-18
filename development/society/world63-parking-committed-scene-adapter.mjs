// Internal adapter between the committed SQLite scene and the existing
// private Finder parking reader. It accepts no client position or authority.
import {models} from '../../site/city2d-vehicles.js';
const maximumDoorEnvelope=Math.ceil(Math.max(...['sedan','compact','wagon','suv'].map(k=>{
 const m=models[k];return Math.hypot(m[0],m[1]+36)
})));
const oldEpochs=new Set(['national-initial-world.formal.v1','national-initial-world.formal.v2']);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const inside=(b,p,pad=0)=>p.x-pad>=b.left&&p.x+pad<=b.right&&p.y-pad>=b.top&&p.y+pad<=b.bottom;

function epochParts(raw){
 try{
  const p=JSON.parse(raw);
  return Array.isArray(p)&&p.length===2&&oldEpochs.has(p[0])&&safe(p[1])&&JSON.stringify(p)===raw?p:null
 }catch{return null}
}

// Just one parked, closed-door vehicle, already certified by the existing
// parking reader and surrounded by a complete local scene. More than one
// registered vehicle requires a later per-vehicle hull contract; do not
// silently omit a neighboring parked car from the obstruction set.
export function isolatedParkedFinderScene({enabled=false,reader,owner,readPinnedClock,readCertifiedExtent}={}){
 const configured=enabled===true&&!!owner&&typeof owner==='object'&&typeof reader?.read==='function'&&
  typeof readPinnedClock==='function'&&typeof readCertifiedExtent==='function';
 return async function readParkedScene(request){
  if(!configured||!request)return null;
  try{
   const e=epochParts(request.worldEpoch);
   if(!e)return null;
   const pin=await readPinnedClock(),extent=await readCertifiedExtent(request);
   if(pin?.revision!==request.clockRevision||pin?.motionMs!==request.motionMs||pin.paused||!extent)return null;
   const s=await reader.read(owner,pin,extent);
   if(s?.source!=='isolated-world63-local-physics-v1'||s.complete!==true||
      s.uid!==request.actor||s.cid!==request.cid||s.generation!==request.generation||s.version!==request.version||
      s.worldEpoch!==e[0]+':'+e[1]||s.clockRevision!==pin.revision||
      s.motionMs!==pin.motionMs||s.worldMs!==pin.worldMs||s.foot?.mode!=='foot'||s.foot?.level!=='surface'||
      s.foot.motionMs!==s.motionMs||s.foot.frameRevision!==s.frameRevision||!inside(extent,s.foot)||
      !Array.isArray(s.vehicles)||s.vehicles.length!==1||!Array.isArray(s.obstacles))return null;
   const v=s.vehicles[0];
   if(v?.vehicleInstanceId!==request.vehicleInstanceId||v.kind!=='registered-parked'||
      v.frameRevision!==s.frameRevision||v.motionMs!==s.motionMs||!inside(extent,v,maximumDoorEnvelope))return null;
   return {source:'isolated-authoritative-parked-scene-v1',complete:true,actor:s.uid,cid:s.cid,generation:s.generation,
    worldEpoch:JSON.stringify(e),vehicleInstanceId:v.vehicleInstanceId,
    version:s.version,clockRevision:s.clockRevision,motionMs:s.motionMs,frameRevision:s.frameRevision,
    driver:{...s.foot,actor:s.uid},vehicles:[v],obstacles:s.obstacles};
  }catch{return null}
 };
}
