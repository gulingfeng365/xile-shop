// Source-only composition candidate for the owner of the shared R850 public
// service entry. Never runs deployment, writes files, or operates Cloudflare.
import {createHash} from 'node:crypto';
export const geometryHookBase='df9f7d64ef055fa51ee71226381734b749f8b79e';
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
const specs={
 'development/society/world63-formal-public-service-planning.mjs':{
  sha:'31a7203b64a8abede7d8e91ec0b7731b953bbe57765ba0482bbcad8dc40b1169',
  patches:[
   ["  const final=await head(db,q),epoch2=await readWorld63Epoch(db);","  let facilityGeometry=null;\n  try{if(typeof readers.readFacilityGeometryCatalog==='function')facilityGeometry=await readers.readFacilityGeometryCatalog(map,{city:q.city,worldVersion:q.worldVersion,processedMs:q.processedMs})}catch{}\n  const final=await head(db,q),epoch2=await readWorld63Epoch(db);"],
   ["   publicSafety:{status:'await-verified-actual-service-owner'},","   facilityGeometry,publicSafety:{status:'await-verified-actual-service-owner'},"]
  ]},
 'development/society/world63-formal-public-service-feed.mjs':{
  sha:'1d8075b60aca302f1527b8766c873e95e8e236ad947e918b2382ff1599bab96a',
  patches:[
   ["import {workplaceSpace} from './world63-workplace-space.mjs';","import {workplaceSpace} from './world63-workplace-space.mjs';\nimport {readPublicFacilityGeometryCatalog,serializePublicFacilityGeometryCatalog,publicFacilityGeometryReadAuthority} from './world63-g07-public-geometry-read.mjs';"],
   ["facilities:p.education.facilities.map(facility)},actualEmployment:null","facilities:p.education.facilities.map(facility)},facilityGeometry:serializePublicFacilityGeometryCatalog(p.facilityGeometry,p,publicFacilityGeometryReadAuthority),actualEmployment:null"],
   ["{readProcessedAgeEvidence:async()=>aggregate},formalPublicServicesAuthority);","{readProcessedAgeEvidence:async()=>aggregate,readFacilityGeometryCatalog:(map,q)=>readPublicFacilityGeometryCatalog(map,q,publicFacilityGeometryReadAuthority)},formalPublicServicesAuthority);"]
  ]},
 'site/city2d-public-service-panel.js':{
  sha:'6560e21d61b3b2172b62ad762388b01526222fc04d985ec0472e4a068a5b360e',
  patches:[
   ["// Independent official read-only municipal/education panel. No mutations.","// Independent official read-only municipal/education panel. No mutations.\nimport {appendPublicFacilityGeometryPanel} from './city2d-g07-public-geometry-panel.js?v=g07catalog-r850v1';"],
   [" }catch{if(active()&&seq===token)body.textContent='正式公共服务暂不可核验，点击刷新重试。';}};"," appendPublicFacilityGeometryPanel(body,r.facilityGeometry,r);\n }catch{if(active()&&seq===token)body.textContent='正式公共服务暂不可核验，点击刷新重试。';}};"]
  ]}
};
function uniqueReplace(s,a,b){
 if(s.split(a).length!==2)throw Error('nonunique hook anchor: '+a.slice(0,80));
 return s.replace(a,()=>b);
}
export function composePublicFacilityGeometryHooks(sources){
 if(!sources||Object.keys(sources).length!==Object.keys(specs).length)throw Error('expected exactly three source owners');
 const transformed={},proof={};
 for(const [path,spec] of Object.entries(specs)){
  const before=sources[path];if(typeof before!=='string'||hash(before)!==spec.sha)throw Error('stale source pin: '+path);
  let after=before;
  for(const [a,b] of spec.patches)after=uniqueReplace(after,a,b);
  let inverse=after;for(const [a,b] of spec.patches.slice().reverse())inverse=uniqueReplace(inverse,b,a);
  if(inverse!==before)throw Error('inverse differs: '+path);
  transformed[path]=after;proof[path]={before:spec.sha,after:hash(after),uniquePatches:spec.patches.length,reversible:true};
 }
 return {sources:transformed,proof};
}
export const geometryHookPaths=Object.freeze(Object.keys(specs));
