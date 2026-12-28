// Exact content-addressed source path transport; no route inference,
// replacement, coordinate reduction, or mutation of the original review.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const exactPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const pathArray=p=>Array.isArray(p)&&p.length>0&&p.every(exactPoint);
export const sourcePathDigest=p=>{if(!pathArray(p))throw Error('invalid source path');return hash(p);};
export function scenePathReferences(value){
 const refs=new Set();
 const walk=x=>{if(!x||typeof x!=='object')return;if(x.path&&typeof x.path.pathDigest==='string')refs.add(x.path.pathDigest);
  for(const v of Object.values(x))walk(v);};
 walk(value);return [...refs].sort();
}
export function hydrateScenePaths(value,paths){
 const visit=x=>{
  if(Array.isArray(x))return x.map(visit);
  if(!x||typeof x!=='object')return x;
  const out=Object.fromEntries(Object.entries(x).map(([k,v])=>[k,visit(v)]));
  if(x.path?.pathDigest){
   const p=paths instanceof Map?paths.get(x.path.pathDigest):paths?.[x.path.pathDigest];
   if(!p||sourcePathDigest(p)!==x.path.pathDigest||p.length!==x.path.pointCount)throw Error('missing/corrupt source path');
   out.path=structuredClone(p);
  }
  return out;
 };
 return visit(value);
}
export function createScenePathCatalogue(row){
 if(!row?.districtId||!Array.isArray(row.candidates)||!Array.isArray(row.scenarioPlans))throw Error('source scene required');
 const paths=new Map();
 const project=(value,scope,create)=>{
  if(Array.isArray(value))return value.map(v=>project(v,scope,create));
  if(!value||typeof value!=='object')return value;
  const out=Object.fromEntries(Object.entries(value).map(([k,v])=>[k,project(v,scope,create)]));
  if(Array.isArray(value.path)){
   if(value.status!=='original-static-pedestrian-sample')throw Error('path without source proof');
   const digest=sourcePathDigest(value.path),old=paths.get(digest);
   if(old&&JSON.stringify(old)!==JSON.stringify(value.path))throw Error('path digest conflict');
   if(!old){if(!create)throw Error('unregistered source path');paths.set(digest,structuredClone(value.path));}
   if(scope){if(create)scope.add(digest);else if(!scope.has(digest))throw Error('path outside source scope');}
   out.path={pathDigest:digest,pointCount:value.path.length};
  }
  return out;
 };
 const sourceScope=new Set(),candidates=project(row.candidates,sourceScope,true),plans=new Map();
 for(const p of row.scenarioPlans){
  const scope=new Set(),value=project(p,scope,true);plans.set(p.id,{digest:p.planDigest,scope,value,transportDigest:hash(value)});
 }
 const baseRefs=new Set(candidates.flatMap(c=>[c.doorPath.path.pathDigest,c.streetPath.path?.pathDigest].filter(Boolean)));
 const read=(scope,digests)=>{
  if(!Array.isArray(digests)||!digests.length||digests.length>64||new Set(digests).size!==digests.length||
   digests.some(d=>!scope.has(d)||!paths.has(d)))throw Error('unknown/out-of-scope source path');
  return Object.fromEntries(digests.map(d=>[d,structuredClone(paths.get(d))]));
 };
 return Object.freeze({
  projectSource(value){return project(value,sourceScope,false)},
  projectPlan(id,digest){const p=plans.get(id);if(!p||p.digest!==digest)throw Error('stale source plan');return structuredClone(p.value);},
  planTransportDigest(id,digest){const p=plans.get(id);if(!p||p.digest!==digest)throw Error('stale source plan');return p.transportDigest;},
  basePaths:()=>baseRefs.size?read(sourceScope,[...baseRefs]):{},
  readPaths({planId=null,planDigest=null,digests}={}){
   if(!planId&&!planDigest)return read(sourceScope,digests);
   const p=plans.get(planId);if(!p||p.digest!==planDigest)throw Error('stale source plan path scope');
   return read(p.scope,digests);
  },
  stats:()=>({uniquePaths:paths.size,sourcePaths:sourceScope.size,basePaths:baseRefs.size,planPaths:[...plans.values()].map(p=>p.scope.size)})
 });
}
