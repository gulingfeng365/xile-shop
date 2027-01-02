// Compact binding of original F34/F35/F36 observations to current exact
// district source reads. Historical browser evidence is not current render,
// approval, an A stage, or proof of visible models in another camera.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),hash=x=>sha(JSON.stringify(x)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fixtures=Object.fromEntries([
 ['waterfront','xl-map-02-f-waterfront-source-observation.json','48ab19f413565bfd9c11c0f196d7383d475370f1503b0103a9f2af7c36ceb3d3'],
 ['pattern','xl-map-02-f-frontage-pattern-observation.json','f5bf72a7fb436a78fe5e05a8d70e01e54eceb2057cc93aab99ddd7160388f973'],
 ['coverage','xl-map-02-f-frontage-pattern-coverage-observation.json','a66bc85a64e7957c3c2cf2ab69fa521d7d82663b030a78e27bba317816a967a2'],
 ['visibility','xl-map-02-f-frontage-pattern-visibility-observation.json','42f822f35a51662d0a4fba263745b327c378747f66c1c823a4d4b7b9345fba72']
].map(([key,file,digest])=>{const bytes=readFileSync(new URL('./'+file,import.meta.url));if(sha(bytes)!==digest)throw Error('original F historical source fixture mismatch');return [key,{digest,value:JSON.parse(bytes)}];}));
export function projectSourceVisualReview({district,sourceDigest,aPin,pattern,waterfront,survey,bFootwayEvidence=null}={}){
 if(!district||![pattern,waterfront,survey].every(x=>x?.districtId===district&&x.sourceDigest===sourceDigest&&same(x.aPin,aPin)&&x.activationEligible===false)||pattern.geometryChanged!==false||waterfront.geometryChanged!==false||survey.geometryChanged!==false)throw Error('current F visual source pins mismatch');
 const {patternDigest,...pb}=pattern,{waterfrontDigest,...wb}=waterfront,{surveyDigest,...sb}=survey;
 if(hash(pb)!==patternDigest||hash(wb)!==waterfrontDigest||hash(sb)!==surveyDigest)throw Error('current F visual projection digest mismatch');
 const prior=fixtures.pattern.value.districts.find(d=>d.districtId===district),wd=fixtures.waterfront.value.districts.find(d=>d.district===district),
  primary=fixtures.coverage.value.views.filter(r=>r.districtId===district),extra=fixtures.visibility.value.observations.filter(r=>r.districtId===district);
 const historicPinned=Object.values(fixtures).every(x=>x.value.sourceRevision===aPin.sourceRevision)&&prior?.patternDigest===patternDigest&&wd?.waterfrontDigest===waterfrontDigest;
 let observed=null;
 if(historicPinned){
  const allIds=new Set(pattern.rows.map(x=>x.id)),supported=new Set(pattern.rows.filter(r=>r.originalStampSupported).map(r=>r.id)),
   ids=primary.flatMap(r=>r.directionIds),actualStamps=[...new Set([...primary.flatMap(r=>r.originalStampIds),...extra.flatMap(r=>r.trials.flatMap(t=>t.stampIDs))])];
  if(primary.length!==9||new Set(primary.map(r=>r.blockKey)).size!==9||ids.length!==allIds.size||ids.some(id=>!allIds.has(id))||actualStamps.some(id=>!supported.has(id))||extra.some(r=>!primary.some(p=>p.blockKey===r.blockKey&&p.angle===r.firstAngle&&p.pixelChanges===0&&same(p.sourceFrame,r.sourceFrame))))throw Error('original historical camera context mismatch');
  // Independent earlier six extra rotations may account for additional
  // supported IDs; retain global 107 observation without allocating by guess.
  const main=primary.find(r=>r.pixelChanges>0),fallback=extra.find(r=>r.additionalViewShowsPattern),representative=main?{blockKey:main.blockKey,angle:main.angle,sourceFrame:main.sourceFrame,priorPixels:main.pixelChanges}:
   fallback?{blockKey:fallback.blockKey,angle:fallback.trials.find(t=>t.pixels>0).angle,sourceFrame:fallback.sourceFrame,priorPixels:fallback.trials.find(t=>t.pixels>0).pixels}:null;
  observed={status:'historical-original-source-camera-observations-match-not-live-render',fixturePins:Object.fromEntries(Object.entries(fixtures).map(([key,v])=>[key,v.digest])),patternDigest,waterfrontDigest,
   primaryViews:primary.map(r=>({blockKey:r.blockKey,angle:r.angle,pixelChanges:r.pixelChanges,sourceFrame:r.sourceFrame,hitFaces:r.hitFaces})),primaryPositive:primary.filter(r=>r.pixelChanges>0).length,primaryZero:primary.filter(r=>r.pixelChanges===0).length,
   complementaryViews:extra.map(r=>({blockKey:r.blockKey,firstAngle:r.firstAngle,firstPixelChanges:r.firstPixelChanges,trials:r.trials.map(t=>({angle:t.angle,pixels:t.pixels,sourceHits:t.sourceHits})),positive:r.additionalViewShowsPattern})),supportedStampIds:[...supported],requestedStampIdsInListedPrimaryAndComplementaryViews:actualStamps,representative};
 }else observed={status:'historical-source-camera-observation-pin-mismatch',reason:'current-original-source-does-not-match-prior-browser-fixture',representative:null};
 let B=null;
 if(bFootwayEvidence){const {evidenceDigest,...body}=bFootwayEvidence;if(hash(body)!==evidenceDigest||body.districtId!==district||body.currentSurveyDigest!==surveyDigest||!same(body.aPin,aPin)||body.activationEligible!==false)throw Error('original B source review not bound');
  B={status:body.status,evidenceDigest,ownerSourceCommit:body.ownerSourceCommit,registryPin:body.currentOwnerPins,pointCount:body.verifiedTargetPoints,unknownPointRequests:body.unknownRequests,oldFirstEdgeCombinedRuns:body.historicalFirstEdgeCombinedRuns,wholeRunTraversabilityVerified:false,
   pointProofs:body.rows.map(r=>({id:r.id,blockKey:r.blockKey,axis:r.axis,side:r.side,run:r.run,proofDigest:r.proofDigest,pathDigest:r.pathDigest??null,status:r.status,reason:r.reason??null,originalTarget:r.originalTarget,formalArrivalVerified:false})),
   nativeContinuity:body.nativeContinuity?{status:body.nativeContinuity.scope,sourceCommit:body.nativeContinuity.ownerSourceCommit,receiptSha256:body.nativeContinuity.receiptSha256,subruns:body.nativeContinuity.verifiedDisjointSubruns,unknownRequests:body.nativeContinuity.unknownRequests,totalIndependentMetres:body.nativeContinuity.totalIndependentMetres,interRunBridgeVerified:false,chains:body.nativeContinuity.rows.map(r=>({id:r.id,run:r.run,reviewDigest:r.reviewDigest,pathDigest:r.chainPathDigest??null,status:r.status}))}:null};
 }
 const core={districtId:district,sourceDigest,aPin,scope:'original-source-visual-survey-evidence-not-A-stage',
  frontage:{patternDigest,originalFrontageDigest:pattern.frontageDigest,role:pattern.role,profile:pattern.profile,summary:pattern.summary,
   impactedVisualSourceObjects:pattern.rows.map(r=>({id:r.id,blockKey:r.blockKey,sourceUse:r.sourceUse,sourceFacing:r.sourceFacing,sourceGeometryDigest:r.sourceGeometryDigest,originalDoor:r.sourceDoorWorld,originalStampSupported:r.originalStampSupported,stampUnsupportedReason:r.stampUnsupportedReason,visualBayWidthM:r.visualBayWidthM,directionMarkStatus:r.directionMarkStatus,actualSignOrRoute:null}))},
  waterfront:{waterfrontDigest,sampledTileSourceDigest:waterfront.sampledTileSourceDigest,cataloguePointSourceDigest:waterfront.cataloguePointSourceDigest,hydrologySourceSha256:waterfront.hydrologySourceSha256,declaredRiverIds:waterfront.declaredRiverIds,summary:waterfront.summary,waterFeatureTiles:waterfront.waterFeatureTiles.map(t=>({key:t.key,sourceDigest:t.sourceDigest,flags:t.flags})),witnesses:waterfront.witnesses.map(r=>({blockKey:r.tileKey,riverId:r.riverId,point:r.point,sourceDigest:r.sourceDigest,pointEvidence:r.pointEvidence,actualShoreline:null,oppositeBank:null})),actualWaterExtent:null,formalLandRights:null},
  survey:{surveyDigest,summary:survey.summary,microspaceDesign:{scope:survey.microspaceDesign.scope,profile:survey.microspaceDesign.profile,sourceSamples:survey.microspaceDesign.sourceSamples,colourCells:survey.microspaceDesign.colourCells,protectedCells:survey.microspaceDesign.protectedCells},microspace:survey.blocks.flatMap(b=>b.microspace.sample?[{id:b.microspace.sample.id,blockKey:b.blockKey,sourceGeometryDigest:b.sourceGeometryDigest,sourceAreaM2:b.microspace.sample.sourceAreaM2,sourceDoorId:b.microspace.sample.sourceServiceDoorId,sourceDoorPathDigest:hash(b.microspace.sample.sourceDoorPath.path),formalPlacementEligible:false}]:[])},
  B:B??{status:'original-B-owner-current-receipts-unavailable',wholeRunTraversabilityVerified:false},observed,geometryChanged:false,formalPlacementEligible:false,activationEligible:false};
 return {...core,sourceVisualDigest:hash(core)};
}
