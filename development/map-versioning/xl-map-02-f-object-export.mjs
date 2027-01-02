// Actual F visual objects -> A shadow-object record contract only. Physical
// exclusion candidates use a separate review schema; none can be installed.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {createVisualLayerPackage} from './xl-map-02-f-visual-layer.mjs';
import {buildOccupancyReview} from './xl-map-02-f-occupancy.mjs';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const visualSource='ee5099171815d408b6ce90563f81b5f26bcfad7b';
const reviewSource='cd9d2844dc141ea9aee9b7080f10cd98be402382';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function validatePack(pack){
 const {packageDigest,...body}=pack??{};
 if(pack?.activationEligible!==false||pack.formalValidationComplete!==false||pack?.layers?.length!==6||sha(body)!==packageDigest||
   !pack.aPin?.sourceRevision||!pack.aPin?.manifestDigest)throw Error('invalid F visual package pin');
 for(const l of pack.layers) {
  const {layerDigest,...lbody}=l;
  if(sha(lbody)!==layerDigest||l.geometryChanged!==false||l.rightsChanged!==false||l.districtId!==l.shardId)throw Error('invalid F visual layer pin');
  if(l.sourceDigest!==sha({districtId:l.districtId,shardDigest:l.shardDigest,sourceBlocks:l.sourceBlocks,retainedDoorIds:l.retainedDoorIds,objects:l.objects,segments:l.segments}))throw Error('F source layer digest mismatch');
 }
}
export function exportFVisualRecords(pack){
 validatePack(pack);
 const records=pack.layers.flatMap(l=>[
  ...l.objects.map(o=>{
   if(o.kind==='paving-visual-only'&&o.physicalOccupancyChanged===false)return {o,purpose:'paint-only-no-occupancy'};
   if(o.kind==='tree-review-point-not-planted'&&o.formalPlantingEligible===false)return {o,purpose:'review-symbol-only-not-an-object-placement'};
   throw Error('unsupported F object/nonvisual record');
  }),
  ...l.segments.map(o=>{
   if(o.geometryChanged||o.obstacleAdded)throw Error('nonvisual segment');
   return {o,purpose:'continuous-visual-strip-no-occupancy'};
  })
 ].map(({o,purpose})=>{
  if(!o.id.startsWith('xl-map-f/'+l.districtId+'/'+o.blockKey+'/')||
     !l.sourceBlocks.some(b=>b.blockKey===o.blockKey&&b.geometryDigest===o.geometryDigest))throw Error('visual source identity mismatch');
  return {id:o.id,layer:'visual',sourceId:String(o.blockKey),districtIds:[l.districtId],
   dependencies:[{districtId:l.districtId,shardDigest:l.shardDigest}],
   geometry:{type:'source-geometry-ref',sourceGeometryDigest:o.geometryDigest},
   appearance:{sourceFCommit:visualSource,sourceDigest:l.sourceDigest,layerDigest:l.layerDigest,
     object:structuredClone(o),style:structuredClone(l.style),purpose,activationEligible:false},
   evidenceDigest:l.layerDigest};
 }));
 if(records.length!==762||new Set(records.map(r=>r.id)).size!==records.length)throw Error('unexpected visual coverage');
 return records;
}
// All rectangles and rights evidence remain outside the A visual records.
export function exportFObjectDependencies(pack,review){
 const records=exportFVisualRecords(pack);
 if(review?.visualPackageDigest!==pack.packageDigest||!same(review.aPin,pack.aPin)||review.activationEligible!==false||
    review.formalPlacementEligible!==false||review.geometryChanged!==false)throw Error('stale physical review pin');
 const allowedBenchReview=[],rejectedPhysicalReview=[];
 const districts=pack.layers.map(l=>{
  const row=review.rows.find(r=>r.districtId===l.districtId);
  if(!row||row.visualLayerDigest!==l.layerDigest||row.shardDigest!==l.shardDigest||row.sourceDigest!==l.sourceDigest)throw Error('review district pin mismatch');
  const trees=l.objects.filter(o=>o.kind==='tree-review-point-not-planted');
  if(trees.length!==row.treeSlots.length||l.segments.length!==row.streetSegments.length)throw Error('review scope mismatch');
  const dependency=(obj,kind,outcome)=>({candidateSlotId:obj.id,alternativeKind:kind,districtId:l.districtId,
    sourceBlockKey:obj.blockKey,sourceGeometryDigest:obj.geometryDigest,shardDigest:l.shardDigest,visualLayerDigest:l.layerDigest,
    reviewSourceFCommit:reviewSource,geometrySampleStatus:outcome.geometryStatus,administrativeStrict:outcome.administrativeRectangle?.strictContainmentVerified===true,
    geometryRectangleWorld:outcome.rectangleWorld,geometryReasons:outcome.reasons,
    geometryReviewDigest:sha(outcome),formalRights:null,utilitySurvey:null,formalPlacementEligible:false,activationEligible:false});
  for(const s of row.streetSegments){
   const obj=l.segments.find(o=>o.id===s.id);
   if(!obj||obj.geometryDigest!==s.geometryDigest||s.hypotheticalSolid.formalPlacementEligible!==false||
      s.hypotheticalSolid.geometryStatus!=='reject-or-unverified')throw Error('unexpected street solid review');
   rejectedPhysicalReview.push(dependency(obj,'street-solid',s.hypotheticalSolid));
  }
  for(const s of row.treeSlots){
   const obj=trees.find(o=>o.id===s.id);
   if(!obj||obj.geometryDigest!==s.geometryDigest||s.candidateTree.formalPlacementEligible!==false||s.candidateBench.formalPlacementEligible!==false||
      s.candidateTree.geometryStatus!=='reject-or-unverified')throw Error('unexpected tree/bench review');
   rejectedPhysicalReview.push(dependency(obj,'tree-square',s.candidateTree));
   const bench=dependency(obj,'bench-alternative',s.candidateBench);
   if(s.candidateBench.geometryStatus==='geometry-sample-pass-review-only'&&bench.administrativeStrict&&s.candidateBench.reasons.length===0)allowedBenchReview.push(bench);
   else rejectedPhysicalReview.push(bench);
  }
  return {districtId:l.districtId,shardId:l.shardId,shardDigest:l.shardDigest,visualLayerDigest:l.layerDigest,sourceDigest:l.sourceDigest,
   sourceBlocks:structuredClone(l.sourceBlocks),visualIds:records.filter(r=>r.districtIds[0]===l.districtId).map(r=>r.id)};
 });
 if(allowedBenchReview.length!==64||rejectedPhysicalReview.length!==84)throw Error('unexpected physical review decision coverage');
 const body={schema:'xl-map-02-f-object-dependency-export-v1',scope:'visual-overlay-and-separate-physical-review-only',
  visualSourceFCommit:visualSource,reviewSourceFCommit:reviewSource,aPin:pack.aPin,visualPackageDigest:pack.packageDigest,
  districts,visualRecords:records,geometryReviewOnlyBenches:allowedBenchReview,rejectedPhysicalReview,
  // Explicitly not a generic list of objects to pass to a physical installer.
  physicalRecords:[],formalRights:null,activationEligible:false};
 return {...body,exportDigest:sha(body)};
}
export function buildFObjectExport({a,b,aBoundary}={}){
 if(!a||!b||!aBoundary)throw Error('A/B/boundary owner modules required');
 return exportFObjectDependencies(createVisualLayerPackage({a,b}),buildOccupancyReview({a,b,aBoundary}));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.env.XL_MAP_A_MODULE||!process.env.XL_MAP_A_BOUNDARY_MODULE||!process.env.XL_MAP_B_MODULE)throw Error('explicit owner modules required');
 const a=await import(process.env.XL_MAP_A_MODULE),aBoundary=await import(process.env.XL_MAP_A_BOUNDARY_MODULE),b=await import(process.env.XL_MAP_B_MODULE);
 console.log(JSON.stringify(buildFObjectExport({a,aBoundary,b}),null,2));
}
