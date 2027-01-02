// Static source-only replacement of one exact district. No formal map or private data.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {isDeepStrictEqual as same} from 'node:util';
import {deriveDistrictPublicOwnerImpact} from './institution-final-map-owner-impact.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'), enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const ck=(v,e)=>{if(!v)throw Error(e)}, raw=(b,h,label)=>{ck(sha(b)===h,'wrong exact '+label);return b};
const OLD='07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac',NEW='1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6',LEDGER='e25f3e15f66c41964940456262247b1b38e907164d694dd0ba19c317fd7ae20a',PROOF='d6434eaaf1e2b13888e6289812abb7ff8f0929750a25e641cc3f80b5d263a350',ID='YD-QL-01-D01';
const checkNoWrite=d=>ck(d.sourceOnly===true&&d.mayActivate===false&&d.signedMap===false&&d.formalWriteAuthorized===false&&d.authorizesWrite===false&&d.actualLandRights===null&&d.actualRoadAuthority===null,'inventory authorizes write');
export function replaceQLMapOwnerImpact({previousInventoryBytes,nextInventoryBytes,restorationProofBytes,previousLedgerBytes,readPriorShard,originalBytes,previousCandidateBytes,previousReviewBytes,newCandidateBytes,newReviewBytes}){
 const prior=JSON.parse(raw(previousInventoryBytes,OLD,'prior inventory')),next=JSON.parse(raw(nextInventoryBytes,NEW,'next inventory')),proof=JSON.parse(raw(restorationProofBytes,PROOF,'QL restoration proof')),ledger=JSON.parse(raw(previousLedgerBytes,LEDGER,'previous owner ledger'));
 checkNoWrite(prior);checkNoWrite(next);
 ck(proof.sourceOnly===true&&proof.signedMap===false&&proof.mayActivate===false&&proof.authorizesWrite===false&&proof.actualLandRights===null&&proof.actualRoadAuthority===null&&proof.previousInventorySHA===OLD&&same(proof.parentPin,prior.parentPin)&&same(next.parentPin,prior.parentPin),'restoration proof wrong authority or lineage');
 ck(prior.rows.length===296&&next.rows.length===296&&next.priorOverlaySHA===OLD&&ledger.finalInventorySHA===OLD&&same(ledger.originalMapPin,prior.parentPin)&&prior.verifiedOriginalBytes===next.verifiedOriginalBytes&&prior.verifiedCurrentBytes===next.verifiedCurrentBytes&&ledger.actualCandidateBytes===next.verifiedCurrentBytes&&next.counts.restoredOriginalHospitalBlocks===36&&next.counts.restoredOriginalRoads===113&&next.counts.retainedPriorInstitutionExpansionReferences===564,'wrong national delta scope');
 const a=prior.rows.find(x=>x.district===ID),b=next.rows.find(x=>x.district===ID);
 ck(a&&b&&a.originalDigest===b.originalDigest&&!same(a,b)&&prior.rows.every((r,i)=>r.district===ID?next.rows[i].district===ID:same(r,next.rows[i]))&&new Set(next.rows.map(x=>x.district)).size===296,'unexpected non-QL national row change');
 const derive=(row,cand,review)=>deriveDistrictPublicOwnerImpact({district:ID,originalDigest:row.originalDigest,candidateDigest:row.unsignedCandidateDigest,reviewDigest:row.reviewDigest,originalBytes,candidateBytes:cand,nativeReviewBytes:review,parentPin:prior.parentPin});
 const old=derive(a,previousCandidateBytes,previousReviewBytes),fresh=derive(b,newCandidateBytes,newReviewBytes);
 ck(previousCandidateBytes.length===newCandidateBytes.length&&old.originalDigest===fresh.originalDigest,'unexpected QL source size or original change');
 const states=[],seen=new Set(),roadIds=new Set(),districts=new Set(),all=Object.fromEntries(Object.keys(old.counts).map(k=>[k,0]));let replacements=0;
 for(const meta of ledger.shards){const gz=raw(readPriorShard(meta.state),meta.gzipSHA,'prior gzip '+meta.state),rb=raw(gunzipSync(gz),meta.rawSHA,'prior raw '+meta.state),doc=JSON.parse(rb);
  ck(doc.state===meta.state&&doc.sourceOnly===true&&doc.signedMap===false&&doc.mayActivate===false&&doc.formalWriteAuthorized===false&&doc.districts.length===meta.districts,'invalid prior state shard');
  const stateCounts=Object.fromEntries(Object.keys(all).map(k=>[k,0]));
  for(let i=0;i<doc.districts.length;i++){let r=doc.districts[i];if(r.district===ID){ck(meta.state==='YD-QL'&&same(r,old),'QL previous source ledger did not replay exactly');r=fresh;doc.districts[i]=fresh;replacements++;}
   ck(!districts.has(r.district)&&r.actualAffectedPrivateOwners===null&&r.actualPropertyOrParkingRights===null&&r.actualPositionMigration===null,'duplicate or private district');districts.add(r.district);
   const expected=next.rows.find(x=>x.district===r.district);ck(expected&&r.originalDigest===expected.originalDigest&&r.finalCandidateDigest===expected.unsignedCandidateDigest&&r.nativeReviewDigest===expected.reviewDigest,'district receipt mismatch '+r.district);
   for(const x of r.changes){const k=x[0]+'\0'+x[1];ck(!seen.has(k),'duplicate public identity');seen.add(k);}
   for(const id of r.streetReviewIds)roadIds.add(id);
   for(const k of Object.keys(all)){ck(Number.isSafeInteger(r.counts[k])&&r.counts[k]>=0,'invalid district count');all[k]+=r.counts[k];stateCounts[k]+=r.counts[k];}
  }
  if(meta.state==='YD-QL'){doc.counts=stateCounts;const rawNext=enc(doc),gzipNext=gzipSync(rawNext,{level:9,mtime:0});states.push({state:meta.state,raw:rawNext,gzip:gzipNext,rawSHA:sha(rawNext),gzipSHA:sha(gzipNext),rawBytes:rawNext.length,gzipBytes:gzipNext.length,districts:doc.districts.length,counts:stateCounts});}
  else {ck(same(doc.counts,stateCounts)&&same(meta.counts,stateCounts),'unrelated shard changed');states.push({...meta,raw:rb,gzip:gz});}
 }
 ck(replacements===1&&districts.size===296&&states.length===12&&seen.size===all.publicChangeRecords,'unexpected aggregate delta');
 for(const k of Object.keys(all))ck(all[k]===ledger.counts[k]-old.counts[k]+fresh.counts[k],'aggregate delta drift '+k);
 const summary={...ledger,kind:'unsigned-final-map-owner-impact-ledger-v2-ql-delta-not-migration',finalInventorySHA:NEW,priorImpactLedgerSHA:LEDGER,restorationProofSHA:PROOF,actualNativeReviewBytes:ledger.actualNativeReviewBytes-previousReviewBytes.length+newReviewBytes.length,cumulativeOriginalHospitalBlocksRestored:36,retainedInstitutionExpansionReferences:564,counts:{...all,streetReviewIdsUnique:roadIds.size},shards:states.map(({raw,gzip,...m})=>m),delta:{district:ID,otherDistrictsIdentical:295,otherStateShardsByteIdentical:11,previousDistrictCounts:old.counts,nextDistrictCounts:fresh.counts}};
 return {summary,summaryBytes:enc(summary),shards:states};
}
