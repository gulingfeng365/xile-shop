// Materialize immutable RAW SOURCE RESOURCES for the exact 296-district
// unsigned candidate, without any game-readable pin/manifest, runtime,
// deployment, owner authorization or private data. Later signed amendment
// must explicitly integrate routes, indoor floors and rights.
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isDeepStrictEqual as same} from 'node:util';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)},raw=(b,h,m)=>{ck(sha(b)===h,'wrong exact '+m);return JSON.parse(b)},enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const inventorySHA='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',ownerSHA='820ef3faa7452d97f94be23bb119296fa78f1c27230a9aa6ebb73f18b36381e9',geometrySHA='e543a6f70a2dcef651093071344338ec68f8a907fb20c3057d051415606a195c';
const pathOf=id=>{ck(/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(id),'invalid district path');return 'raw-districts/'+id+'.json'};
export function prepareUnsignedNationalMapSourceResources({output,inventoryBytes,ownerManifestBytes,physicalGeometryBytes,signedManifestBytes,signedDirectoryBytes,readOriginal,readCandidate,readNativeReview}){
 ck(typeof output==='string'&&output&&!existsSync(resolve(output)),'source output already exists or is invalid');
 const inv=raw(inventoryBytes,inventorySHA,'unsigned source inventory'),owner=raw(ownerManifestBytes,ownerSHA,'public owner manifest'),geom=raw(physicalGeometryBytes,geometrySHA,'physical geometry'),old=raw(signedManifestBytes,inv.parentPin.manifestDigest,'original signed manifest'),directory=raw(signedDirectoryBytes,old.directory.digest,'original address directory');
 ck([inv,owner,geom].every(x=>x.sourceOnly===true&&x.mayActivate===false&&x.signedMap===false&&x.formalWriteAuthorized===false)&&owner.actualPrivateOwnerCount===null&&geom.actualPrivatePositionMigration===null&&owner.finalInventorySHA===inventorySHA&&geom.inventorySHA===inventorySHA&&geom.ownerImpactLedgerSHA===ownerSHA&&same(inv.parentPin,geom.originalMapPin)&&old.districts.length===296&&directory.length===296&&inv.rows.length===296&&geom.rows.length===296,'invalid exact candidate scope');
 ck(inv.counts.originalMunicipalWorksitesRestored===28&&inv.counts.restoredOriginalHospitalBlocks===64&&inv.counts.additionalMunicipalRingRoadsRestored===130&&inv.counts.restoredOriginalRoads===113&&geom.affectedOriginalLots===3539&&owner.counts.publicChangeRecords===23994,'wrong final source checkpoint');
 // All exact source rows validated BEFORE making any output directory.
 const rows=[],contents=[],ids=new Set();let totalBytes=0,unchanged=0;
 for(let i=0;i<296;i++){const r=old.districts[i],q=inv.rows[i],g=geom.rows[i];ck(r.id===q.district&&r.id===g.district&&!ids.has(r.id)&&r.digest===q.originalDigest&&g.originalDigest===r.digest&&g.candidateDigest===q.unsignedCandidateDigest&&g.nativeReviewDigest===q.reviewDigest&&g.originalDirectoryUnchanged===true,'district source link mismatch');ids.add(r.id);
  const b=q.originalDigest===q.unsignedCandidateDigest?readOriginal(r.id):readCandidate(r.id,q.unsignedCandidateDigest);const c=raw(b,q.unsignedCandidateDigest,'district '+r.id);ck(c.district===r.id&&c.city===r.city&&c.state===r.state&&same(c.format,old.format),'actual candidate header differs');const review=raw(readNativeReview(r.id,q.reviewDigest),q.reviewDigest,'native source review '+r.id),v=review.review??review;
  ck(v.sourceOnly===true&&v.authorizesWrite===false&&v.mayActivate===false&&same(v.parentPin,inv.parentPin)&&v.district===r.id&&v.previousDigest===r.digest&&v.candidateDigest===q.unsignedCandidateDigest&&v.counts.changedBlocks===g.changedBlocks,'native source receipt link mismatch '+r.id);
  const file=pathOf(r.id);contents.push([file,b]);rows.push({district:r.id,state:r.state,city:r.city,sourceOriginalSHA:r.digest,rawCandidateSHA:q.unsignedCandidateDigest,rawCandidateBytes:b.length,exactNativeReviewSHA:q.reviewDigest,path:file,reusesExactOriginalBytes:q.originalDigest===q.unsignedCandidateDigest});if(q.originalDigest===q.unsignedCandidateDigest)unchanged++;totalBytes+=b.length;
 }
 ck(totalBytes===90233381&&totalBytes===inv.verifiedCurrentBytes&&totalBytes===owner.actualCandidateBytes&&totalBytes===geom.actualCandidateBytes&&unchanged===3&&ids.size===296,'actual resource set sum mismatch');
 const index={kind:'unsigned-national-map-raw-source-resources-not-game-pin',sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false,authorizesWrite:false,originalSignedSourcePin:inv.parentPin,sourceInventorySHA:inventorySHA,publicOwnerImpactLedgerSHA:ownerSHA,physicalGeometryDeltaSHA:geometrySHA,originalAddressDirectorySHA:old.directory.digest,rawDistrictResourceBytes:totalBytes,rawDistrictResources:rows.length,exactOriginalBytesReused:unchanged,rawAddressDirectoryBytes:signedDirectoryBytes.length,rows,blocking:{signedStreetRetentionIntegration:null,signedIndoorProfileIntegration:null,actualOwnerRightsAndSaveMigration:null,formalMapApproval:null,officialWebsiteAcceptance:null},noGameManifestOrPinWritten:true};const indexBytes=enc(index),target=resolve(output);
 ck(!existsSync(target),'source output already exists');mkdirSync(target,{mode:0o700});mkdirSync(join(target,'raw-districts'),{mode:0o700});
 for(const [p,b]of contents)writeFileSync(join(target,p),b,{flag:'wx',mode:0o600});
 writeFileSync(join(target,'original-address-directory.raw.json'),signedDirectoryBytes,{flag:'wx',mode:0o600});writeFileSync(join(target,'unsigned-resource-inventory.json'),indexBytes,{flag:'wx',mode:0o600});
 for(const r of rows)ck(sha(readFileSync(join(target,r.path)))===r.rawCandidateSHA,'staged source readback mismatch');
 ck(sha(readFileSync(join(target,'original-address-directory.raw.json')))===index.originalAddressDirectorySHA&&!existsSync(join(target,'pin.json'))&&!existsSync(join(target,'manifest.json')),'unsafe or mutated unsigned source package');
 return {index,indexBytes,indexSHA:sha(indexBytes),sourceOnly:true,rawDistrictReadbacks:296,originalDirectoryReadback:true,noGamePinOrManifest:true};
}
