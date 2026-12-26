// Read-only public residential rental listing source. Existing initial
// public occupancy authorizations are no-payment; they are NEVER accepted
// as a public rental mandate or tariff. This module cannot issue a grant,
// sign an offer, create a lease or move/debit a person.
import {urbanQuotaPlanSha} from './world63-residential-urban-quota.mjs';
import {isVerifiedRuralInitialTenureQuotaCatalogue} from './world63-rural-initial-tenure-quota.mjs';
export const publicRentalProgramAuthority=Symbol('internal developer-approved public rental source reader');
const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=256,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const K=new Set(['main','satellite','town','village','hamlet','dispersed']);
const same=(x,s)=>x?.epochId===s.epochId&&x.epochAt===s.epochAt&&x.worldVersion===s.worldVersion&&x.tick===s.tick;
const proof=(x,s)=>x?.authorityVerified===true&&same(x,s)&&H(x.sourceDigest);
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}'):JSON.stringify(x);
const bytes=x=>new TextEncoder().encode(canon(x));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join('');
const raw=s=>Uint8Array.from(s.match(/../g).map(x=>parseInt(x,16)));
const exact=(x,fields)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const programFields=['domain','basis','programId','approvalId','issuerKeyId','epochId','epochAt','quotaPlanSha','policyRevision','issuedAt','expiresAt','currency','tariffReference','rentAmount','periodShifts','publicOwnerKey','maxHomes','maxPeople','allowed'];
const homeFields=['homeId','floorKey','district','settlementClass','exclusiveGroup','geometrySha','verifiedBeds','mandateReference','layoutRevision','bedKeys','allowedHouseholdSizes','allowedCohorts'];
const domain='world63-public-paid-residential-rental-program-v1',basis='developer-authorized-public-rent-no-existing-rights-change';
export const publicRentalProgramBytes=p=>bytes(p);
const uniq=(a,valid)=>Array.isArray(a)&&a.length>0&&a.every(valid)&&new Set(a).size===a.length;
const validHome=h=>exact(h,homeFields)&&[h.homeId,h.floorKey,h.district,h.exclusiveGroup,h.mandateReference].every(S)&&K.has(h.settlementClass)&&H(h.geometrySha)&&N(h.layoutRevision)&&N(h.verifiedBeds)&&h.verifiedBeds>=1&&h.verifiedBeds<=4&&uniq(h.bedKeys,S)&&h.bedKeys.length===h.verifiedBeds&&uniq(h.allowedHouseholdSizes,n=>N(n)&&n>=1&&n<=h.verifiedBeds)&&uniq(h.allowedCohorts,c=>c==='first'||c==='append');
const validProgram=(p,expectedQuotaPlanSha)=>exact(p,programFields)&&p.domain===domain&&p.basis===basis&&[p.programId,p.approvalId,p.issuerKeyId,p.epochId,p.tariffReference,p.publicOwnerKey].every(S)&&N(p.epochAt)&&p.quotaPlanSha===expectedQuotaPlanSha&&N(p.policyRevision)&&N(p.issuedAt)&&N(p.expiresAt)&&p.expiresAt>p.issuedAt&&p.expiresAt-p.issuedAt<=86400000&&p.currency==='联邦币'&&N(p.rentAmount)&&p.rentAmount>0&&N(p.periodShifts)&&p.periodShifts>0&&N(p.maxHomes)&&p.maxHomes>=1&&p.maxHomes<=1000&&N(p.maxPeople)&&p.maxPeople>=p.maxHomes&&p.maxPeople<=4*p.maxHomes&&Array.isArray(p.allowed)&&p.allowed.length===p.maxHomes&&p.allowed.every(validHome)&&new Set(p.allowed.map(h=>h.homeId)).size===p.maxHomes&&new Set(p.allowed.map(h=>h.floorKey)).size===p.maxHomes&&new Set(p.allowed.map(h=>h.exclusiveGroup)).size===p.maxHomes&&new Set(p.allowed.flatMap(h=>h.bedKeys)).size===p.allowed.reduce((a,h)=>a+h.verifiedBeds,0)&&p.maxPeople<=p.allowed.reduce((a,h)=>a+h.verifiedBeds,0);
const fail=reason=>({status:'blocked',reason,offers:[],writes:0,authorizesLease:false,authorizesDebit:false,authorizesMove:false});
// Source callbacks must be supplied by the existing server-only housing
// owner. None is exposed to browser input, and no callback is a writer.
// readQuotaUsage must include all previous initial occupancy plus paid
// rental claims *under the same quota*, not return missing as zero.
function createPublicRentalProgramReaderForQuota(expectedQuotaPlanSha,{readProgram,readTrustedIssuer,readCurrentScope,readPublicMandate,readRegisteredGeometry,readCurrentTenure,readQuotaUsage,readProgramUsage,quotaCatalogue,now=()=>Date.now()}={}){
 if(![readProgram,readTrustedIssuer,readCurrentScope,readPublicMandate,readRegisteredGeometry,readCurrentTenure,readQuotaUsage,readProgramUsage,now].every(f=>typeof f==='function')||quotaCatalogue?.proofSha!==expectedQuotaPlanSha||typeof quotaCatalogue.get!=='function'||typeof quotaCatalogue.classify!=='function')throw Error('trusted public housing owner source required');
 const noRights=(r,s,h)=>proof(r,s)&&r.homeId===h.homeId&&r.floorKey===h.floorKey&&r.exclusiveGroup===h.exclusiveGroup&&r.geometrySha===h.geometrySha&&r.currentRightsComplete===true&&r.nativeMarketListingExact===false&&['physical-unallocated-unverified-legal-use','preserve-existing-physical-registration'].includes(r.tenure)&&r.existingNativeRights===0&&r.existingTitleCount===0&&r.existingPopResidents===0&&r.formalPublicOccupancy===false&&r.activePaidRentalCount===0&&r.ambiguousRights===0&&r.birthReservations===0&&r.existingOccupantCount===0&&N(r.rightsRevision);
 return Object.freeze({
  async read({programId,scope,homeIds}={},authority){
   if(authority!==publicRentalProgramAuthority)return null;
   if(!S(programId)||!S(scope?.epochId)||![scope.epochAt,scope.worldVersion,scope.tick].every(N)||!uniq(homeIds,S)||homeIds.length>1000)return fail('invalid-read-scope');
   try{
    const initial=await readCurrentScope();if(!proof(initial,scope))return fail('current-world-scope-unverified');
    const record=await readProgram({programId,epochId:scope.epochId,epochAt:scope.epochAt});
    if(!record)return fail('no-developer-approved-public-rental-program-source');
    const {program:p,signature}=record;
    if(record.authorityVerified!==true||record.revoked!==false||!validProgram(p,expectedQuotaPlanSha)||p.programId!==programId||p.epochId!==scope.epochId||p.epochAt!==scope.epochAt||!H(record.approvalDigest)||typeof signature!=='string'||!/^[0-9a-f]{128}$/.test(signature)||record.approvalDigest!==await hash([p,signature]))return fail('public-rental-policy-approval-invalid');
    const t=now();if(!N(t)||t<p.issuedAt||t>=p.expiresAt)return fail('public-rental-policy-expired');
    const k=await readTrustedIssuer(p.issuerKeyId,'public-rental-program');if(k?.valid!==true||k.purpose!=='public-rental-program'||!k.publicKey||!await crypto.subtle.verify('Ed25519',k.publicKey,raw(signature),bytes(p)))return fail('public-rental-policy-signature-invalid');
    const occupancy=await readProgramUsage({programId,scope,approvalDigest:record.approvalDigest});
    if(!proof(occupancy,scope)||occupancy.programId!==programId||occupancy.allPriorAndCurrentUseVerified!==true||!N(occupancy.homesUsed)||!N(occupancy.peopleUsed)||occupancy.homesUsed>p.maxHomes||occupancy.peopleUsed>p.maxPeople||!N(occupancy.usageRevision)||!uniqueOccupied(occupancy))return fail('public-rental-program-usage-unverified');
    if(occupancy.homesUsed===p.maxHomes||occupancy.peopleUsed===p.maxPeople)return fail('public-rental-program-quota-exhausted');
    const offers=[],blocked=[],rows=new Map(p.allowed.map(h=>[h.homeId,h]));
    for(const homeId of homeIds.slice().sort()){
     const h=rows.get(homeId);if(!h){blocked.push({homeId,reason:'home-not-in-approved-public-rental-scope'});continue}
     if(occupancy.occupiedHomeIds.includes(homeId)){blocked.push({homeId,reason:'existing-paid-or-public-claim-preserved'});continue}
     const classify=quotaCatalogue.classify(homeId);
     if(!classify||classify.planSha!==p.quotaPlanSha||classify.district!==h.district||classify.kind!==h.settlementClass){blocked.push({homeId,reason:'current-approved-residential-quota-class-missing'});continue}
     const [mandate,g,r]=await Promise.all([readPublicMandate({scope,programId,homeId,mandateReference:h.mandateReference}),readRegisteredGeometry({scope,homeId}),readCurrentTenure({scope,homeId})]);
     if(!proof(mandate,scope)||mandate.kind!=='approved-public-paid-rental-mandate'||mandate.programId!==programId||mandate.approvalDigest!==record.approvalDigest||mandate.mandateReference!==h.mandateReference||mandate.homeId!==h.homeId||mandate.floorKey!==h.floorKey||mandate.exclusiveGroup!==h.exclusiveGroup||mandate.district!==h.district||mandate.geometrySha!==h.geometrySha||mandate.publicOwnerKey!==p.publicOwnerKey||mandate.actualPublicLegalControlVerified!==true||mandate.ownerConsentVerified!==true||mandate.allowPaidLease!==true||mandate.noExistingRightsChange!==true||mandate.currentMandateActive!==true||mandate.tariffReference!==p.tariffReference||mandate.rentAmount!==p.rentAmount||mandate.periodShifts!==p.periodShifts||mandate.currency!==p.currency||!N(mandate.consentRevision)){blocked.push({homeId,reason:'public-paid-rental-legal-control-or-tariff-not-verified'});continue}
     if(!proof(g,scope)||g.homeId!==h.homeId||g.floorKey!==h.floorKey||g.exclusiveGroup!==h.exclusiveGroup||g.district!==h.district||g.geometrySha!==h.geometrySha||g.verifiedBeds!==h.verifiedBeds||g.layoutRevision!==h.layoutRevision||g.independentLayoutVerified!==true||g.registeredPhysicalUnit!==true||g.currentGeometryVerified!==true||!Array.isArray(g.bedKeys)||canon(g.bedKeys.slice().sort())!==canon(h.bedKeys.slice().sort())){blocked.push({homeId,reason:'registered-current-physical-layout-unverified'});continue}
     if(!noRights(r,scope,h)){blocked.push({homeId,reason:'existing-or-ambiguous-right-preserved'});continue}
     const eligibility=[];
     for(const cohort of h.allowedCohorts)for(const size of h.allowedHouseholdSizes){const q=quotaCatalogue.get(h.district,h.settlementClass,cohort,size);if(!q||q.planSha!==p.quotaPlanSha||q.limit<1)continue;
      const usage=await readQuotaUsage({scope,district:h.district,settlementClass:h.settlementClass,cohort,householdSize:size,quotaPlanSha:p.quotaPlanSha});
      if(!proof(usage,scope)||usage.district!==h.district||usage.settlementClass!==h.settlementClass||usage.cohort!==cohort||usage.householdSize!==size||usage.quotaPlanSha!==p.quotaPlanSha||usage.allPublicOccupancyAndPaidRentalUsesVerified!==true||expectedQuotaPlanSha!==urbanQuotaPlanSha&&(usage.baseQuotaPlanSha!==urbanQuotaPlanSha||usage.allBaseAndExtensionUsesVerified!==true)||!N(usage.used)||!N(usage.revision)||usage.used>=q.limit||size>p.maxPeople-occupancy.peopleUsed)continue;
      eligibility.push({cohort,householdSize:size,limit:q.limit,used:usage.used,quotaRevision:usage.revision,sourceDigest:usage.sourceDigest});
     }
     if(!eligibility.length){blocked.push({homeId,reason:'no-verified-current-shared-quota-capacity'});continue}
     const offerId='public-rent:'+await hash([p.programId,p.policyRevision,h.homeId]),common={authorityVerified:true,...scope},rights={...common,sourceDigest:r.sourceDigest,homeId:h.homeId,floorKey:h.floorKey,exclusiveGroup:h.exclusiveGroup,layoutRevision:h.layoutRevision,geometrySha:h.geometrySha,verifiedBeds:h.verifiedBeds,tenure:'verified-public-rental-inventory',ambiguousRights:0,activeOtherLeaseCount:0,birthReservations:0,formalPublicOccupancyCount:0,existingTitleCount:0,existingOccupantCount:0,rightsRevision:r.rightsRevision,currentRightsComplete:true,floorRightsSnapshotDigest:r.sourceDigest,existingGroupLayoutMode:null,noCompetingClaim:true,occupiedBedKeys:[],publicRentalMandateVerified:true,publicMandateReference:h.mandateReference,publicOwnerKey:p.publicOwnerKey};
     // Validity in game-tick units comes only from the actual mandate, not
     // converted from real policy expiry.
     if(!N(mandate.offerValidUntilTick)||mandate.offerValidUntilTick<=scope.tick){blocked.push({homeId,reason:'public-offer-current-tick-validity-unverified'});continue}
     const consent={...common,sourceDigest:mandate.sourceDigest,offerId,offerRevision:p.policyRevision,homeId:h.homeId,exclusiveGroup:h.exclusiveGroup,providerKey:p.publicOwnerKey,district:h.district,legalOwnerAuthorityVerified:true,ownerConsentVerified:true,offerOpen:true,allowLease:true,consentRevision:mandate.consentRevision,validUntilTick:mandate.offerValidUntilTick,kind:'approved-public-rental-offer',publicMandateReference:h.mandateReference,tariffReference:p.tariffReference};
     const quote={...common,sourceDigest:record.approvalDigest,offerId,offerRevision:p.policyRevision,homeId:h.homeId,providerKey:p.publicOwnerKey,currency:p.currency,periodShifts:p.periodShifts,amount:p.rentAmount,validUntilTick:mandate.offerValidUntilTick,priceVerified:true,source:'verified-public-rent-tariff',tariffReference:p.tariffReference};
     const o={...common,offerId,kind:'public-authorized-lease',homeId:h.homeId,floorKey:h.floorKey,exclusiveGroup:h.exclusiveGroup,district:h.district,providerKey:p.publicOwnerKey,offerRevision:p.policyRevision,layoutMode:'whole-family',layoutRevision:h.layoutRevision,geometrySha:h.geometrySha,verifiedBeds:h.verifiedBeds,bedKeys:h.bedKeys,currentVerifiedGeometry:true,legalLayoutVerified:true,rights,consent,quote,quotaEligibility:eligibility,programId,approvalDigest:record.approvalDigest,programUsageRevision:occupancy.usageRevision,programRemainingHomes:p.maxHomes-occupancy.homesUsed,programRemainingPeople:p.maxPeople-occupancy.peopleUsed,authorizesWrite:false};
     offers.push({...o,sourceDigest:await hash(o)});
    }
    const final=await readCurrentScope();if(!proof(final,scope)||initial.sourceDigest!==final.sourceDigest||now()>=p.expiresAt)return fail('public-rental-source-snapshot-changed');
    return {status:'read-only-offers',offers,blocked,programId,approvedTariff:{amount:p.rentAmount,currency:p.currency,periodShifts:p.periodShifts,reference:p.tariffReference},writes:0,authorizesLease:false,authorizesDebit:false,authorizesMove:false,notReservations:true};
   }catch{return fail('public-rental-source-unavailable')}
  }
 });
}
// Original source remains pinned exactly to the original immutable quota.
export function createPublicRentalProgramReader(deps){return createPublicRentalProgramReaderForQuota(urbanQuotaPlanSha,deps)}
export const ruralPublicRentalProgramAuthority=Symbol('internal approved rural paid rental programme');
export function createRuralPublicRentalProgramReader(deps,authority){
 const c=deps?.quotaCatalogue;if(authority!==ruralPublicRentalProgramAuthority||!isVerifiedRuralInitialTenureQuotaCatalogue(c)||c.baseQuotaPlanSha!==urbanQuotaPlanSha||c.proofSha===urbanQuotaPlanSha)throw Error('independently signed rural quota classification required');
 // Same paid-offer checks, but the signed programme must explicitly pin the
 // distinct new quota classification digest. Existing old hash is not reused.
 return createPublicRentalProgramReaderForQuota(c.proofSha,deps);
}
function uniqueOccupied(x){return Array.isArray(x.occupiedHomeIds)&&x.occupiedHomeIds.every(S)&&new Set(x.occupiedHomeIds).size===x.occupiedHomeIds.length&&x.occupiedHomeIds.length===x.homesUsed}

