import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {createOriginalFootwayRunReviewer} from './xl-map-02-b-original-footway-run.mjs';
import {createOriginalFootwayEvidenceReader} from './xl-map-02-b-footway-evidence-reader.mjs';
import {createOriginalFootwayEvidenceHttpHandler} from './xl-map-02-b-footway-evidence-http.mjs';
const A=process.env.XL_MAP_A_DIR?pathToFileURL(process.env.XL_MAP_A_DIR+'/xl-map-02-a-manifest.mjs'):new URL('./xl-map-02-a-manifest.mjs',import.meta.url),loadA=x=>import(new URL('./'+x,A).href),directory=process.env.XL_MAP_A_NEW_ARCHIVE_DIR,archiveDigest=process.env.XL_MAP_A_NEW_ARCHIVE_DIGEST,pointDir=process.env.XL_MAP_B_FOOTWAY_POINT_EVIDENCE,contDir=process.env.XL_MAP_B_FOOTWAY_CONTINUITY_EVIDENCE,additionalDir=process.env.XL_MAP_B_ADDITIONAL_FOOTWAY_EVIDENCE;
const skip=!directory||!archiveDigest||!pointDir||!contDir||!additionalDir||!existsSync(new URL('./xl-map-02-a-registry-archive.mjs',A));
test('current all296 B38 additional real source door point/run modes, distinct no-source, old representative proof and permission/ETag query contracts',{skip},async t=>{
 const [AF,AM,AA]=await Promise.all([loadA('xl-map-02-a-object-delta-fixture.mjs'),loadA('xl-map-02-a-manifest.mjs'),loadA('xl-map-02-a-registry-archive.mjs')]),w=createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),registry=AA.openPublicRegistryArchive({directory,expectedArchiveDigest:archiveDigest,maxCachedBlobs:32,maxCachedBytes:24*1024*1024}),registryPin=registry.pin(),current={indexPin:index.pin,registryPin,shardDigests:Object.fromEntries(index.shards.map(s=>[s.districtId,s.digest]))};let now=current,tamper=false,allowed=true;
 const reviewer=createOriginalFootwayRunReviewer(w,{index,registry,registryPin,readCurrentPins:()=>now}),point=(mode,id)=>JSON.parse(readFileSync(join(pointDir,mode==='near'?'':mode+'-48',id+'.json'))),cont=(mode,id)=>JSON.parse(readFileSync(join(contDir,mode,id+'.json'))),add=id=>JSON.parse(readFileSync(join(additionalDir,id+'.json'))),params={reviewer,index,registryPin,readCurrentPins:()=>now,readPointEvidence:point,readContinuityEvidence:cont},reader=createOriginalFootwayEvidenceReader(w,{...params,readAdditionalEvidence:id=>{const r=add(id);if(tamper)r.districtReviewDigest='0'.repeat(64);return r;}}),pin=id=>({...reviewer.sourcePin,shardDigest:now.shardDigests[id]}),fixedPin=id=>({...reviewer.sourcePin,shardDigest:current.shardDigests[id]});
 const stats={districtModes:0,originalPoints:0,originalRuns:0,additionalDistinctDoorExhausted:0,additionalPointOnly:0,oldModeSummaries:0};
 const selectedReq=(q,axis)=>({districtId:q.districtId,id:q.id,axis:q.axis,side:q.side,run:q.run,mode:'additional-'+axis,expectedSourcePin:fixedPin(q.districtId)});
 let first=null,unknown=null,pointOnly=null;
 for(const shard of index.shards){const id=shard.districtId,raw=add(id);for(const axis of ['horizontal','vertical']){const mode='additional-'+axis,s=raw.results.find(a=>a.axis===axis),v=reader.districtStatus({districtId:id,mode,expectedSourcePin:fixedPin(id)});stats.districtModes++;assert.equal(v.status,s.status);assert.equal(v.reason,s.reason);assert.equal(v.additionalSourceOnly,true);
   if(!s.selected){stats.additionalDistinctDoorExhausted++;assert.equal(v.reason,'no-additional-distinct-original-A-public-door-after-other-axis');assert.equal(v.additionalOriginalDoor,null);if(!unknown)unknown={id,raw};continue;}
   const q=s.attempts.find(a=>a.query?.requestDigest===s.selected.queryDigest).query,req=selectedReq(q,axis),r=reader.query(req);assert(r.pointEvidence,r.reason);stats.originalPoints++;
   assert.equal(r.pointEvidence.proofDigest,s.selected.pointProofDigest);assert.equal(r.additionalSourceObservation.legacyRepresentativeEvidenceUnchanged,true);assert.equal(r.additionalSourceObservation.originalTileKey,s.selected.tileKey);assert.equal(r.path,null);assert.equal(r.visualReview,null);assert.equal(r.recommendationEligible,false);assert.equal(r.actualAccessPermission,null);
   if(s.selected.status==='static-original-additional-native-run-observed'){assert(r.runEvidence,r.reason);assert.equal(r.runEvidence.reviewDigest,s.selected.continuityDigest);stats.originalRuns++;first??=req;}else{assert.equal(r.runEvidence,null);stats.additionalPointOnly++;pointOnly??=req;}
  }
  for(const mode of ['near','distant','vertical']){const v=reader.districtStatus({districtId:id,mode,expectedSourcePin:fixedPin(id)});assert.equal(v.originalSourceReceiptSummaryOnly,true);assert.equal(v.additionalSourceOnly,undefined);stats.oldModeSummaries++;}
 }
 assert.deepEqual(stats,{districtModes:592,originalPoints:426,originalRuns:425,additionalDistinctDoorExhausted:166,additionalPointOnly:1,oldModeSummaries:888});
 // A previously selected old door is not a new additional door or mode.
 const legacyRow=point('near',first.districtId),legacy=legacyRow.queries.find(v=>v.result.proofDigest===legacyRow.proof.proofDigest).query,legacyReq={...selectedReq(legacy,legacy.axis),mode:'near'};assert(reader.query(legacyReq).runEvidence);assert.equal(reader.query({...legacyReq,mode:'additional-'+legacy.axis}).pointEvidence,null);
 const same=unknown.raw.results[0].attempts.find(a=>a.query?.requestDigest===unknown.raw.results[0].selected.queryDigest).query;assert.equal(reader.query({...selectedReq(same,'vertical'),mode:'additional-vertical'}).pointEvidence,null);
 const without=createOriginalFootwayEvidenceReader(w,params);assert.equal(without.query(first).reason,'additional-original-evidence-source-unavailable');
 tamper=true;assert.equal(reader.query(first).reason,'additional-original-district-evidence-pin-unverified');tamper=false;
 now={...current,shardDigests:{...current.shardDigests,[first.districtId]:'stale'}};assert.equal(reader.query(first).pointEvidence,null);now=current;
 const http=createOriginalFootwayEvidenceHttpHandler(reader,{authorize:()=>allowed,readCurrentSourcePin:pin}),url=req=>'https://isolated.invalid/shadow-footway-evidence/door?'+new URLSearchParams({districtId:req.districtId,id:req.id,axis:req.axis,side:String(req.side),runFrom:String(req.run[0]),runTo:String(req.run[1]),mode:req.mode,...req.expectedSourcePin});
 const res=await http(new Request(url(first))),body=await res.json(),tag=res.headers.get('etag');assert.equal(res.status,200);assert(body.runEvidence);assert.equal((await http(new Request(url(first),{headers:{'if-none-match':tag}}))).status,304);allowed=false;assert.equal((await http(new Request(url(first),{headers:{'if-none-match':tag}}))).status,403);allowed=true;
 const partial=await http(new Request(url(pointOnly)));assert.equal(partial.status,200);assert.equal((await partial.json()).runEvidence,null);
 const u=await http(new Request('https://isolated.invalid/shadow-footway-evidence/district?'+new URLSearchParams({districtId:unknown.id,mode:'additional-vertical',...fixedPin(unknown.id)})));assert.equal(u.status,200);assert.equal((await u.json()).reason,'no-additional-distinct-original-A-public-door-after-other-axis');
 t.diagnostic(JSON.stringify(stats));
});
