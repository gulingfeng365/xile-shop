// Local preflight only: A editor may consume the blocked impact plan, but B
// cannot authorize a physical edit, sign a route, or stage a formal object.
import {createHash} from 'node:crypto';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sha=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const eq=(a,b)=>{try{return a!==undefined&&b!==undefined&&hash(a)===hash(b)}catch{return false}};
const scope='candidate-physical-route-impact-v1';
const failure=reason=>({scope,status:'blocked',reason,planDigest:null,activationEligible:false,formalWriteAuthorized:false,physicalRouteModified:false});
function linePin(l){return {lineId:l.lineId,physicalId:l.physicalId,source:l.source,pathDigest:l.pathDigest,ownerDependencyDigest:hash([l.source,l.physicalId,l.pathDigest,l.stationDigest,l.shardPins,l.seamPins,l.transitions,l.unknown])};}
function polygonRect(footprint){
 if(footprint?.type!=='Polygon'||!Array.isArray(footprint.coordinates)||footprint.coordinates.length!==1)return null;
 const p=footprint.coordinates[0];if(!Array.isArray(p)||p.length!==5||!eq(p[0],p[4])||!p.every(x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)))return null;
 const xs=p.map(x=>x[0]),ys=p.map(x=>x[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 if(w<=0||h<=0||new Set(p.slice(0,4).map(x=>JSON.stringify(x))).size!==4||p.slice(1).some((q,i)=>q[0]!==p[i][0]&&q[1]!==p[i][1]))return null;
 return [x,y,w,h];
}
export function createCandidatePhysicalImpactPlanner({reviewer,index,transit,graph,registryPin,expectedBaseDigest,readCurrentPins,readBaseObject,maxPlans=64}={}){
 if(typeof reviewer?.review!=='function'||typeof reviewer?.verifyCandidatePin!=='function'||index?.shards?.length!==296||transit?.lines?.length!==199||typeof graph?.summary!=='function'||!sha(registryPin?.registryDigest)||!sha(expectedBaseDigest)||typeof readCurrentPins!=='function'||typeof readBaseObject!=='function'||!Number.isSafeInteger(maxPlans)||maxPlans<1||maxPlans>256)throw Error('exact original candidate and owner pins required');
 const sourcePin={...index.pin},summary=graph.summary(index),linePins=new Map(transit.lines.map(l=>[l.lineId,linePin(l)])),shardPins=new Map(index.shards.map(s=>[s.districtId,s.digest]));
 if(linePins.size!==199||shardPins.size!==296||!eq(sourcePin,transit.snapshot))throw Error('original source mismatch');
 const unknownPathIds=[...linePins.values()].filter(l=>!l.pathDigest).map(l=>l.lineId).sort(),originalLineIds=[...linePins.values()].filter(l=>l.pathDigest).map(l=>l.lineId).sort(),plans=new Map(),byRequest=new Map();
 let physicalRecomputations=0;
 function current(query,selected=[]){
  try{
   const p=readCurrentPins();if(p.baseDigest!==expectedBaseDigest||!eq(sourcePin,p.index.pin)||!eq(sourcePin,p.transit.snapshot)||p.registryPin.registryDigest!==registryPin.registryDigest||!eq(summary,p.graph.summary(p.index)))return false;
   if(query&&p.index.shards.find(s=>s.districtId===query.districtId)?.digest!==shardPins.get(query.districtId))return false;
   const latest=new Map(p.transit.lines.map(l=>[l.lineId,linePin(l)]));if(latest.size!==199)return false;
   for(const id of [...selected,...unknownPathIds])if(!eq(latest.get(id),linePins.get(id)))return false;
   return true;
  }catch{return false}
 }
 // All source state remains intact. Source pin validation is local to the
 // affected lines and candidate district, plus the pinned current base.
 function inspect(query,request){
  if(request?.expectedBaseDigest!==expectedBaseDigest||!current(query))return failure('candidate-base-or-source-stale');
  if(!Array.isArray(request.operations)||request.operations.length!==1||!eq(request.declaredDistricts,[query?.districtId]))return failure('candidate-edit-scope-mismatch');
  const op=request.operations[0],r=op?.record;
  if(op?.operation!=='replace-physical-geometry'||op.id!==query?.id||r?.id!==op.id||r.sourceId!==op.id||r.layer!=='physical'||r.appearance!==null||!sha(op.expectedObjectDigest)||!eq(r.districtIds,[query.districtId])||!eq(r.dependencies,[{districtId:query.districtId,shardDigest:query.shardDigest}])||r.geometry?.type!=='owner-footprint-polygon'||!eq(r.geometry.entrance,query.originalMarker)||!eq(polygonRect(r.geometry.footprint),query.candidateRect)||r.evidenceDigest!==query.candidateDigest)return failure('candidate-edit-owner-geometry-mismatch');
  let original;try{original=readBaseObject({snapshotDigest:expectedBaseDigest,id:query.id})}catch{}
  if(!original||original.id!==query.id||original.layer!=='physical'||original.sourceId!==query.id||original.objectDigest!==op.expectedObjectDigest||!eq(original.geometry?.entrance,query.originalMarker)||!eq(polygonRect(original.geometry?.footprint),query.originalRect)||!eq(original.dependencies,r.dependencies))return failure('original-A-object-pin-missing-or-stale');
  const requestKey=hash([query,op]);
  if(!reviewer.verifyCandidatePin(query))return failure('candidate-owner-pin-unverified');
  const cached=plans.get(byRequest.get(requestKey));
  if(cached){if(!current(query,cached.validatedIds))return failure('candidate-base-or-source-stale');return structuredClone(cached.plan);}
  if(plans.size>=maxPlans)return failure('local-review-budget-exhausted');
  physicalRecomputations++;
  const result=reviewer.review(query),e=result.physicalEvidence;
  if(!e||!sha(result.reviewDigest))return failure(result.reason??'physical-evidence-unknown');
  const changed=!e.unchanged, affected=changed?e.lineEvidence.filter(l=>l.requiresReview).map(l=>({line:linePins.get(l.lineId),relation:l.relation,sourceSegmentIndex:l.segment,originalPathModified:false})):[];
  if(affected.some(l=>!l.line||!l.line.pathDigest))return failure('source-line-pin-unverified');
  const affectedIds=affected.map(x=>x.line.lineId),validatedIds=e.lineEvidence.map(l=>l.lineId),reviewDoors=changed?e.doorEvidence.filter(d=>d.originalPathBlocked||d.newDoorObstruction).map(d=>({id:d.id,originalMarker:d.point,originalPathDigest:d.originalPathDigest,originalPathBlockedInShadow:d.originalPathBlocked,newDoorObstructionInShadow:d.newDoorObstruction})):[];
  const unknownDoors=changed?e.doorEvidence.filter(d=>!d.originalPathDigest).map(d=>({id:d.id,originalMarker:d.point})):[];
  if(!current(query,validatedIds))return failure('candidate-base-or-source-stale');
  const originalEvidence={districtId:query.districtId,shardDigest:query.shardDigest,tileKey:e.tileKey,originalMarker:e.originalMarker,doorPins:e.doorEvidence.map(d=>({id:d.id,point:d.point,pathDigest:d.originalPathDigest})),linePins:e.lineEvidence.map(l=>linePins.get(l.lineId)),topologyDigest:hash(summary),physicalRouteModified:false};
  const body={scope,status:'blocked-candidate-impact-plan',editorDisposition:'deny-physical-plan-no-rights-or-full-route-proof',reason:result.reason,candidateId:query.id,candidateBaseDigest:expectedBaseDigest,operationDigest:hash(op),physicalReviewDigest:result.reviewDigest,sourcePin:{...sourcePin,registryDigest:registryPin.registryDigest},originalEvidence,
   review:{candidateGeometryChanged:changed,sameTile:e.sameTile,strictDistrict:e.strictDistrict,roadHitCount:e.roadHits,roadWitnesses:e.roadWitnesses,lostHullCount:e.vehicleLost,lostHullWitnesses:e.lostHullWitnesses,neighborBuildingIds:e.neighbors.map(n=>n.id),doorPathsNeedingReview:reviewDoors,doorPathsUnknown:unknownDoors,linePinsNeedingReview:affected,unknownLinePathIds:unknownPathIds,partialEvidenceOnly:true},
   // Mark local candidate cache impact only, not loss of access in the source.
   candidateLineCacheInvalidation:affectedIds.sort(),retainedOriginalLineIds:originalLineIds,formalRouteInvalidation:[],physicalRouteModified:false,formalWriteAuthorized:false,activationEligible:false};
  const planDigest=hash(body),plan={...body,planDigest};
  if(!plans.has(planDigest)){if(plans.size>=maxPlans)return failure('local-review-budget-exhausted');plans.set(planDigest,{plan,query:structuredClone(query),affectedIds,validatedIds,requestKey});byRequest.set(requestKey,planDigest);}
  return structuredClone(plan);
 }
 function cancel(planDigest){
  const saved=plans.get(planDigest);if(!saved)return failure('unknown-or-already-cancelled-plan');
  if(!current(saved.query,saved.validatedIds))return failure('candidate-base-or-source-stale');
  plans.delete(planDigest);byRequest.delete(saved.requestKey);
  // Other pending reviews may still require the same line re-review; cancelling
  // one never clears another candidate’s warning or changes source caches.
  const stillAffected=new Set([...plans.values()].flatMap(p=>p.affectedIds));
  return {scope,status:'cancelled-candidate-only',planDigest,originalEvidence:structuredClone(saved.plan.originalEvidence),restoredCandidateReviewLineIds:saved.affectedIds.filter(id=>!stillAffected.has(id)).sort(),remainingCandidateReviewLineIds:[...stillAffected].sort(),retainedOriginalLineIds:originalLineIds,formalRouteInvalidation:[],physicalRouteModified:false,formalWriteAuthorized:false,activationEligible:false};
 }
 function read(planDigest){const saved=plans.get(planDigest);return saved&&reviewer.verifyCandidatePin(saved.query)&&current(saved.query,saved.validatedIds)?structuredClone(saved.plan):null;}
 // Never return true for a physical edit from B. Caller A can separately
 // authorize source base records, but must not substitute B review for rights.
 return Object.freeze({inspect,cancel,read,verifyPhysicalEdit(){return false},stats:()=>({pendingPlans:plans.size,physicalRecomputations,sourceTopologyDigest:hash(summary),formalWriteAuthorized:false})});
}
