// Exact source-only 28 original municipal/hospital restoration delta,
// reuses verified #2538 unaffected rows. No owner data, DB, signing or activation.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {isDeepStrictEqual as same} from 'node:util';
import {deriveDistrictPublicOwnerImpact} from './institution-final-map-owner-impact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),enc=x=>Buffer.from(JSON.stringify(x)+'\n'),ck=(x,e)=>{if(!x)throw Error(e)},raw=(b,h,label)=>{ck(sha(b)===h,'exact pin mismatch '+label);return b};
const OLD='1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6',NEW='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',LEDGER='fcc0f4cf68e0f6a509b9203db9753cb5ad0dbad10c1ae0fd878acf9fcf3dd3d9',PROOF='152b44706e57b8f0c292624df1edad7e828926b8f05e995cc958314916b892d7';
const noWrite=x=>x.sourceOnly===true&&x.signedMap===false&&x.mayActivate===false&&x.authorizesWrite===false&&x.actualLandRights===null&&x.actualRoadAuthority===null;
export function replaceMunicipalMapOwnerImpact({previousInventoryBytes,nextInventoryBytes,restorationProofBytes,previousLedgerBytes,readPriorShard,readOriginal,readPreviousCandidate,readPreviousReview,readNewCandidate,readNewReview}){
 const prior=JSON.parse(raw(previousInventoryBytes,OLD,'prior inventory')),next=JSON.parse(raw(nextInventoryBytes,NEW,'next inventory')),proof=JSON.parse(raw(restorationProofBytes,PROOF,'restoration proof')),ledger=JSON.parse(raw(previousLedgerBytes,LEDGER,'old owner ledger'));
 ck(noWrite(prior)&&noWrite(next)&&noWrite(proof)&&prior.formalWriteAuthorized===false&&next.formalWriteAuthorized===false&&proof.actualWorksiteMigrationApproval===null&&next.actualWorksiteMigrationApproval===null&&same(next.parentPin,prior.parentPin)&&same(proof.parentPin,prior.parentPin)&&same(ledger.originalMapPin,prior.parentPin)&&ledger.finalInventorySHA===OLD&&next.priorOverlaySHA===OLD,'wrong source-only lineage');
 ck(prior.rows.length===296&&next.rows.length===296&&proof.rows.length===28&&proof.counts.districts===28&&proof.counts.otherNationalRows===268&&proof.counts.restoredOriginalLots===112&&proof.counts.newlyRestoredOldRoadSweep===130&&next.counts.restoredOriginalHospitalBlocks===64&&next.counts.originalMunicipalWorksitesRestored===28&&next.counts.additionalMunicipalRingRoadsRestored===130&&next.counts.retainedPriorInstitutionExpansionReferences===536,'wrong source scope');
 const targets=new Map(proof.rows.map(x=>[x.district,x]));ck(targets.size===28,'duplicate restoration district');
 const changed=new Map(),beforeBytes=ledger.actualCandidateBytes;let byteDelta=0,reviewDelta=0;
 for(let i=0;i<296;i++){const a=prior.rows[i],b=next.rows[i],p=targets.get(a.district);ck(a.district===b.district&&a.originalDigest===b.originalDigest,'original district order/identity changed');if(!p){ck(same(a,b),'unexpected unrelated national raw row');continue;}
  ck(p.originalDigest===a.originalDigest&&p.previousCandidateDigest===a.unsignedCandidateDigest&&p.previousReviewDigest===a.reviewDigest&&p.candidateDigest===b.unsignedCandidateDigest&&p.reviewDigest===b.reviewDigest&&p.sourceOnly===true&&p.mayActivate===false&&p.authorizesWrite===false&&p.actualLandRights===null&&p.actualRoadAuthority===null,'restoration row pin mismatch '+a.district);
  const ob=readOriginal(a.district),pc=readPreviousCandidate(a.district,a.unsignedCandidateDigest),pr=readPreviousReview(a.district,a.reviewDigest),nc=readNewCandidate(b.district,b.unsignedCandidateDigest),nr=readNewReview(b.district,b.reviewDigest);
  ck(pc.length===p.previousCandidateBytes&&nc.length===p.candidateBytes&&nr.length===p.reviewRawBytes,'exact changed row byte length mismatch');
  const derive=(r,c,v)=>deriveDistrictPublicOwnerImpact({district:r.district,originalDigest:r.originalDigest,candidateDigest:r.unsignedCandidateDigest,reviewDigest:r.reviewDigest,originalBytes:ob,candidateBytes:c,nativeReviewBytes:v,parentPin:prior.parentPin});
  changed.set(a.district,{before:derive(a,pc,pr),after:derive(b,nc,nr)});byteDelta+=nc.length-pc.length;reviewDelta+=nr.length-pr.length;
 }
 ck(changed.size===28&&new Set(next.rows.map(x=>x.district)).size===296&&beforeBytes+byteDelta===next.verifiedCurrentBytes&&prior.verifiedOriginalBytes===next.verifiedOriginalBytes,'wrong exact national byte delta');
 const keys=Object.keys(ledger.counts).filter(k=>k!=='streetReviewIdsUnique'),empty=()=>Object.fromEntries(keys.map(k=>[k,0])),all=empty(),roads=new Set(),identities=new Set(),districts=new Set(),states=[];let changedRows=0,unchangedRows=0;
 for(const m of ledger.shards){const gz=raw(readPriorShard(m.state),m.gzipSHA,'prior gzip '+m.state),rb=raw(gunzipSync(gz),m.rawSHA,'prior raw '+m.state),doc=JSON.parse(rb);ck(doc.state===m.state&&doc.sourceOnly===true&&doc.signedMap===false&&doc.mayActivate===false&&doc.formalWriteAuthorized===false&&doc.districts.length===m.districts,'wrong prior state shard');
  const counts=empty();let n=0;
  for(let i=0;i<doc.districts.length;i++){let old=doc.districts[i],d=changed.get(old.district);if(d){ck(same(old,d.before),'prior changed district fails exact replay');old=d.after;doc.districts[i]=old;n++;changedRows++;}else unchangedRows++;
   const q=next.rows.find(x=>x.district===old.district);ck(q&&!districts.has(old.district)&&old.originalDigest===q.originalDigest&&old.finalCandidateDigest===q.unsignedCandidateDigest&&old.nativeReviewDigest===q.reviewDigest&&old.actualAffectedPrivateOwners===null&&old.actualPropertyOrParkingRights===null&&old.actualPositionMigration===null,'district pin mismatch '+old.district);districts.add(old.district);
   for(const x of old.changes){const k=x[0]+'\0'+x[1];ck(!identities.has(k),'duplicate public ID');identities.add(k);}for(const id of old.streetReviewIds)roads.add(id);
   for(const k of keys){ck(Number.isSafeInteger(old.counts[k])&&old.counts[k]>=0,'bad typed count');counts[k]+=old.counts[k];all[k]+=old.counts[k];}
  }
  doc.counts=counts;const nr=n?enc(doc):rb,ng=n?gzipSync(nr,{level:9,mtime:0}):gz;states.push({state:m.state,raw:nr,gzip:ng,rawSHA:sha(nr),gzipSHA:sha(ng),rawBytes:nr.length,gzipBytes:ng.length,districts:doc.districts.length,counts});
 }
 ck(changedRows===28&&unchangedRows===268&&districts.size===296&&states.length===12&&identities.size===all.publicChangeRecords,'unexpected national replacement scope');
 for(const k of keys){const d=[...changed.values()].reduce((n,v)=>n+v.after.counts[k]-v.before.counts[k],0);ck(all[k]===ledger.counts[k]+d,'wrong aggregate delta '+k);}
 const summary={...ledger,kind:'unsigned-final-map-owner-impact-ledger-v3-municipal28-delta-not-migration',finalInventorySHA:NEW,priorImpactLedgerSHA:LEDGER,restorationProofSHA:PROOF,actualCandidateBytes:next.verifiedCurrentBytes,actualNativeReviewBytes:ledger.actualNativeReviewBytes+reviewDelta,cumulativeOriginalHospitalBlocksRestored:64,originalMunicipalWorksitesRestored:28,additionalOriginalMunicipalRingRoadSweepRestorations:130,retainedInstitutionExpansionReferences:536,counts:{...all,streetReviewIdsUnique:roads.size},shards:states.map(({raw,gzip,...m})=>m),delta:{affectedDistricts:[...changed.keys()].sort(),otherDistrictRowsIdentical:268,affectedDistrictRows:28,otherStateShardsByteIdentical:states.filter(s=>s.gzipSHA===ledger.shards.find(x=>x.state===s.state).gzipSHA).length,priorPublicChangeRecords:ledger.counts.publicChangeRecords,nextPublicChangeRecords:all.publicChangeRecords}};
 return {summary,summaryBytes:enc(summary),shards:states};
}
