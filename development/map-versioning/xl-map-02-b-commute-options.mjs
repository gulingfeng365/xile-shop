// Multiple actual original C/D door pairs, ranked by verified walking length
// among this bounded sample. G may expose source-only choices, not a formal
// recommendation, job match, service or arrival guarantee.
import {enumerateOriginalCommutePairs} from './xl-map-02-b-commute-walking.mjs';
const kinds=['education','healthcare','office','retail','civic','industrial','freight-logistics','transport'];
const pairId=p=>p.fromId+'\0'+p.toId;
const proofPair=p=>p.from.id+'\0'+p.to.id;
const category=p=>p.to.selectionCategory??p.to.category;
const sortProof=(a,b)=>a.distanceMetres-b.distanceMetres||a.from.id.localeCompare(b.from.id)||a.to.id.localeCompare(b.to.id)||a.pathDigest.localeCompare(b.pathDigest);
export function scanCommuteChoiceOptions({index,seams,publicResidential,nonresidentialSurvey,additionalDestinations=[],service,priorRows=[],maxPerCategory=3,maxAttemptsPerCategory=8,maxAttemptsPerDistrict=32}={}){
 if(typeof service?.verifyPrior!=='function'||!Number.isSafeInteger(maxPerCategory)||maxPerCategory<1||maxPerCategory>5||!Number.isSafeInteger(maxAttemptsPerCategory)||maxAttemptsPerCategory<1||maxAttemptsPerCategory>15||!Number.isSafeInteger(maxAttemptsPerDistrict)||maxAttemptsPerDistrict<1||maxAttemptsPerDistrict>80||!Array.isArray(priorRows))throw Error('bounded exact original candidate choice scan required');
 const priorBy=new Map(priorRows.map(r=>[r.districtId,r]));if(priorBy.size!==priorRows.length)throw Error('duplicate original district result');
 const groups=enumerateOriginalCommutePairs({index,seams,publicResidential,nonresidentialSurvey,additionalDestinations,service});
 return groups.map(g=>{
  const old=priorBy.get(g.districtId),categories=new Map(kinds.map(k=>[k,{category:k,sourceCount:g.destinationKinds.get(k)??0,pairs:[],options:[],attempts:[],successfulPairs:new Set(),pathDigests:new Set(),previous:new Set(),next:0,remaining:[]}])) ;
  for(const p of g.pairs){const c=categories.get(p.category);if(c&&p.walkable)c.pairs.push(p);}
  for(const c of categories.values())c.pairs.sort((a,b)=>a.metres-b.metres||a.fromId.localeCompare(b.fromId)||a.toId.localeCompare(b.toId));
  let reused=0,stalePrior=0,newProofs=0,attemptCount=0,fineProofs=0;const exactPairs=new Set(),exactPaths=new Set();
  function add(p,c){if(!p||p.status!=='static-original-commute-candidate'||p.from.districtId!==g.districtId||category(p)!==c.category||!service.verifyPrior(p)||c.successfulPairs.has(proofPair(p))||c.pathDigests.has(p.pathDigest)||exactPairs.has(proofPair(p))||exactPaths.has(p.pathDigest))return false;c.successfulPairs.add(proofPair(p));c.pathDigests.add(p.pathDigest);exactPairs.add(proofPair(p));exactPaths.add(p.pathDigest);c.options.push(p);return true;}
  for(const p of [old?.proof,...old?.additionalProofs??[]].filter(Boolean)){const c=categories.get(category(p));if(c&&add(p,c))reused++;else stalePrior++;}
  for(const a of old?.attempts??[]){const c=categories.get(a.category);if(c&&a.status==='unverified'&&a.reason==='bounded-planner-unverified')c.previous.add(pairId(a));}
  for(const c of categories.values()){
   // Diversify distinct home and destination identities before revisiting
   // same endpoint. A previous rejected exact pair may get a finer grid.
   const sources=new Set(c.options.map(p=>p.from.id)),targets=new Set(c.options.map(p=>p.to.id));
   const unused=c.pairs.filter(p=>!c.successfulPairs.has(pairId(p)));
   const preferred=[],seen=new Set();for(const p of unused){const key=pairId(p);if(seen.has(key))continue;if(!sources.has(p.fromId)||!targets.has(p.toId)){preferred.push(p);sources.add(p.fromId);targets.add(p.toId);seen.add(key);}}
   c.remaining=[...preferred,...unused.filter(p=>!seen.has(pairId(p)))];
  }
  // Round robin across actual source categories so civic density cannot use
  // the whole district's route-search budget. Each option uses real distinct
  // endpoints, and the original B planner only (12u or 8u bounded grid).
  let progress=true;while(progress&&attemptCount<maxAttemptsPerDistrict){progress=false;
   for(const c of categories.values()){
    if(attemptCount>=maxAttemptsPerDistrict)break;
    if(c.options.length>=maxPerCategory||c.attempts.length>=maxAttemptsPerCategory||c.next>=c.remaining.length)continue;
    const p=c.remaining[c.next++],q=service.query(p.fromId,p.toId);if(!q){c.attempts.push({...p,status:'unverified',reason:'original-registry-pin-unverified'});attemptCount++;progress=true;continue;}
    const cell=c.previous.has(pairId(p))?8:12;
    let r=service.prove(q,{cell,nodeBudget:cell===8?4200:1600});attemptCount++;progress=true;c.attempts.push({fromId:p.fromId,toId:p.toId,cell,status:r.status,reason:r.reason??null});
    if(r.status==='unverified'&&r.reason==='bounded-planner-unverified'&&cell===12&&!c.options.length&&attemptCount<maxAttemptsPerDistrict&&c.attempts.length<maxAttemptsPerCategory){r=service.prove(q,{cell:8,nodeBudget:4200});attemptCount++;c.attempts.push({fromId:p.fromId,toId:p.toId,cell:8,status:r.status,reason:r.reason??null});}
    if(add(r,c)){newProofs++;if(r.plannerCellUnits===8)fineProofs++;}
   }
  }
  const byCategory=[...categories.values()].map(c=>({category:c.category,originalDestinationCount:c.sourceCount,walkableSourcePairCount:c.pairs.length,attempts:c.attempts,options:c.options.sort(sortProof).slice(0,maxPerCategory).map((p,i)=>({rank:i+1,criterion:'least-walking-metres-among-this-bounded-verified-sample',proof:p})),unexaminedPairCount:Math.max(0,c.remaining.length-c.next),status:c.options.length?'static-source-choices-only':c.pairs.length?'bounded-route-unverified':c.sourceCount?'no-nearby-walkable-original-source-pair':'no-original-destination-sampled',completeCategoryCoverage:false,employmentVerified:null,serviceCapacity:null,recommendationEligible:false}));
  return {districtId:g.districtId,cityId:g.cityId,stateId:g.stateId,categoryOptions:byCategory,reused,stalePrior,newProofs,fineProofs,attemptCount,completeDistrictCoverage:false,formalArrival:false,recommendationEligible:false};
 });
}
// Exact origin filter, source category and current pin review. Never replace a
// caller's home with another sampled home just because it has a short path.
export function createCommuteChoiceReader({rows,service,expectedBaseDigest,registryDigest,maxLimit=10}={}){
 if(!Array.isArray(rows)||rows.length!==296||typeof service?.verifyPrior!=='function'||!(/^[a-f0-9]{64}$/.test(expectedBaseDigest??''))||!(/^[a-f0-9]{64}$/.test(registryDigest??''))||!Number.isSafeInteger(maxLimit)||maxLimit<1||maxLimit>20)throw Error('pinned original district choice reader required');
 const by=new Map(rows.map(r=>[r.districtId,r]));if(by.size!==296)throw Error('duplicate district choices');
 const blocked=reason=>({status:'unverified',reason,options:[],recommendationEligible:false,formalArrival:false,employmentVerified:null,serviceCapacity:null});
 function list(q){
  if(q?.expectedBaseDigest!==expectedBaseDigest||q.registryDigest!==registryDigest||!by.has(q.districtId)||!kinds.includes(q.category)||q.originId!==undefined&&typeof q.originId!=='string'||!Number.isSafeInteger(q.limit)||q.limit<1||q.limit>maxLimit)return blocked('candidate-choice-query-pin-unverified');
  const row=by.get(q.districtId).categoryOptions.find(c=>c.category===q.category);if(!row)return blocked('original-destination-category-unverified');
  const source=row.options.filter(x=>q.originId===undefined||x.proof.from.id===q.originId);
  if(!source.length)return blocked(q.originId===undefined?row.status:'no-static-path-for-exact-original-home');
  const verified=source.map(x=>x.proof).filter(p=>p.candidateBaseDigest===expectedBaseDigest&&p.registryDigest===registryDigest&&service.verifyPrior(p)).sort(sortProof);
  if(!verified.length)return blocked('candidate-source-evidence-stale-or-unavailable');
  return {status:'static-source-choices-only',sourceScope:q.originId===undefined?'district-samples-different-original-homes':'exact-original-home',districtId:q.districtId,category:q.category,originId:q.originId??null,ranking:'least-walking-metres-among-verified-bounded-samples-not-global-optimum',options:verified.slice(0,q.limit).map((proof,i)=>({rank:i+1,proof})),unknownEvidenceCount:source.length-verified.length,formalArrival:false,recommendationEligible:false,employmentVerified:null,serviceCapacity:null,indoorAdmission:null,rights:null,actualTravelTime:null};
 }
 return Object.freeze({list});
}
