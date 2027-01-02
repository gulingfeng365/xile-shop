// Source-only adapter: preserve all original city-rail hosts before candidate integration.
// This is not a signed map, real route operation, property grant, or migration.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {gzipSync} from 'node:zlib';
import {national,metre} from '../../../site/city2d-grid.js';
import {mapFormat,bayId} from '../../../site/city2d-map-contract.js';
import {readBlock,openDistrict} from '../../../site/city2d-rebuild-district.js';
import {cityEntrance,cityPlatform} from '../../../site/city2d-rebuild-metro-city.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {readArtifact,encode,sha,hash} from './artifact.mjs';
const sourceNativePins=Object.freeze({"site/city2d-grid.js":"0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb","site/city2d-map-contract.js":"b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe","site/city2d-rebuild-district.js":"006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942","site/city2d-rebuild-block.js":"8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98","site/city2d-rebuild-streets.js":"85e605b4db9e42de889d9ac5dd722231c8597fd95bfc37d60c0bf06951c40e02","site/city2d-rebuild-housing.js":"104f1cd2a00b81fe44865f39f1123128fa4133f4bd3c78a8beec7a7b57e57b0b","site/city2d-rebuild-services.js":"1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d","site/city2d-rebuild-physics.js":"da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744","site/city2d-rebuild-floor.js":"d146fa4991a195be62f2c1a30495c938654f2931d876bb7d49ac877ddfecfd47","site/city2d-rebuild-metro-city.js":"24e631c6bdc670e498c56ec08a5425106b1708cdd65b43658534700bcccaf03c","site/city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","development/map-versioning/rebuild/artifact.mjs":"0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf","development/map-versioning/rebuild/placement.mjs":"85ef79dadce6acf9f1fb69059ffcd496e6386a1e6280f3f49e7fffeb2faa8d75","development/map-versioning/rebuild/housing-design.mjs":"ee911e39a571b07b005232a9ee2e88243eb2a323a74942dbf59fca7dd852c19c","development/map-versioning/rebuild/services.mjs":"28e462c5083ba250aec043a458f8f233e0bed12d48d3bc45da8324cd3af825d1","site/city2d-rebuild-ground.js":"6cf94755e11e2b43d48f4ec0c2d7746b98f82397c9489f7ba6e5fea1c147025c","site/city2d-streets.js":"00df23619a602ffac848f9ec138c4275a96cedb529d30ea5be9f2df598b03596","site/city2d-rebuild-links.js":"42955b9f0835a6cf73ce3f1c5c5d60eac9a320ee21e01ca8487234f5dee7055f","site/city2d-rebuild-air-airport.js":"1c070351a9e4657a177a4c96c036f892e582c57245ff92b9655de8257a4f3cbe","site/city2d-corridors.js":"0513a146ab6a017f2857aedd7754015decc82a2d0d89c4977ab301032e735018","site/city2d-coast-port-access.js":"07ff80a4e087a3bddacd578fb14a0d183b2f574385d2d43df9f18c2e58e4d8cf"});
const pin=Object.freeze({...mapFormat,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const sourcePins=Object.freeze({inventory:'834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e',blockers:'6211752c31c0a8008f855c42f12ded247c06b446d474eb70a53a9961e960462c',impactSource:'1cba8f95b4dcdec388ff77f429e74ceb6b1bc17348ca2a09e29a2eaacec45f2f',five:'93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b',firstSix:'127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09',nextTwo:'299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b',last:'5dbec5b58b335ca81311bd843181297be163e1890b563fc4b69a23dd16f1e23c'});
const safe={sourceOnly:true,signedMap:false,authorizesWrite:false,mayActivate:false,actualLandRights:null,actualMigrationApproval:null,actualStationOperatingService:null,actualAnnexOperation:null,actualRoadAccess:null};
const check=(v,m)=>{if(!v)throw Error(m)};
const readExact=(bytes,digest,label)=>{check(sha(bytes)===digest,label+' exact bytes mismatch');return JSON.parse(bytes);};
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1],blockKey=(p,i)=>p+'\0'+i;
function exactManifest(s){return s&&s.sourceOnly===true&&s.mayActivate===false;}
function annexCoverage(inputs){
 const five=readExact(inputs.five,sourcePins.five,'five annex evidence'),first=readExact(inputs.firstSix,sourcePins.firstSix,'six annex evidence'),two=readExact(inputs.nextTwo,sourcePins.nextTwo,'next two annex evidence'),last=readExact(inputs.last,sourcePins.last,'last annex evidence');
 check([five,first,two,last].every(x=>same(x.pin,pin)&&exactManifest(x))&&five.counts.selected===5&&first.counts.selected===6&&two.counts.selected===1&&last.proposal?.mayActivate===false,'annex source scope differs');
 const rows=[...five.rows,...first.rows.filter(r=>r.proposal),...two.rows.filter(r=>r.proposal),last],out=new Map();
 for(const x of rows){check(!out.has(x.stationId)&&x.hostId&&x.blockKey&&x.actualOperatingCapacity===null&&x.actualLandRights===null&&x.formalWriteAuthorized===false,'invalid annex source scope');
  const nodes=x.proposal?[x.proposal]:x.splitProposal?.componentShapes;
  check(nodes?.length&&nodes.every(n=>n?.mayActivate===false&&n.actualLandRights===null&&n.actualNewBuildingId===null&&n.actualRoadAccess===null&&n.formalWriteAuthorized===false),'annex is not inert');
  out.set(x.stationId,{district:x.district,hostId:x.hostId,blockKey:x.blockKey,sourceDigest:x===last?sourcePins.last:five.rows.includes(x)?sourcePins.five:first.rows.includes(x)?sourcePins.firstSix:sourcePins.nextTwo,geometryQ:nodes.map(n=>n.q),newLandReservationCount:x===last?0:nodes.length,actualAnnexOperation:null,actualLandRights:null,actualRoadAccess:null,mayActivate:false});
 }
 check(out.size===13&&[...out.values()].reduce((n,x)=>n+x.geometryQ.length,0)===19&&[...out.values()].reduce((n,x)=>n+x.newLandReservationCount,0)===18,'wrong annex planning envelope count');
 return out;
}
async function impactModule(sourceRoot,sourceText){
 check(sha(sourceText)===sourcePins.impactSource,'exact #2461 original impact source bytes required');
 const raw=sourceText.replace(/from '(\.{1,2}\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,pathToFileURL(join(sourceRoot,'development/map-versioning/rebuild/existing-reblock-impact.mjs')).href).href));
 return import('data:text/javascript;base64,'+Buffer.from(raw).toString('base64'));
}
const geo=l=>({id:l.id,plotId:l.plotId,source:l.source,name:l.name,spec:l.spec,point:l.point,threshold:l.threshold,rect:l.rect,parcel:l.parcel,approach:l.approach,sidewalk:l.sidewalk,corner:l.corner,facing:l.facing,parking:l.bays.map((r,i)=>({id:bayId(l.id,i+1),rect:r}))});
export async function restoreOriginalCityHosts({sourceRoot,parentRoot,supplementRoot,blockersBytes,impactSourceText,annexInputs}={}){
 check(national&&metre===24,'national source frame required');
 for(const [p,h] of Object.entries(sourceNativePins))check(sha(readFileSync(join(sourceRoot,p)))===h,'native source differs '+p);
 const parent=readArtifact(parentRoot,pin),manifestBytes=readFileSync(join(parentRoot,'manifest.json')),m=parent.manifest,inv=readExact(readFileSync(join(supplementRoot,'draft-inventory.json')),sourcePins.inventory,'prior supplemental inventory'),blockers=readExact(blockersBytes,sourcePins.blockers,'original city-host blockers'),annex=annexCoverage(annexInputs),impact=await impactModule(sourceRoot,impactSourceText);
 check(same(inv.parentPin,pin)&&inv.rows.length===296&&inv.counts.totalInstitutions===613&&inv.counts.changedDistricts===293&&exactManifest(inv)&&inv.signedMap===false,'prior unsigned inventory differs');
 check(blockers.sourceInventory===sourcePins.inventory&&blockers.digest==='0d4a0d16096caa1d67f5930e3dd0ac6a01daf86337b44b9c574f9dff482f44cd'&&blockers.rows.length===13&&blockers.rows.reduce((n,x)=>n+x.gates.length,0)===16&&exactManifest(blockers)&&blockers.signedMap===false,'original thirteen station blockers differ');
 const targets=Object.groupBy(blockers.rows,r=>r.district),out=[],candidateRows=[],removed=new Set();
 for(const [id,rows] of Object.entries(targets)){
  const ref=m.districts.find(x=>x.id===id),iv=inv.rows.find(x=>x.district===id),originalBytes=readFileSync(join(parentRoot,'districts',id+'.json')),old=readExact(originalBytes,ref.digest,'original signed district'),priorBytes=readFileSync(join(supplementRoot,'changed-districts',id+'.json')),prior=readExact(priorBytes,iv.unsignedCandidateDigest,'exact prior candidate'),rawReview=readExact(readFileSync(join(supplementRoot,'new-reviews',id+'.json')),iv.reviewDigest,'exact prior source impact'),before=rawReview.review;
  check(ref.digest===iv.originalDigest&&before.previousDigest===ref.digest&&before.candidateDigest===iv.unsignedCandidateDigest&&same(before.parentPin,pin)&&before.sourceOnly&&before.mayActivate===false&&before.authorizesWrite===false,'prior owner impact differs');
  check(same({...old,specs:null,legacy:null,places:null},{...prior,specs:null,legacy:null,places:null})&&old.specs.every((x,i)=>same(x,prior.specs[i]))&&old.legacy.length===prior.legacy.length&&old.places.length===prior.places.length,'prior original route/design scope differs');
  const oldV=openDistrict(old),priorV=openDistrict(prior),next=structuredClone(prior),changed=new Map(before.changed.map(x=>[blockKey(x.placeId,x.blockIndex),x])),undone=new Set(),restored=[];
  check(changed.size===before.changed.length,'duplicate prior physical change');
  for(const [pi,op] of old.places.entries()){
   const pp=prior.places[pi],np=next.places[pi];check(op.id===pp.id&&op.highWater===pp.highWater&&same({...op,blocks:null},{...pp,blocks:null}),'prior settlement ledger differs');
   const blockRows=rows.filter(t=>t.hostBlock.key.startsWith(op.id+':')),restoredBlocks=[];let cursor=0;
   for(const [i,orig] of op.blocks.entries()){
    const k=blockKey(op.id,i),plan=changed.get(k),count=plan?.afterBlockDigests?.length??1,parts=pp.blocks.slice(cursor,cursor+count);check(parts.length===count&&[1,2].includes(count),'prior split part count differs');cursor+=count;
    const target=blockRows.find(x=>x.hostBlock.key===key(op,orig));
    if(!target){restoredBlocks.push(...parts);continue;}
    check(plan&&same(orig.slice(0,5),target.hostBlock.originalBlock)&&same(parts.map(p=>p.slice(0,5)),target.hostBlock.parts)&&count===target.hostBlock.split&&!undone.has(k),'wrong exact original host allocation');
    const oldB=readBlock(old,op,orig),priorParts=parts.map(p=>readBlock(prior,pp,p)),oldHost=oldB.lots.find(x=>x.id===target.host),oldLotIDs=oldB.lots.map(l=>l.id),priorLots=priorParts.flatMap(p=>p.lots),priorHost=priorLots.find(x=>x.id===target.host);
    check(oldHost&&priorHost&&same(oldLotIDs,priorLots.map(l=>l.id))&&same(oldB.lots.map(l=>l.plotId),priorLots.map(l=>l.plotId))&&same(target.oldHostPoint,oldHost.point)&&same(target.newHostPoint,priorHost.point),'prior original host identity differs');
    check(plan.beforeBlockDigest===impact.measuredExistingBlockDigest(old,op,orig)&&same(plan.afterBlockDigests,parts.map(p=>impact.measuredExistingBlockDigest(prior,pp,p)))&&same(plan.originalSerial,[oldB.first,oldB.end])&&same(plan.newSerialRanges,priorParts.map(p=>[p.first,p.end])),'prior exact native source owner proof differs');
    const changedSpecs=oldB.lots.filter((l,j)=>!same(l.spec,priorLots[j].spec)).map(l=>l.id);
    check(same(changedSpecs,[target.host]),'restoring block would cancel unrelated institution expansion');
    for(const c of [...orig[5],...orig[6]])if(c<0){const idx=-c-1;check(old.legacy[idx][0]===prior.legacy[idx][0]&&same(old.legacy[idx].slice(2),prior.legacy[idx].slice(2)),'old legacy identity differs');next.legacy[idx]=structuredClone(old.legacy[idx]);}
    restoredBlocks.push(structuredClone(orig));undone.add(k);removed.add(target.host);
    const a=annex.get(target.station);check(a&&a.district===id&&a.hostId===target.host&&a.blockKey===target.hostBlock.key,'annex separate original owner differs');
    restored.push({target,placeId:op.id,blockIndex:i,oldBlock:orig,previousCandidateParts:parts,originalLotIDs:oldLotIDs,originalSerialRange:[oldB.first,oldB.end],oldHostGeo:geo(oldHost),previousHostSpec:priorHost.spec,oldMeasuredBlockSHA:plan.beforeBlockDigest,removedExpansionRefs:changedSpecs,annexPlanning:a});
   }
   check(cursor===pp.blocks.length,'unbound prior source candidate blocks');np.blocks=restoredBlocks;
  }
  check(undone.size===rows.length&&restored.length===rows.length,'missing original thirteen host block');
  const remainingPlans=before.changed.filter(x=>!undone.has(blockKey(x.placeId,x.blockIndex))).map(({placeId,blockIndex,beforeBlockDigest,afterBlockDigests})=>({placeId,blockIndex,beforeBlockDigest,afterBlockDigests}));
  const bytes=encode(next),nextV=openDistrict(next),currentProof=impact.reviewExistingAllocationSplitDistrict({expectedParentPin:pin,parentManifestBytes:manifestBytes,previousBytes:originalBytes,candidateBytes:bytes,plans:remainingPlans});
  check(currentProof.changed.length===before.changed.length-rows.length&&same(currentProof.changed.map(x=>({placeId:x.placeId,blockIndex:x.blockIndex,beforeBlockDigest:x.beforeBlockDigest,afterBlockDigests:x.afterBlockDigests})),remainingPlans),'unrelated existing candidate geometry changed');
  check(same({...prior,specs:null,legacy:null,places:null},{...next,specs:null,legacy:null,places:null})&&same(prior.specs,next.specs),'unrelated top-level route or design table changed');
  const gateProof=[];
  for(const r of restored){
   const t=r.target,op=old.places.find(p=>p.id===r.placeId),np=next.places.find(p=>p.id===r.placeId),oldBlock=readBlock(old,op,r.oldBlock),actual=np.blocks.find(b=>key(np,b)===t.hostBlock.key),newBlock=actual&&readBlock(next,np,actual);
   check(actual&&same(actual,r.oldBlock)&&same(oldBlock,newBlock)&&impact.measuredExistingBlockDigest(next,np,actual)===r.oldMeasuredBlockSHA&&same(geo(nextV.locate(t.host)),r.oldHostGeo),'restored exact original block/host/spec/parcel/parking differs');
   const st=old.metro.city.stations.find(x=>x.id===t.station),currentSt=next.metro.city.stations.find(x=>x.id===t.station);
   check(st?.plotId===t.host&&same(st,currentSt)&&same(oldV.locate(t.home).point,nextV.locate(t.home).point),'original station or home point changed');
   const gates=t.gates.map(g=>{const l=old.metro.lines.find(x=>x.id===g.line),nl=next.metro.lines.find(x=>x.id===g.line),og=l.stations.find(x=>x.id===g.gate),priorGate=cityEntrance(priorV,g.line,g.gate),oldGate=cityEntrance(oldV,g.line,g.gate),newGate=cityEntrance(nextV,g.line,g.gate);
    const priorPlatform=cityPlatform(priorV.locate(t.host),l.axis,l.offset,l.depthM)?.platform,restoredPlatform=cityPlatform(nextV.locate(t.host),l.axis,l.offset,l.depthM)?.platform;
    check(g.oldValid===true&&g.newValid===false&&oldGate&&!priorGate&&newGate&&same(oldGate,newGate)&&same(l,nl)&&same(og.platform,g.oldPlatform)&&same(priorPlatform,g.newPlatform)&&same(restoredPlatform,g.oldPlatform),'restored original city gate/platform proof differs');
    return {line:g.line,gate:g.gate,originalSignedGateSHA:hash(og),originalLineSHA:hash(l),oldPoint:og.point,oldPlatform:og.platform,invalidPriorPlatform:priorPlatform,restoredPlatform,actualSourceOriginalGateValid:true,actualPriorCandidateGateValid:false,actualRestoredCandidateGateValid:true};
   });
   const ground=streetGround(nextV),home=nextV.locate(t.home),host=nextV.locate(t.host),out=ground.walk(home.point,host.point,{limit:6000}),back=ground.walk(host.point,home.point,{limit:6000});
   const verifiedPath=r=>r&&same(r.points[0],home.point)&&same(r.points.at(-1),host.point)&&r.points.every((p,j)=>!j?ground.clear(p):ground.clear(r.points[j-1],p));
   const verifiedBack=r=>r&&same(r.points[0],host.point)&&same(r.points.at(-1),home.point)&&r.points.every((p,j)=>!j?ground.clear(p):ground.clear(r.points[j-1],p));
   const budget=Math.min(...gates.map(g=>{const line=next.metro.lines.find(l=>l.id===g.line),gate=line.stations.find(s=>s.id===g.gate);const dist=arr=>arr?.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-arr[i][0],p[1]-arr[i][1])/metre,0)??0;return 800-gate.depthM-Math.max(dist(gate.access),dist(gate.returnAccess));}));
   gateProof.push({station:t.station,host:t.host,home:t.home,blockKey:t.hostBlock.key,oldHostPoint:r.oldHostGeo.point,originalParkingCount:r.oldHostGeo.parking.length,oldBlockSHA:r.oldMeasuredBlockSHA,originalLotIDs:r.originalLotIDs,originalSerialRange:r.originalSerialRange,oldBlock:r.oldBlock,previousCandidateParts:r.previousCandidateParts,oldHostGeo:r.oldHostGeo,removedExpansionRefs:r.removedExpansionRefs,gates,annexPlanning:r.annexPlanning,homeSourcePath:{forwardM:out?.distanceM??null,returnM:back?.distanceM??null,budgetM:budget,staticExistingRouteValid:!!(verifiedPath(out)&&verifiedBack(back)&&out.distanceM<=budget&&back.distanceM<=budget),actualTransitJourney:null},...safe});
  }
  const packed=gzipSync(bytes,{level:9});candidateRows.push({district:id,originalDigest:ref.digest,priorCandidateDigest:iv.unsignedCandidateDigest,candidateDigest:sha(bytes),candidateBytes:bytes.length,gzipSHA256:sha(packed),gzipBytes:packed.length,priorReviewDigest:iv.reviewDigest,newReviewDigest:hash(currentProof),restoredHostCount:rows.length,restoredGateCount:gateProof.reduce((n,x)=>n+x.gates.length,0),retainedOtherPlans:remainingPlans.length,removedPriorBlocks:restored.reduce((n,x)=>n+x.previousCandidateParts.length,0)});
  out.push({district:id,bytes,packed,proof:currentProof,gateProof});
 }
 check(out.length===7&&removed.size===13&&out.flatMap(x=>x.gateProof).reduce((n,x)=>n+x.gates.length,0)===16,'wrong exact restored original host scope');
 const reindexed=inv.rows.map(r=>{const c=candidateRows.find(x=>x.district===r.district);return c?{...r,priorSourceCandidateDigest:r.unsignedCandidateDigest,priorSourceReviewDigest:r.reviewDigest,unsignedCandidateDigest:c.candidateDigest,reviewDigest:c.newReviewDigest,source:'exact original city-host restoration; no route rewrite'}:r;});
 check(reindexed.length===296&&reindexed.filter((r,i)=>!same(r,inv.rows[i])).length===7,'other national candidate rows changed');
 const inventory={kind:'unsigned-city-host-restoration-overlay-v1',parentPin:pin,priorInventorySHA:sourcePins.inventory,priorCounts:inv.counts,counts:{districts:296,affectedDistricts:7,unchangedPriorRows:289,restoredOriginalHosts:13,restoredOriginalGates:16,priorExpansionReferencesRemoved:13,remainingPriorInstitutionExpansionReferences:600,annexGeometryEnvelopesOnly:19,annexNewReservationEnvelopesOnly:18},rows:reindexed,restored:candidateRows,...safe};
 return {inventory,districts:out,proof:{scope:'exact-original-city-host-restoration-source-v1',parentPin:pin,sourcePins,sourceNativePins,counts:inventory.counts,rows:candidateRows,gates:out.flatMap(x=>x.gateProof),actualFullNationalRouteProof:false,actualFormalMap:null,...safe}};
}