// Bound review of a selected paid public offer to the real typed economic
// principal reader contract (#902). There is **no public paid lease writer**
// in settleHome; this is not a native-market command and cannot debit.
export const publicRentalApplicantAuthority=Symbol('internal public rental applicant proof only');
export function createPublicRentalApplicantReviewer({programReader,readFormalNpcPrincipal,readCurrentHousehold,readSettledIncome,readEligibilityPolicy}={}){
 if(typeof programReader?.read!=='function'||![readFormalNpcPrincipal,readCurrentHousehold,readSettledIncome,readEligibilityPolicy].every(f=>typeof f==='function'))throw Error('trusted public rental applicant sources required');
 return Object.freeze({
  async review({scope,programId,homeId,ordinal,requestId}={},authority){
   if(authority!==publicRentalApplicantAuthority)return null;if(!N(ordinal)||!S(requestId)||!S(programId)||!S(homeId)||!S(scope?.epochId)||![scope.epochAt,scope.worldVersion,scope.tick].every(N))return fail('applicant-scope-unverified');
   try{
    // Reread exact current signed listing and quota, not a browser quote.
    const offerRead=await programReader.read({scope,programId,homeIds:[homeId]},publicRentalProgramAuthority),o=offerRead?.offers?.[0];
    if(offerRead?.status!=='read-only-offers'||!o||o.authorizesWrite!==false)return fail('no-current-lawful-public-rental-offer');
    const principal=await readFormalNpcPrincipal({epochId:scope.epochId,epochAt:scope.epochAt,ordinal});
    if(principal?.ok!==true||principal.epochId!==scope.epochId||principal.epochAt!==scope.epochAt||principal.worldVersion!==scope.worldVersion||principal.ordinal!==ordinal||!S(principal.cid)||!N(principal.generation)||principal.generation<1||!S(principal.principalKey)||principal.principalKey!=='npc-economy:'+await hash([scope.epochId,scope.epochAt,principal.cid,principal.generation])||principal.nativeMarketAccount!==true||!N(principal.deposit)||!N(principal.actorRevision)||!H(principal.memberHash)||principal.current?.lifeState!=='active'||!N(principal.memberRevision)||!N(principal.actor?.homeRevision)||principal.current?.homeId!=null||principal.actor.homeTitle||principal.actor.lease?.until>scope.tick)return fail('typed-economic-account-or-current-right-unverified');
    const h=await readCurrentHousehold({scope,ordinal,cid:principal.cid,generation:principal.generation});
    if(!proof(h,scope)||h.actorKey!==principal.principalKey||h.householdId!==principal.current.household||!S(h.householdId)||!N(h.memberCount)||h.memberCount<1||h.memberCount>o.verifiedBeds||h.membersVerified!==true||h.voluntaryPaidRentalIntentVerified!==true||h.currentRightsComplete!==true||h.currentHousingRight!=='none'||h.noCurrentHousingConflict!==true||h.jurisdictionDistrict!==o.district||h.jurisdictionEligible!==true||!['first','append'].includes(h.cohort)||!N(h.rightsRevision))return fail('household-right-intent-or-jurisdiction-unverified');
    const cap=o.quotaEligibility.find(x=>x.cohort===h.cohort&&x.householdSize===h.memberCount);
    if(!cap||cap.used>=cap.limit||o.programRemainingHomes<1||o.programRemainingPeople<h.memberCount)return fail('shared-quota-capacity-unverified');
    const [income,policy]=await Promise.all([readSettledIncome({scope,householdId:h.householdId,periodShifts:o.quote.periodShifts}),readEligibilityPolicy({scope,programId})]);
    if(!proof(income,scope)||income.householdId!==h.householdId||income.source!=='settled-household-net-income'||income.completePeriod!==true||income.currency!=='联邦币'||income.periodShifts!==o.quote.periodShifts||!N(income.amount)||!proof(policy,scope)||policy.programId!==programId||policy.approvedIsolatedPlanningOnly!==true||!N(policy.maximumRentShareBps)||policy.maximumRentShareBps<1||policy.maximumRentShareBps>10000)return fail('verified-settled-income-or-approved-affordability-missing');
    if(principal.deposit<o.quote.amount||BigInt(o.quote.amount)*10000n>BigInt(income.amount)*BigInt(policy.maximumRentShareBps))return fail('public-rent-unaffordable');
    const payload={domain:'world63-public-paid-rental-applicant-review-v1',scope,requestId,programId,offerId:o.offerId,offerDigest:o.sourceDigest,approvalDigest:o.approvalDigest,ordinal,cid:principal.cid,generation:principal.generation,actorKey:principal.principalKey,actorRevision:principal.actorRevision,homeRevision:principal.actor.homeRevision,memberRevision:principal.memberRevision,memberHash:principal.memberHash,householdId:h.householdId,memberCount:h.memberCount,cohort:h.cohort,rightsRevision:h.rightsRevision,homeId:o.homeId,floorKey:o.floorKey,district:o.district,publicOwnerKey:o.providerKey,tariffReference:o.quote.tariffReference,amount:o.quote.amount,periodShifts:o.quote.periodShifts,currency:'联邦币',quotaRevision:cap.quotaRevision,programUsageRevision:o.programUsageRevision,proofDigests:[h.sourceDigest,income.sourceDigest,policy.sourceDigest,cap.sourceDigest]};
    return {status:'public-rental-owner-review-only',payload,proofDigest:await hash(payload),writes:0,authorizesLease:false,authorizesDebit:false,authorizesMove:false,requiresNewPublicPaidLeaseWriter:true,notNativeMarketCommand:true};
   }catch{return fail('public-rental-applicant-source-unavailable')}
  }
 });
}
