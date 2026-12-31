// Candidate for a verified public visual channel. Not mounted in a gateway.
// Callers must select scene-visible, already-authorized units and prove the
// current viewer role and durable encounter before using this adapter. These
// labels are for continuity of drawing only, never a gameplay or DB identity.
export const policeVisualLabelAuthority=Symbol('formal read-only police scene projection');
export const policeVisualUnitLimit=128;
export const policeVisualSourceLimit=64;
const encoder=new TextEncoder();
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_.:/-]{1,128}$/.test(x);
const reference=x=>x&&validId(x.encounterKey)&&validId(x.unitKey)
 ?JSON.stringify([x.encounterKey,x.unitKey]):null;
const denied=()=>({ok:false,displayOnly:true,unitLabels:[],sourceLabels:[]});
const validKey=key=>key?.type==='secret'&&key.extractable===false&&
 key.algorithm?.name==='HMAC'&&key.algorithm.hash?.name==='SHA-256'&&
 Number.isSafeInteger(key.algorithm.length)&&key.algorithm.length>=256&&
 key.usages?.length===1&&key.usages[0]==='sign';

export function createPoliceVisualLabeler({displayKey}={}){
 // A separately provisioned nonexportable signing key is mandatory. No
 // public hash fallback, default key, session-secret reuse or live migration.
 if(!validKey(displayKey))throw new TypeError('dedicated HMAC-SHA-256 display key required');
 return async function labels(request,authority){
  if(authority!==policeVisualLabelAuthority)return denied();
  const {worldKey,viewer,units,sources=[]}=request??{};
  if(!validId(worldKey)||!viewer||!validId(viewer.uid)||(viewer.cid!==null&&!validId(viewer.cid))||
     !Number.isSafeInteger(viewer.generation)||viewer.generation<1||
     !Array.isArray(units)||units.length>policeVisualUnitLimit||
     !Array.isArray(sources)||sources.length>policeVisualSourceLimit)return denied();
  const keys=Array.from(units,reference),sourceKeys=Array.from(sources,reference);
  if(keys.some(k=>k===null)||new Set(keys).size!==keys.length)return denied();
  // Freeze the accepted snapshot values before the asynchronous signature.
  const namespace=['xile-world63:police-visual:v1',worldKey,viewer.uid,viewer.cid,viewer.generation];
  try{
   const unitLabels=await Promise.all(keys.map(async key=>{
    const bytes=encoder.encode(JSON.stringify([...namespace,key]));
    const signature=await crypto.subtle.sign('HMAC',displayKey,bytes);
    return 'w63-draw-'+Array.from(new Uint8Array(signature),b=>b.toString(16).padStart(2,'0')).join('');
   }));
   // Missing, off-scene, stale or unrecognized source references never go
   // through as raw event source IDs. Preserve order for the renderer.
   const visible=new Map(keys.map((k,i)=>[k,unitLabels[i]]));
   const sourceLabels=sourceKeys.map(key=>visible.get(key)??null);
   return {ok:true,displayOnly:true,unitLabels,sourceLabels};
  }catch{return denied()}
 };
}
