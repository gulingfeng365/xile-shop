import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import {routeMetres} from '../../../site/city2d-map-contract.js';
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=t=>{const b=Buffer.from(t,'utf8');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),add=(o,k)=>o[k]=(o[k]??0)+1;
const input={blob:'bc874eb61aa575cbc686cdf17e77977a3e7c8dc7',raw:'d18432ad55f75525bf826c6f5b27e57036a8d58f0a93bd90a784b221b33f91ef',gzip:'13419a0f279d6db7b344a94b8d52d9d0f2bf77065092ea9a98ff5d70a841f5c6'};
const output={blob:'2fc9f2ed0136d3d0473ae58fae9893c1877a5ed0',raw:'beda5c5aa7663aa0d67d7f18132ce575284756f81ebd558250c4c6cc293f9da1',gzip:'72f20213473be1f9590ba4aa5aa64829c83dcb11d3538a4eea9a023386a1936c'};
function exact(text,p){assert.equal(blob(text),p.blob);const gz=Buffer.from(text,'base64'),raw=gunzipSync(gz);assert.equal(sha(gz),p.gzip);assert.equal(sha(raw),p.raw);return JSON.parse(raw)}
const key=r=>r.district+'/'+r.sourceId;
export function verifyTargetedSportsDeltaEvidence(inputText,outputText){
 const prior=exact(inputText,input),current=exact(outputText,output);
 assert.ok(current.original2674LinksUnchanged&&current.unresolved165NoLowerBoundNotRepeated&&current.unchangedThresholdM===1200&&current.deltaNodeLimit===8000&&current.sameOriginalSettlement&&current.mayActivate===false&&current.actualAllocation===null&&current.actualLandOrAccessChangeCount===0);
 const high=new Map(prior.highRows.map(r=>[key(r),r])),old=new Map(prior.unresolved.map(r=>[key(r),r])),districts=new Map(prior.districts.map(d=>[d.district,d])),loads=new Map(prior.priorLinkCounts),targets=new Set(),priorOwner=prior.highTarget;
 assert.equal(high.size,32);assert.equal(old.size,170);assert.equal(current.high.length,32);assert.equal(current.unresolved.length,170);
 const seen=new Set(),detours=[],movedDetours=[],retryReasons={};let moves=0,skipped=0,attempted=0;
 const verifyRow=(r,p)=>{assert.ok(p&&!seen.has(key(r))&&same(r.originalSchoolDoor,p.originalSchoolDoor)&&same(r.originalSchoolThreshold,p.originalSchoolThreshold)&&same(r.originalSchoolFootprint,p.originalSchoolFootprint)&&r.originalAcademicSeats===850&&r.settlementId===p.settlementId&&r.mayActivate===false&&r.actualAllocation===null&&r.actualSharedSchoolAccess===null&&r.actualFacilityOpening===null);seen.add(key(r));};
 for(const r of current.high){
  const p=high.get(key(r));verifyRow(r,p);const c=r.candidate,d=districts.get(r.district),f=d.facilities.find(x=>x.sourceId===c?.sourceId),target=r.district+'/'+c?.sourceId;
  assert.ok(c&&f&&target!==priorOwner&&f.settlementId===p.settlementId&&same(c.originalFacilityDoor,f.originalDoor)&&same(c.originalFacilityThreshold,f.originalThreshold)&&same(c.originalFacilityFootprint,f.originalFootprint)&&c.originalFacilitySpecDigest===f.originalSpecDigest&&c.originalDesignTrainingPlaces===f.originalDesignTrainingPlaces&&c.sameOriginalSettlement&&c.actualSharedSchoolAccess===null&&c.actualBooking===null&&c.actualAllocation===null&&c.mayActivate===false);
  assert.ok(same(c.originalForward[0],p.originalSchoolDoor)&&same(c.originalForward.at(-1),f.originalDoor)&&same(c.originalReverse[0],f.originalDoor)&&same(c.originalReverse.at(-1),p.originalSchoolDoor)&&Math.abs(routeMetres(c.originalForward)-c.originalForwardM)<1e-6&&Math.abs(routeMetres(c.originalReverse)-c.originalReverseM)<1e-6&&c.originalForwardM<=1200&&c.originalReverseM<=1200);
  targets.add(target);const detour=Math.max(c.originalForwardM,c.originalReverseM)-Math.max(p.selected.originalForwardM,p.selected.originalReverseM);detours.push(detour);
  const a=loads.get(priorOwner),b=loads.get(target)??0;assert.equal(c.hypotheticalIncumbentLinksBefore,a);assert.equal(c.hypotheticalAlternativeLinksBefore,b);assert.equal(c.hypotheticalAlternativeSuggested,b+1<a);
  if(c.hypotheticalAlternativeSuggested){moves++;movedDetours.push(detour);loads.set(priorOwner,a-1);loads.set(target,b+1);}
 }
 for(const r of current.unresolved){
  const p=old.get(key(r));verifyRow(r,p);assert.equal(r.candidate,null);
  const far=p.trials.filter(t=>t.observedDistanceM>1200),nulls=p.trials.filter(t=>t.observedDistanceM===null);assert.equal(r.skippedPriorOverDistance.length,far.length);assert.equal(r.attempts.length,nulls.length);
  assert.deepEqual(r.skippedPriorOverDistance.map(t=>t.sourceId).sort(),far.map(t=>t.sourceId).sort());assert.deepEqual(r.attempts.map(t=>t.sourceId).sort(),nulls.map(t=>t.sourceId).sort());
  for(const t of r.attempts)add(retryReasons,t.direction+':'+t.state);skipped+=far.length;attempted+=nulls.length;
 }
 assert.equal(seen.size,202);assert.equal(moves,27);assert.equal(loads.get(priorOwner),5);assert.equal(Math.max(...loads.values()),29);assert.equal([...loads.values()].reduce((a,b)=>a+b,0),2674);assert.equal(skipped,377);assert.equal(attempted,131);assert.equal(current.newlyRecoveredSchoolWalkLinks,0);
 const distances=a=>({minM:Math.min(...a),maxM:Math.max(...a),meanM:a.reduce((s,x)=>s+x,0)/a.length,shorterOrSame:a.filter(x=>x<=1e-6).length,longer:a.filter(x=>x>1e-6).length});
 return {originalTargets:202,alternativeVerified:32,distinctAlternativeOriginalFacilities:targets.size,hypotheticalMoves:27,originalOwnerLinksAfterHypothetical:5,nationalMaxAfterHypothetical:29,originalOver1200TrialsRetained:skipped,retriedNullTrials:attempted,retryReasons,recovered:0,remainingUnresolved:170,
  alternativeDetoursRelativeToOldVerifiedMaxOneWay:distances(detours),hypotheticalMoveDetoursRelativeToOldVerifiedMaxOneWay:distances(movedDetours),hypotheticalIsLoadOnlyNotTravelOptimal:true,actualAllocation:null,actualSharedSchoolAccess:null,formalWriteAuthorized:false,mayActivate:false};
}
