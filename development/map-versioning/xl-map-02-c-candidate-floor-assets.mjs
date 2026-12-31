// Bounded isolated candidate preview assets; callers must reauthorize and
// revalidate current source pin BEFORE requesting a scoped asset.
import {createHash} from 'node:crypto';
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const id=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const safeSvg=s=>typeof s==='string'&&s.length<250000&&s.startsWith('<svg ')&&!/<script|foreignObject|\son\w+\s*=|(?:href|src)\s*=|<!/i.test(s);
export function createCandidateFloorAssetCache({maxResident=12}={}){
 if(!Number.isSafeInteger(maxResident)||maxResident<1||maxResident>32)throw Error('invalid candidate asset cache bound');
 const resident=new Map(),pending=new Map(),activePins=new Map();let hits=0,misses=0,coalesced=0,notModified=0,svgBytes=0;
 async function read({scopeDigest,sourcePinDigest,building,floor,ifAssetDigest}={},load){
  if(!id(scopeDigest)||!id(sourcePinDigest)||!/^road-\d+$/.test(building??'')||!Number.isSafeInteger(floor)||floor<1||typeof load!=='function')return null;
  const key=JSON.stringify([building,sourcePinDigest,scopeDigest,floor]);
  activePins.delete(building);activePins.set(building,sourcePinDigest);while(activePins.size>maxResident*4)activePins.delete(activePins.keys().next().value);
  // A new source generation makes all old cached assets of this building
  // unusable. Old pending responses are checked against generation on return.
  for(const old of resident.keys()){const [b,pin]=JSON.parse(old);if(b===building&&pin!==sourcePinDigest)resident.delete(old);}
  let item=resident.get(key);
  if(item){hits++;resident.delete(key);resident.set(key,item);}
  else{
   let task=pending.get(key);
   if(task)coalesced++;
   else{
    if(pending.size>=maxResident*2)return null;
    misses++;
    task=(async()=>{const svg=await load();if(!safeSvg(svg))return null;return {svg,assetDigest:digest(JSON.stringify([key,svg]))};})();
    pending.set(key,task);
   }
   try{item=await task;}finally{if(pending.get(key)===task)pending.delete(key);}
   if(!item||activePins.get(building)!==sourcePinDigest)return null;
   resident.set(key,item);while(resident.size>maxResident)resident.delete(resident.keys().next().value);
  }
  if(activePins.get(building)!==sourcePinDigest)return null;
  if(item.assetDigest===ifAssetDigest){notModified++;return {assetDigest:item.assetDigest,svg:null,notModified:true};}
  svgBytes+=Buffer.byteLength(item.svg);return {...item,notModified:false};
 }
 return {read,metrics:()=>({hits,misses,coalesced,notModified,svgBytes,residentFloorAssets:resident.size,maxResident})};
}
