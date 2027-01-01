// Source-only full inventory composition. Retain all exact prior district
// artifacts and only re-materialize the independently reviewed 27 additions.
import {readFileSync,writeFileSync,existsSync,mkdirSync,realpathSync} from 'node:fs';
import {resolve,join,dirname,sep} from 'node:path';
import {isDeepStrictEqual as same} from 'node:util';
import {encode,sha,districtPath} from './artifact.mjs';
import {materializeInstitutionalSupplementDistrict} from './materialize-institutional-supplement.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const baseInventorySHA='f5f2c8a1e5db01661b1a7594c65fc58544123ac57373d9fe1217d5cd92f0c14c';
const supplementManifestSHA='a475fd1be411a3e2df19b3b8efeead7cafb350064e84bae479d895f908e655a8';
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function pinned(bytes,expected,label){ck(hex(expected)&&sha(bytes)===expected,label+' wrong independently pinned digest');return JSON.parse(bytes);}
export function materializeInstitutionalSupplementNational({parentRoot,baseDraftRoot,additionalManifestBytes,expectedAdditionalManifestSha,readAdditionalDistrictBytes,output}={}){
 const parent=realpathSync(parentRoot),base=realpathSync(baseDraftRoot),inv=pinned(readFileSync(join(base,'draft-inventory.json')),baseInventorySHA,'prior exact V3 inventory');
 ck(expectedAdditionalManifestSha===supplementManifestSHA,'additional source manifest identity changed');
 const pin=inv.parentPin,mb=readFileSync(join(parent,'manifest.json')),manifest=pinned(mb,pin.manifestDigest,'signed parent manifest'),a=pinned(additionalManifestBytes,supplementManifestSHA,'additional exact manifest');
 ck(inv.kind==='unsigned-institutional-working-draft-not-a-map'&&inv.mayActivate===false&&inv.authorizesWrite===false&&inv.rows.length===296&&inv.counts.selectedInstitutions===464&&inv.verifiedJointSecondaryExitCount===779,'unexpected prior draft');
 ck(manifest.districts.length===296&&same(a.parentPin,pin)&&a.scope==='unsigned-national-remaining-institution-site-reports-v2'&&a.mayActivate===false&&a.formalWriteAuthorized===false&&a.authorizesWrite!==true&&a.actualLandRights===null&&a.actualRoadAccess===null&&a.actualMigrationApproval===null&&a.actualOperatingCapacity===null&&a.fixedProof?.institution===464&&a.fixedProof?.school===1822&&a.fixedProof?.secondaryExitCount===779&&a.v4RowsEqualV3===true&&Array.isArray(a.districts)&&typeof readAdditionalDistrictBytes==='function','wrong unsigned supplement scope');
 const by=new Map(a.districts.map(d=>[d.district,d])),oldRows=new Map(inv.rows.map(d=>[d.district,d]));ck(by.size===27&&by.size===a.districts.length&&oldRows.size===296,'wrong exact district set');
 const out=join(realpathSync(dirname(resolve(output))),resolve(output).split(sep).at(-1));ck(!existsSync(out)&&![parent,base].some(p=>out===p||out.startsWith(p+sep)),'new separate output only');
 mkdirSync(out,{mode:0o700});for(const name of ['changed-districts','new-reviews'])mkdirSync(join(out,name),{mode:0o700});
 const rows=[],counts={districts:0,changedDistricts:0,additionalDistricts:0,priorInstitutions:464,additionalOriginalBlocks:0,additionalInstitutions:0,additionalSplitBlocks:0,additionalChangedPublicObjects:0,totalInstitutions:0};
 for(const d of manifest.districts){
  const baseRow=oldRows.get(d.id),was=readFileSync(districtPath(parent,d.id));ck(baseRow&&baseRow.originalDigest===d.digest&&sha(was)===d.digest&&was.length===d.bytes,'original district mismatch');counts.districts++;
  const baseBytes=baseRow.unsignedCandidateDigest===d.digest?was:readFileSync(join(base,'changed-districts',d.id+'.json'));ck(sha(baseBytes)===baseRow.unsignedCandidateDigest,'prior candidate digest differs');
  const oldReview=pinned(readFileSync(join(base,'reviews',d.id+'.json')),baseRow.reviewDigest,'prior V3 review');
  ck(oldReview.district===d.id&&oldReview.originalDigest===d.digest&&oldReview.unsignedCandidateDigest===baseRow.unsignedCandidateDigest,'prior review identity mismatch');
  const ad=by.get(d.id);let bytes=baseBytes,reviewDigest=baseRow.reviewDigest,source='exact inherited V3';
  if(ad){
   by.delete(d.id);const data=pinned(readAdditionalDistrictBytes(ad),ad.sha256,'independent added district '+d.id);
   ck(data.district===d.id&&data.sourceDigest===d.digest&&Array.isArray(data.plans)&&data.plans.length===(ad.count??data.plans.length),'wrong added district plan scope');
   const unresolved=new Map(oldReview.unresolved.map(p=>[p.blockKey,p]));
   for(const p of data.plans){const q=unresolved.get(p.blockKey);ck(q?.status==='campus-or-explicit-land-and-migration-required'&&same(q.targets,p.targets),'not the exact unresolved original institutional allocation');unresolved.delete(p.blockKey);}
   const r=materializeInstitutionalSupplementDistrict({pin,parentManifestBytes:mb,previousBytes:was,baseCandidateBytes:baseBytes,baseReview:oldReview.review,additionalPlans:data.plans});
   counts.additionalDistricts++;counts.additionalOriginalBlocks+=r.applied.length;counts.additionalInstitutions+=r.applied.reduce((n,p)=>n+p.targets.length,0);counts.additionalSplitBlocks+=r.review.counts.splitBlocks;counts.additionalChangedPublicObjects+=r.review.counts.changedPublicObjects-oldReview.review.counts.changedPublicObjects;
   const rec=encode({district:d.id,previousDigest:d.digest,priorCandidateDigest:baseRow.unsignedCandidateDigest,priorReviewDigest:baseRow.reviewDigest,additionalSourceDigest:ad.sha256,applied:r.applied,review:r.review});
   writeFileSync(join(out,'new-reviews',d.id+'.json'),rec,{flag:'wx',mode:0o600});reviewDigest=sha(rec);bytes=r.candidateBytes;source='actual supplementary combined replay';
  }
  const unsignedCandidateDigest=sha(bytes);if(unsignedCandidateDigest!==d.digest){writeFileSync(join(out,'changed-districts',d.id+'.json'),bytes,{flag:'wx',mode:0o600});counts.changedDistricts++;}
  rows.push({district:d.id,originalDigest:d.digest,priorCandidateDigest:baseRow.unsignedCandidateDigest,unsignedCandidateDigest,reviewDigest,source});
 }
 counts.totalInstitutions=counts.priorInstitutions+counts.additionalInstitutions;
 ck(!by.size&&counts.districts===296&&counts.additionalDistricts===27&&counts.additionalOriginalBlocks===148&&counts.additionalInstitutions===149&&counts.additionalSplitBlocks===30&&counts.totalInstitutions===613,'incomplete combined candidate');
 const result={kind:'unsigned-institutional-supplemental-working-draft-not-a-map',parentPin:pin,sourceOnly:true,authorizesWrite:false,mayActivate:false,signedMap:false,priorV3InventorySHA:baseInventorySHA,additionalManifestSHA:expectedAdditionalManifestSha,counts,rows,unresolved:['22 station/terminal institutions and all remaining school/airport/housing/industry siting','new actual original legal land/route/register/operator/private position and allocation owner clearance','formal signed map or website acceptance']};
 writeFileSync(join(out,'draft-inventory.json'),encode(result),{flag:'wx',mode:0o600});return result;
}
