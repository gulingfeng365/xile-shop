// Exact old/new source replay using an in-memory artifact file adapter.
// No local game, filesystem writes, signature or real map construction.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {rejectLegacyRiverReachManifest,rejectLegacyRiverReachDistrict,legacyUnsupportedRiverFields} from '../../../river-reach-format-guard.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),encode=x=>Buffer.from(JSON.stringify(x)+'\n'),ref=b=>({digest:sha(b),bytes:b.length});
const strip=s=>s.replace(/^import .*;\s*$/gm,'').replace(/^export\s+/gm,'');
function fileAdapter(){
 const files=new Map(),reads=[],writes=[];
 return {files,reads,writes,api:{
  mkdirSync(){},
  readFileSync(path){reads.push(path);assert(files.has(path),'unexpected fixture read: '+path);return files.get(path)},
  writeFileSync(path,value,options){assert.equal(options.flag,'wx');assert(!files.has(path));files.set(path,value);writes.push(path)},
  renameSync(a,b){assert(files.has(a)&&!files.has(b));files.set(b,files.get(a));files.delete(a);writes.push(b)}
 }};
}
function api(text,fs,contract,active){
 const env={createHash,Buffer,...fs.api,resolve,join,...contract,...(active?{rejectLegacyRiverReachManifest,rejectLegacyRiverReachDistrict}:{})};
 return new Function(...Object.keys(env),strip(text)+'\nreturn {seal,readArtifact,districtPath,sumDistricts,railSurvey,hash,encode,sha}')(...Object.values(env));
}
function originalContract(source){
 return new Function('metre','pixelsPerKm',strip(source)+'\nreturn {mapFormat,requirePin,requireId,expectRevision}')(24,24000);
}
function putArtifact(fs,root,manifest,pin,districtId,districtBytes){
 fs.files.set(join(root,'manifest.json'),manifest);fs.files.set(join(root,'pin.json'),encode(pin));
 if(districtBytes)fs.files.set(join(root,'districts',districtId+'.json'),districtBytes);
}
function rehashManifest(m){const {revision:old,...body}=m;const revision='xl-map-02-'+sha(encode(body)).slice(0,24),manifest={...body,revision},b=encode(manifest);return {manifest,b,pin:{...manifest.format,revision,manifestDigest:sha(b)}}}
const denied=f=>assert.throws(f,/legacy river reach metadata requires compatible signed water reader|legacy map seal\/read cannot admit new river reach format|legacy map district cannot admit new river reach format/);
export function reviewLegacyGuard({oldSource,newSource,contractSource,manifestBytes,districtBytes}){
 const contract=originalContract(contractSource),m=JSON.parse(manifestBytes),raw=JSON.parse(districtBytes),district=raw.district;
 const pin={...m.format,revision:m.revision,manifestDigest:sha(manifestBytes)};
 assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');assert.equal(sha(districtBytes),'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7');
 assert.equal(m.districts.length,296);assert.equal(raw.footways.bridges.length,16);
 const oldFS=fileAdapter(),newFS=fileAdapter(),oldRoot='mem/old',newRoot='mem/new';
 putArtifact(oldFS,oldRoot,manifestBytes,pin,district,districtBytes);putArtifact(newFS,newRoot,manifestBytes,pin,district,districtBytes);
 const old=api(oldSource,oldFS,contract,false),next=api(newSource,newFS,contract,true);
 const oldArtifact=old.readArtifact(oldRoot,pin),newArtifact=next.readArtifact(newRoot,pin);
 assert.deepEqual(oldArtifact.pin,newArtifact.pin);assert.deepEqual(oldArtifact.manifest,newArtifact.manifest);assert.equal(oldFS.reads.length,2);assert.equal(newFS.reads.length,2);
 assert.deepEqual(oldArtifact.district(district),raw);assert.deepEqual(newArtifact.district(district),raw);
 assert.deepEqual(oldFS.reads.map(x=>x.slice(oldRoot.length)),newFS.reads.map(x=>x.slice(newRoot.length)));assert.equal(oldFS.writes.length,0);assert.equal(newFS.writes.length,0);
 // The actual railSurvey helper accepts either stationReview or
 // amendment.railSurvey. A legitimate unmodified original survey in the
 // second recognized container must remain readable by both versions.
 const nested=structuredClone(m),originalReview=nested.stationReview;delete nested.stationReview;nested.amendment={railSurvey:originalReview};
 const nestedValid=rehashManifest(nested),N0=fileAdapter(),N1=fileAdapter();
 putArtifact(N0,'mem/nested-old',nestedValid.b,nestedValid.pin,district,districtBytes);putArtifact(N1,'mem/nested-new',nestedValid.b,nestedValid.pin,district,districtBytes);
 assert.deepEqual(api(oldSource,N0,contract,false).readArtifact('mem/nested-old',nestedValid.pin).manifest,api(newSource,N1,contract,true).readArtifact('mem/nested-new',nestedValid.pin).manifest);
 assert.equal(N0.writes.length,0);assert.equal(N1.writes.length,0);
 // Actual original manifests/district bytes remain exact and lazy read
 // order is unchanged. The separate seal fixture exercises both writers
 // without accessing or reconstructing the other 295 real district raws.
 const {revision,summary,status,format,...body}=structuredClone(m),directory=encode([]);
 const fixtureDistricts=new Map(),fixtureRows=body.districts.map(row=>{
  const b=row.id===district?districtBytes:encode({format:m.format,district:row.id,city:row.city,state:row.state,specs:[{widthM:20}],footways:{roads:[],bridges:[]}});
  fixtureDistricts.set(row.id,b);return {...row,...ref(b)};
 });
 const fixtureBody={...body,districts:fixtureRows,directory:ref(directory)};
 function fixture(source,active,root,body,substitute=null){
  const fs=fileAdapter();for(const [id,b]of fixtureDistricts)fs.files.set(join(root,'districts',id+'.json'),substitute?.id===id?substitute.bytes:b);fs.files.set(join(root,'directory.json'),directory);
  return {fs,artifact:api(source,fs,contract,active),root,body};
 }
 const A=fixture(oldSource,false,'mem/seal-old',fixtureBody),B=fixture(newSource,true,'mem/seal-new',fixtureBody);
 const a=A.artifact.seal(A.root,A.body),b=B.artifact.seal(B.root,B.body);
 assert.deepEqual(a.pin,b.pin);assert.deepEqual(a.manifest,b.manifest);
 for(const name of ['manifest.json','pin.json'])assert.equal(A.fs.files.get(join(A.root,name)).toString(),B.fs.files.get(join(B.root,name)).toString());
 const round=B.artifact.readArtifact(B.root,b.pin);assert.deepEqual(round.pin,b.pin);assert.deepEqual(round.district(district),raw);assert.deepEqual(round.directory(),[]);
 const spare=fixtureRows.find(r=>r.id!==district);assert.equal(round.district(spare.id).specs[0].widthM,20);
 assert.equal(A.fs.writes.length,B.fs.writes.length);
 const negatives=[],rehashCases=[];
 function rejectedManifest(label,mutate){
  const forged=structuredClone(m);mutate(forged);const x=rehashManifest(forged),F=fileAdapter(),G=fileAdapter();
  putArtifact(F,'mem/forge-old',x.b,x.pin,district,districtBytes);putArtifact(G,'mem/forge-new',x.b,x.pin,district,districtBytes);
  assert.equal(api(oldSource,F,contract,false).readArtifact('mem/forge-old',x.pin).pin.manifestDigest,x.pin.manifestDigest);
  denied(()=>api(newSource,G,contract,true).readArtifact('mem/forge-new',x.pin));
  assert.equal(G.writes.length,0);negatives.push(label);rehashCases.push(label);
 }
 for(const k of legacyUnsupportedRiverFields){denied(()=>rejectLegacyRiverReachManifest({[k]:null}));negatives.push('direct manifest:'+k)}
 rejectedManifest('rehash manifest-waterGeometry',x=>x.waterGeometry={status:'review-only'});
 rejectedManifest('rehash district-row-waterGeometry',x=>x.districts.find(r=>r.id===district).waterGeometry={status:'review-only'});
 denied(()=>rejectLegacyRiverReachManifest({stationReview:{waterProfiles:[]}}));negatives.push('direct stationReview-waterProfiles');
 denied(()=>rejectLegacyRiverReachManifest({amendment:{railSurvey:{waterProfiles:[]}}}));negatives.push('direct amendment.railSurvey-waterProfiles');
 rejectedManifest('rehash amendment.railSurvey-waterProfiles',x=>{const review=x.stationReview;delete x.stationReview;x.amendment={railSurvey:{...review,waterProfiles:[]}}});
 rejectedManifest('rehash district-row-summary-housing-waterProfiles-null',x=>x.districts.find(r=>r.id===district).summary.housing.waterProfiles=null);
 for(const where of ['manifest','district'])for(const owner of [null,'housing','services','streets']){
  const summary=owner?{[owner]:{riverReachIndex:null}}:{riverReachIndex:null};
  const wrapper=where==='manifest'?{summary}:{districts:[{summary}]};
  denied(()=>rejectLegacyRiverReachManifest(wrapper));negatives.push('direct '+where+'.summary'+(owner?'.'+owner:'')+'-riverReachIndex');
 }
 rejectLegacyRiverReachManifest({summary:{housing:{widthM:20}},districts:[{summary:{services:{widthM:20}}}]});
 function rejectedDistrict(label,mutate){
  const bad=structuredClone(raw);mutate(bad);const badBytes=encode(bad),forged=structuredClone(m),row=forged.districts.find(r=>r.id===district);Object.assign(row,ref(badBytes));const x=rehashManifest(forged),F=fileAdapter(),G=fileAdapter();
  putArtifact(F,'mem/forge-old',x.b,x.pin,district,badBytes);putArtifact(G,'mem/forge-new',x.b,x.pin,district,badBytes);
  const oldCandidate=api(oldSource,F,contract,false).readArtifact('mem/forge-old',x.pin);
  assert.deepEqual(oldCandidate.district(district),bad);
  const newCandidate=api(newSource,G,contract,true).readArtifact('mem/forge-new',x.pin);
  // Manifest and district digest are internally consistent; denial occurs
  // at original lazy district validation before returning the shard.
  denied(()=>newCandidate.district(district));
  assert.equal(G.writes.length,0);negatives.push(label);rehashCases.push(label);
 }
 rejectedDistrict('rehash district-riverReaches',x=>x.riverReaches=[]);
 rejectedDistrict('rehash bridge-widthM',x=>x.footways.bridges[0].widthM=30);
 for(const [label,v] of [['footways-waterProfiles',{footways:{waterProfiles:[]}}],['bridge-crossSections',{footways:{bridges:[{crossSections:[]}]}}],['bridge-explicitWaterMask',{footways:{bridges:[{explicitWaterMask:{}}]}}],['metro-waterGeometry',{metro:{waterGeometry:{}}}]]){
  denied(()=>rejectLegacyRiverReachDistrict(v));negatives.push('direct '+label)
 }
 // Seal rejects before any manifest/pin output even if input refs rehash.
 const badBody={...fixtureBody,waterGeometry:{status:'review-only'}},C=fixture(newSource,true,'mem/invalid-seal',badBody);
 denied(()=>C.artifact.seal(C.root,C.body));assert.equal(C.fs.reads.length,0);assert.equal(C.fs.writes.length,0);negatives.push('seal-manifest-waterGeometry');
 const nestedBody=structuredClone(fixtureBody),nestedReview=nestedBody.stationReview;delete nestedBody.stationReview;nestedBody.amendment={railSurvey:{...nestedReview,waterProfiles:[]}};
 const CN=fixture(newSource,true,'mem/invalid-nested-seal',nestedBody);
 denied(()=>CN.artifact.seal(CN.root,CN.body));assert.equal(CN.fs.reads.length,0);assert.equal(CN.fs.writes.length,0);negatives.push('seal-amendment.railSurvey-waterProfiles');
 const changed=structuredClone(raw);changed.footways.bridges[0].widthM=30;const changedBytes=encode(changed);
 const badRows=fixtureRows.map(r=>r.id===district?{...r,...ref(changedBytes)}:r),D=fixture(newSource,true,'mem/invalid-district-seal',{...fixtureBody,districts:badRows},{id:district,bytes:changedBytes});
 denied(()=>D.artifact.seal(D.root,D.body));assert.equal(D.fs.writes.length,0);negatives.push('seal-district-bridge-widthM');
 const E=fixture(newSource,true,'mem/invalid-format-seal',{...fixtureBody,format:{...m.format,minor:1}});
 denied(()=>E.artifact.seal(E.root,E.body));assert.equal(E.fs.reads.length,0);assert.equal(E.fs.writes.length,0);negatives.push('seal-future-minor1');
 const F=fileAdapter(),futurePin={...pin,minor:1};putArtifact(F,'mem/new-minor',manifestBytes,futurePin,district,districtBytes);
 assert.throws(()=>api(newSource,F,contract,true).readArtifact('mem/new-minor',futurePin),/incompatible map revision/);assert.equal(F.reads.length,1);assert.equal(F.writes.length,0);negatives.push('read-future-minor1');
 return {original:{manifestDigest:pin.manifestDigest,districtSha:sha(districtBytes),districts:m.districts.length,originalBridgeCount:raw.footways.bridges.length,lazyReadPaths:newFS.reads.map(x=>x.slice(newRoot.length)),exactOldNewRead:true,legitimateNestedRailSurveyRead:true},inMemoryWriterFixture:{originalDistrictRawIncluded:1,syntheticMetadataOnlyDistricts:295,realMapCandidate:false,exactEqualPin:a.pin,exactManifestAndPinBytes:true,roundTrip:true,ordinaryBuildingWidthMRetained:true,writes:A.fs.writes.length},negativeTests:negatives,actualRehashedPipelineCases:rehashCases,allSourceOnly:true,formalWriteAuthorized:false,mayActivate:false};
}
