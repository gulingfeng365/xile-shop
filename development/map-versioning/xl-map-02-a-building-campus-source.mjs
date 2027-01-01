// Nationwide bounded reader for already-produced original D campus artifacts.
// One verified source district and one public-building bundle at a time.
// No D geometry generation, E capacity calculation, formal write or owner
// authorizations inferred from candidate values.
import {createHash} from 'node:crypto';
import {adaptDOriginalCampusPublicArea,adaptDOriginalCampusNotApplicable} from './xl-map-02-a-building-area-owner.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fail=m=>{throw Error(m)};
const owner='D';
export function createOriginalCampusAreaArchiveSource({manifest,ownerCommit,lowManifest,stackedManifest,expectedLowDigest,expectedStackedDigest,
 readDistrictText,readCampusCandidateDistrict,validateFloorGeometry,readRegistry,authorizeSource,verifyManifestPins,maxCombinedDistrictBytes=2*1024*1024}={}){
 if(!manifest||manifest.shards?.length!==296||!/^([a-f0-9]{40})$/.test(ownerCommit)||!sha(expectedLowDigest)||!sha(expectedStackedDigest)||
   [readDistrictText,readCampusCandidateDistrict,validateFloorGeometry,readRegistry,authorizeSource,verifyManifestPins].some(f=>typeof f!=='function')||
   !Number.isSafeInteger(maxCombinedDistrictBytes)||maxCombinedDistrictBytes<1||maxCombinedDistrictBytes>16*1024*1024)fail('Explicit original D campus archive access required');
 const districtIds=new Set(manifest.shards.map(s=>s.districtId));
 function check(m,expected,stacked){
   const {digest,...body}=m??{};
   if(digest!==expected||hash(body)!==digest||m.scope!=='campus-candidate-national-index-v1'||m.revision!==manifest.sourceRevision||m.boundaryManifestDigest!==manifest.manifestDigest||
      m.formalWriteAuthorized!==false||m.actualAvailableLand!==null||m.actualCapacity!==null||!Array.isArray(m.districts)||m.districts.length!==296||
      new Set(m.districts.map(d=>d.districtId)).size!==296||
      m.districts.some(d=>!districtIds.has(d.districtId)||!sha(d.digest)||!Number.isSafeInteger(d.candidateCount)||d.candidateCount<0||d.actualAvailableLand!==null||d.actualCapacity!==null||
       stacked&&(!Number.isSafeInteger(d.stackedNotApplicableCount)||d.stackedNotApplicableCount<0))||
      stacked&&(m.lowRiseManifestDigest!==expectedLowDigest||m.mutuallyExclusiveWithLowRise!==true))fail('Exact original D campus archive manifest mismatch');
   return new Map(m.districts.map(d=>[d.districtId,d]));
 }
 const lowRefs=check(lowManifest,expectedLowDigest,false),stackRefs=check(stackedManifest,expectedStackedDigest,true);
 const pins={ownerCommit,sourceRevision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,lowManifestDigest:expectedLowDigest,stackedManifestDigest:expectedStackedDigest};
 if(verifyManifestPins({...pins})!==true)fail('Original D campus archive owner evidence unavailable');
 function idx(m,stacked){
   const body={owner,ownerCommit,sourceRevision:manifest.sourceRevision,archiveDigest:m.digest,scope:'national-district-candidate-archive',
     artifactKind:stacked?'stacked-campus-reference':'low-rise-campus-reference',
     districts:m.districts.map(d=>({districtId:d.districtId,ownerDistrictDigest:d.digest,archiveReferenceCount:d.candidateCount,...(stacked?{notApplicableReferenceCount:d.stackedNotApplicableCount}:{})}))};
   return {...body,indexDigest:hash(body)};
 }
 const indexes=[idx(lowManifest,false),idx(stackedManifest,true)];
 let activeDistrict=null,activeBundle=null,districtLoading=null,districtLoads=0,archiveReads=0,archiveReadBytes=0,bundleBuilds=0,floorReads=0,indexReads=0,peakCombinedDistrictBytes=0;
 async function permission(q,action){if(await authorizeSource({action,version:q.version,pin:q.pin,districtId:q.districtId??null,buildingId:q.buildingId??null,floorId:q.floorId??null})!==true)fail('Original D campus source permission denied')}
 async function currentRegistry(q){
   if(!q.pin||q.pin.world!==manifest.world||q.pin.revision!==manifest.sourceRevision||q.pin.manifestDigest!==manifest.manifestDigest||!sha(q.pin.registryDigest))fail('Exact current/historical source pin required');
   const r=await readRegistry(q);if(!r||!same(r.pin(),q.pin))fail('Stale D campus original public source registry');return r;
 }
 async function district(q){
   if(!districtIds.has(q.districtId))fail('Unknown original D campus district');
   for(;;){
     if(activeDistrict?.districtId===q.districtId)return activeDistrict;
     if(districtLoading){await districtLoading;continue}
     const pending=loadDistrict(q);districtLoading=pending;
     try{return await pending}finally{if(districtLoading===pending)districtLoading=null}
   }
 }
 async function loadDistrict(q){
   const d=q.districtId,a=lowRefs.get(d),b=stackRefs.get(d);
   // Drop previous district owner archive/bundle before opening another.
   activeDistrict=null;activeBundle=null;
   const read=async(variant,m,ref)=>{
     const text=await readDistrictText({variant,districtId:d,expectedManifestDigest:m.digest,expectedDistrictDigest:ref.digest});
     if(typeof text!=='string'||Buffer.byteLength(text)>maxCombinedDistrictBytes)fail('Original D campus district archive outside byte budget');
     archiveReads++;archiveReadBytes+=Buffer.byteLength(text);
     const result=readCampusCandidateDistrict({manifest:m,expectedManifestDigest:m.digest,districtId:d,json:text});
     if(!result||result.digest!==ref.digest)fail('Original D campus district archive integrity mismatch');
     return {result,bytes:Buffer.byteLength(text)};
   };
   const low=await read('low',lowManifest,a),stacked=await read('stacked',stackedManifest,b),combined=low.bytes+stacked.bytes;
   if(combined>maxCombinedDistrictBytes)fail('Combined original D campus district archive outside byte budget');
   peakCombinedDistrictBytes=Math.max(peakCombinedDistrictBytes,combined);
   const lm=new Map(low.result.candidates.map(c=>[c.sourceBuildingId,c])),sm=new Map(stacked.result.candidates.map(c=>[c.sourceBuildingId,c])),nm=new Map((stacked.result.notApplicable??[]).map(r=>[r.sourceBuildingId,r]));
   if(lm.size!==a.candidateCount||lm.size!==low.result.candidates.length||sm.size!==b.candidateCount||sm.size!==stacked.result.candidates.length||
      nm.size!==b.stackedNotApplicableCount||nm.size!==(stacked.result.notApplicable??[]).length||
      [...sm.keys(),...nm.keys()].some(id=>!lm.has(id))||[...nm.keys()].some(id=>sm.has(id))||
      [...lm.keys()].some(id=>!sm.has(id)&&!nm.has(id)))fail('Original D campus alternative source inventory not reconciled');
   districtLoads++;
   const loaded={districtId:d,low:lm,stacked:sm,notApplicable:nm,lowDigest:low.result.digest,stackedDigest:stacked.result.digest,combinedBytes:combined};
   activeDistrict=loaded;return loaded;
 }
 async function bundles(q){
   const reg=await currentRegistry(q),d=await district(q),candidate=d.low.get(q.buildingId);
   if(!candidate)return [];
   const building=reg.readObject({...q.pin,kind:'building',id:q.buildingId,expectedRecordDigest:q.sourceRecordDigest});
   const entrance=reg.readObject({...q.pin,kind:'public-entrance',id:q.buildingId,expectedRecordDigest:q.sourceEntranceRecordDigest});
   if(!building||!entrance||!building.districtIds.includes(q.districtId)||!entrance.districtIds.includes(q.districtId))fail('Original D campus public identity missing or changed');
   const key=hash({pin:q.pin,districtId:q.districtId,buildingId:q.buildingId,sourceRecordDigest:building.recordDigest,sourceEntranceRecordDigest:entrance.recordDigest});
   if(activeBundle?.key===key)return activeBundle.value;
   const makePin=(stacked,digest)=>({ownerCommit,sourceRevision:manifest.sourceRevision,archiveDigest:stacked?stackedManifest.digest:lowManifest.digest,
     ownerDistrictDigest:stacked?d.stackedDigest:d.lowDigest,ownerBuildingDigest:digest,scope:'national-district-candidate-archive'});
   function adapt(c,stacked){
     const sourcePin=makePin(stacked,c.digest),sourceIds=c.buildings.map(b=>b.candidateBuildingId),floors=c.buildings.map(b=>b.levelPlans.map(f=>f.candidateFloorId));
     return adaptDOriginalCampusPublicArea({candidate:c,sourcePin,manifestDigest:manifest.manifestDigest,building,entrance,validateFloorGeometry,
       lowRiseArchiveDigest:stacked?lowManifest.digest:null,verifyOwnerCampus:(x,p,link)=>x===c&&same(p,sourcePin)&&link.lowRiseArchiveDigest===(stacked?lowManifest.digest:null),
       // Completeness only within this actual D candidate archive variant:
       // exact district owner reader validated every supplied floor; explicit
       // conservation and known candidate building/floor inventory, not actual buildings.
       verifyOwnerReferenceCoverage:q=>q.candidate===c&&same(q.sourcePin,sourcePin)&&same(q.buildingIds,sourceIds)&&same(q.floorIds,floors)&&c.conservation?.allOriginalCandidateFunctionalRoomsMappedOnce===true&&
         c.conservation?.buildingGrossAreaReconciles===true&&c.conservation?.localGroundAreaReconciles===true});
   }
   const base=adapt(candidate,false),other=d.stacked.get(q.buildingId);let next;
   if(other)next=adapt(other,true);
   else{
     const record=d.notApplicable.get(q.buildingId);if(!record)fail('Original D stacked applicability unknown');
     const sourcePin=makePin(true,hash(record));
     next=adaptDOriginalCampusNotApplicable({record,sourcePin,originalLowCandidate:candidate,lowRiseArchiveDigest:lowManifest.digest,manifestDigest:manifest.manifestDigest,building,entrance,
       verifyOwnerNotApplicable:(r,p,link)=>r===record&&same(p,sourcePin)&&link.lowRiseArchiveDigest===lowManifest.digest&&link.lowRiseCandidateDigest===candidate.digest,
       verifyOwnerLowCandidate:(c,a)=>c===candidate&&a===lowManifest.digest});
   }
   const value=[base,next];bundleBuilds++;if(activeDistrict===d)activeBundle={key,value};
   return value;
 }
 return Object.freeze({
   async readOwnerIndex(q){await permission(q,'index');await currentRegistry(q);indexReads++;return structuredClone(indexes)},
   async verifyOwnerIndex(r,q){await permission(q,'index-verify');await currentRegistry(q);return indexes.some(x=>same(x,r))},
   async readDistrictSourceIds(q){await permission(q,'district-source-ids');await currentRegistry(q);const d=await district(q);return [...d.low.keys()].sort()},
   async readOwnerBuilding(q){await permission(q,'building');const a=await bundles(q);return a.map(b=>structuredClone(b.summary))},
   async verifyOwnerBuilding(r,q){await permission(q,'building-verify');return (await bundles(q)).some(b=>same(b.summary,r))},
   async readOwnerFloor(q){await permission(q,'floor');floorReads++;const b=(await bundles(q)).find(x=>same(x.summary.sourcePin,q.sourcePin));return b?.readFloor(q)??null},
   async verifyOwnerFloor(r,q){await permission(q,'floor-verify');const b=(await bundles(q)).find(x=>same(x.summary.sourcePin,q.sourcePin));return !!b&&same(b.readFloor(q),r)},
   stats:()=>({districtLoads,archiveReads,archiveReadBytes,peakCombinedDistrictBytes,bundleBuilds,floorReads,indexReads,cachedDistrictCount:activeDistrict?1:0,cachedSourceBundlesCount:activeBundle?1:0,maxCombinedDistrictBytes})
 });
}
