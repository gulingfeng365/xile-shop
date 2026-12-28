// Exact R850 packed owner patch candidate. Only the authenticated original
// public-services GET obtains the new optional geometry field; no new route.
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
export const packedPublicGeometryPins=Object.freeze({
 deployment:'40dce4cb-15ae-4ac2-98df-ff7ccbcff470',version:'d4aa88ac-1245-489f-9188-4ae794feb1ec',
 main:'884241e8a791df49a3da105ae9573b6a3e4d1567caae771f7c14dfb625946c47',
 runtime:'a677da67f78877e55e8f7fb2d1dd0c564ef7200dd56b26e5845b668f00b0e442',
 panel:'59f4b8303188956c5a99f702d88fdd84b6293ee5bbe578e3e3ff11a53cde75f1'
});
export const packedGeometryRuntimeName='g07-public-facility-geometry-runtime.mjs';
export const packedGeometryPanelPath='/city2d-g07-public-geometry-panel.js';
export const packedGeometryCacheSuffix='-g07catalog-r850-packed-v1';
const runtimeEdits=[
 ['let D=await u8(r,t),G=await o4(r);return!D||G?.request_id!==i.request_id||G.world_ms!==i.world_ms?i4("snapshot-changed")',
  'let _g07Geometry=null;try{if(typeof o.readFacilityGeometryCatalog==="function")_g07Geometry=await o.readFacilityGeometryCatalog(c,{city:t.city,worldVersion:t.worldVersion,processedMs:t.processedMs})}catch{}let D=await u8(r,t),G=await o4(r);return!D||G?.request_id!==i.request_id||G.world_ms!==i.world_ms?i4("snapshot-changed")'],
 ['actualGeneratedEnrollment:null,facilities:[H,...C]},publicSafety:{status:"await-verified-actual-service-owner"}',
  'actualGeneratedEnrollment:null,facilities:[H,...C]},facilityGeometry:_g07Geometry,publicSafety:{status:"await-verified-actual-service-owner"}'],
 ['d=await y8(e,l,{readProcessedAgeEvidence:async()=>R8},B0);if(!d.ok)return null;',
  'd=await y8(e,l,{readProcessedAgeEvidence:async()=>R8,readFacilityGeometryCatalog:async(map,q)=>{let G=await import("./'+packedGeometryRuntimeName+'");return G.readPackedPublicFacilityGeometryCatalog(map,q,{workplaceSpace:R2,resolve:Un,blocker:f1})}},B0);if(!d.ok)return null;'],
 ['let c=await E8(e.XILE_DB,l,{},be);return Br(d,c)',
  'let c=await E8(e.XILE_DB,l,{},be),_g07Summary=Br(d,c);return _g07Summary?{..._g07Summary,facilityGeometry:d.facilityGeometry??null}:null']
];
const panelEdits=[
 ["// Independent official read-only municipal/education panel. No mutations.",
  "// Independent official read-only municipal/education panel. No mutations.\nimport {appendPublicFacilityGeometryPanel} from './city2d-g07-public-geometry-panel.js?v=g07catalog-r850-packed-v1';"],
 [" }catch{if(active()&&seq===token)body.textContent='正式公共服务暂不可核验，点击刷新重试。';}};",
  " try{appendPublicFacilityGeometryPanel(body,r.facilityGeometry,r)}catch{}\n }catch{if(active()&&seq===token)body.textContent='正式公共服务暂不可核验，点击刷新重试。';}};"]
];
function apply(source,pin,edits){
 if(hash(source)!==pin)throw Error('packed owner hash mismatch');
 let candidate=source;const replacements=[];
 for(const [old,next] of edits){
  if(candidate.split(old).length!==2)throw Error('nonunique packed anchor: '+old.slice(0,100));
  const offset=candidate.indexOf(old);candidate=candidate.slice(0,offset)+next+candidate.slice(offset+old.length);
  replacements.push({offset,old,next,oldSha:hash(old),newSha:hash(next)});
 }
 let inverse=candidate;
 for(const {offset,old,next} of replacements.slice().reverse()){
  if(inverse.slice(offset,offset+next.length)!==next)throw Error('inverse anchor mismatch');
  inverse=inverse.slice(0,offset)+old+inverse.slice(offset+next.length);
 }
 if(inverse!==source)throw Error('packed inverse failed');
 return {candidate,proof:{before:pin,after:hash(candidate),bytesBefore:Buffer.byteLength(source),bytesAfter:Buffer.byteLength(candidate),replacements,reverseExact:true}};
}
export function composePackedPublicGeometryOwners(runtime,panel){
 if(runtime.includes('_g07Geometry')||runtime.includes('_g07Summary')||panel.includes('appendPublicFacilityGeometryPanel'))throw Error('duplicate feature');
 const r=apply(runtime,packedPublicGeometryPins.runtime,runtimeEdits),p=apply(panel,packedPublicGeometryPins.panel,panelEdits);
 return {runtime:r.candidate,panel:p.candidate,proof:{runtime:r.proof,panel:p.proof},newModule:packedGeometryRuntimeName,newAsset:packedGeometryPanelPath};
}
