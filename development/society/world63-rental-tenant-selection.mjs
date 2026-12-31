// Bounded, internal, read-only tenant queue matcher. No offer or lease is issued,
// no applicant is moved or charged. Existing legal rights and prices are immutable.
// All proof objects must come from owner-controlled verified source adapters.
// Current private/public legal sources are NOT supplied by this module.
import {homeMarketView,homeTerm} from './home-market.mjs';
import {apartment} from '../../site/city2d-atlas.js';
import catalogue from './housing-supply/housing-supply-catalogue.json' with {type:'json'};
export const rentalTenantSelectionAuthority=Symbol('private rental queue review only');
const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=256,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const same=(x,s)=>x?.epochId===s.epochId&&x.epochAt===s.epochAt&&x.worldVersion===s.worldVersion&&x.tick===s.tick;
const proof=(x,s)=>x?.authorityVerified===true&&same(x,s)&&H(x.sourceDigest);
const stable=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const refuse=reason=>({status:'blocked',reason,proposals:[],writes:0,authorizesLease:false,authorizesDebit:false,authorizesMove:false});
const unique=a=>Array.isArray(a)&&a.every(S)&&new Set(a).size===a.length;
const modes=new Set(['whole-family','independent-units','lawful-shared']);
const kinds=new Set(['original-native-market','private-consented-lease','public-authorized-lease']);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const rentCmp=(x,y)=>cmp(BigInt(x.quote.amount)*BigInt(y.quote.periodShifts),BigInt(y.quote.amount)*BigInt(x.quote.periodShifts));
// Existing native market only: verify catalogue address, original offer and
// denomination/term from original runtime including owner-projected typed rights.
function nativeOffer(o,quotes,marketState){
 const i=o.marketUnit;if(!N(i)||i>=1890)return false;const city=Math.floor(i/30),listed=catalogue.cities[city]?.listings.find(x=>x[0]===i);
 let home;try{home=apartment(i)}catch{return false}
 const f=marketState.firms[city*12+9];
 return !!listed&&home?.id==='road-'+listed[1]&&o.homeId===home.id+'#'+listed[2]+'01'&&o.floorKey===home.id+':'+listed[2]&&o.providerKey==='firm:'+String(city*12+9)&&f?.open===true&&!f.sealed&&quotes.get(i)===o.quote.amount&&o.quote.periodShifts===homeTerm&&o.quote.source==='original-home-market'&&o.rights.tenure==='native-market-quote-possible'&&o.rights.existingTitleCount===0&&o.consent.kind==='original-market-provider-offer';
}
function validateOffer(o,s,quotes,marketState){
 if(!proof(o,s)||!S(o.offerId)||!kinds.has(o.kind)||!S(o.homeId)||!S(o.floorKey)||!S(o.exclusiveGroup)||!S(o.district)||!S(o.providerKey)||!N(o.offerRevision)||!modes.has(o.layoutMode)||!N(o.layoutRevision)||!H(o.geometrySha)||!N(o.verifiedBeds)||o.verifiedBeds<1||!unique(o.bedKeys)||o.bedKeys.length!==o.verifiedBeds||o.currentVerifiedGeometry!==true||o.legalLayoutVerified!==true)return 'offer-geometry-unverified';
 const r=o.rights,c=o.consent,q=o.quote;
 if(!proof(r,s)||r.homeId!==o.homeId||r.floorKey!==o.floorKey||r.exclusiveGroup!==o.exclusiveGroup||r.layoutRevision!==o.layoutRevision||r.geometrySha!==o.geometrySha||r.verifiedBeds!==o.verifiedBeds||r.ambiguousRights!==0||r.activeOtherLeaseCount!==0||r.birthReservations!==0||r.formalPublicOccupancyCount!==0||r.existingTitleCount>1||!N(r.existingTitleCount)||!N(r.existingOccupantCount)||!N(r.rightsRevision)||r.currentRightsComplete!==true||!H(r.floorRightsSnapshotDigest)||!(r.existingGroupLayoutMode===null||modes.has(r.existingGroupLayoutMode)&&r.existingGroupLayoutMode===o.layoutMode)||r.noCompetingClaim!==true||!unique(r.occupiedBedKeys)||r.occupiedBedKeys.some(b=>o.bedKeys.includes(b)))return 'existing-or-ambiguous-housing-right';
 if(!proof(c,s)||c.offerId!==o.offerId||c.offerRevision!==o.offerRevision||c.homeId!==o.homeId||c.exclusiveGroup!==o.exclusiveGroup||c.providerKey!==o.providerKey||c.district!==o.district||c.legalOwnerAuthorityVerified!==true||c.ownerConsentVerified!==true||c.offerOpen!==true||c.allowLease!==true||!N(c.consentRevision)||!N(c.validUntilTick)||c.validUntilTick<=s.tick)return 'owner-consent-unverified';
 if(!proof(q,s)||q.offerId!==o.offerId||q.offerRevision!==o.offerRevision||q.homeId!==o.homeId||q.providerKey!==o.providerKey||q.currency!=='联邦币'||!N(q.periodShifts)||q.periodShifts<1||!N(q.amount)||q.amount===0||!N(q.validUntilTick)||q.validUntilTick<=s.tick||q.priceVerified!==true)return 'actual-quote-unverified';
 if(o.layoutMode==='lawful-shared'){
  if(r.legalCoTenancyVerified!==true||c.allowCoTenancy!==true||o.independentBedAllocationVerified!==true||!N(r.sharedBedCapacity)||r.existingOccupantCount!==r.occupiedBedKeys.length||r.sharedBedCapacity<r.occupiedBedKeys.length+o.bedKeys.length)return 'shared-tenancy-unverified';
 }else if(r.existingOccupantCount!==0||r.occupiedBedKeys.length!==0)return 'existing-occupant-protected';
 if(o.kind==='original-native-market'){if(o.layoutMode!=='whole-family'||!nativeOffer(o,quotes,marketState))return 'original-market-offer-mismatch'}
 else if(o.kind==='private-consented-lease'){
  // This never treats the mere presence of a title as a rental offer.
  if(r.tenure!=='preserve-existing-title'||r.existingTitleCount!==1||!S(r.titleOwnerKey)||r.titleOwnerKey!==o.providerKey||r.titleVerified!==true||c.kind!=='verified-private-title-holder-offer'||c.ownerTitleReference!==r.titleReference||!S(r.titleReference)||q.source!=='registered-private-signed-offer'||!H(q.signedOfferDigest)||c.signedOfferDigest!==q.signedOfferDigest)return 'private-title-consent-or-quote-unverified';
 }else{
  // Public occupancy/free allocation isn't paid rental; only an actual
  // public authority mandate plus approved current tariff can enter.
  if(r.tenure!=='verified-public-rental-inventory'||r.publicRentalMandateVerified!==true||!S(r.publicMandateReference)||r.publicOwnerKey!==o.providerKey||c.kind!=='approved-public-rental-offer'||c.publicMandateReference!==r.publicMandateReference||q.source!=='verified-public-rent-tariff'||!S(q.tariffReference)||c.tariffReference!==q.tariffReference)return 'public-rental-mandate-or-tariff-unverified';
 }
 return null;
}
function validApplicant(a,s){
 return proof(a,s)&&S(a.householdId)&&S(a.requestId)&&S(a.actorKey)&&N(a.memberCount)&&a.memberCount>0&&a.memberCount<=128&&a.membersVerified===true&&a.intent==='rent'&&a.voluntaryChoiceVerified===true&&a.currentRight==='none'&&a.currentRightsComplete===true&&a.noHousingConflict===true&&N(a.queueReceiptTick)&&a.queueReceiptTick<=s.tick&&H(a.queueReceiptDigest)&&N(a.rightsRevision)&&unique(a.allowedDistricts)&&a.allowedDistricts.length>0&&unique(a.acceptedOfferKinds)&&a.acceptedOfferKinds.length>0&&a.acceptedOfferKinds.every(k=>kinds.has(k))&&typeof a.allowCoTenancy==='boolean';
}
function fit(a,o,s,policy){
 if(!a.allowedDistricts.includes(o.district)||!a.acceptedOfferKinds.includes(o.kind)||a.memberCount>o.verifiedBeds||(o.layoutMode==='lawful-shared'&&!a.allowCoTenancy))return false;
 const i=a.income,b=a.balance,j=a.jurisdiction;
 if(!proof(i,s)||i.householdId!==a.householdId||i.source!=='settled-household-net-income'||i.currency!=='联邦币'||i.completePeriod!==true||i.periodShifts!==o.quote.periodShifts||!N(i.amount)||!proof(b,s)||b.actorKey!==a.actorKey||b.currency!=='联邦币'||b.actualAccountVerified!==true||!N(b.availableBalance)||!N(b.accountRevision)||b.availableBalance<o.quote.amount||!proof(j,s)||j.householdId!==a.householdId||j.verifiedEligible!==true||!Array.isArray(j.districts)||!j.districts.includes(o.district))return false;
 return BigInt(o.quote.amount)*10000n<=BigInt(i.amount)*BigInt(policy.maximumRentShareBps);
}
export async function selectRentalTenants({scope,marketSnapshot,state,policy,offers,applicants}={},authority){
 if(authority!==rentalTenantSelectionAuthority)return null;
 if(!scope||!S(scope.epochId)||![scope.epochAt,scope.worldVersion,scope.tick].every(N)||!proof(policy,scope)||policy.isolatedPlanningOnly!==true||!N(policy.maximumRentShareBps)||policy.maximumRentShareBps===0||policy.maximumRentShareBps>10000||policy.queueRule!=='verified-request-time-then-id'||!proof(marketSnapshot,scope)||marketSnapshot.completeNativeAndTypedRights!==true||state?.tick!==scope.tick||!state?.people||!state?.firms||!Array.isArray(offers)||!Array.isArray(applicants)||offers.length>1000||applicants.length>1000)return refuse('verified-scope-policy-or-market-snapshot-required');
 if(new Set(offers.map(o=>o?.offerId)).size!==offers.length||new Set(applicants.map(a=>a?.householdId)).size!==applicants.length||new Set(applicants.map(a=>a?.actorKey)).size!==applicants.length||new Set(applicants.map(a=>a?.requestId)).size!==applicants.length)return refuse('duplicate-offer-or-applicant');
 let quotes;try{const market=homeMarketView(state,Symbol('read-only-no-person'));if(market.term!==homeTerm)return refuse('original-market-term-mismatch');quotes=new Map(market.quotes.map(r=>[r[0],r[1]]))}catch{return refuse('original-market-rights-conflict')}
 const valid=[],rejectedOffers=[],groups=new Map();
 for(const o of offers){const reason=validateOffer(o,scope,quotes,state);if(reason){rejectedOffers.push({offerId:o?.offerId??null,reason});continue}valid.push(o);const g=groups.get(o.exclusiveGroup)??[];g.push(o);groups.set(o.exclusiveGroup,g)}
 // Refuse inconsistent physical alternatives in a group. Different layout
 // alternatives may coexist as *offers* but never as simultaneously selected
 // rights. Same layout revision and geometry anchor required.
 const bad=new Set();
 for(const [k,list] of groups){const b=list[0];if(list.some(o=>o.geometrySha!==b.geometrySha||o.floorKey!==b.floorKey||o.layoutRevision!==b.layoutRevision||o.district!==b.district||o.rights.floorRightsSnapshotDigest!==b.rights.floorRightsSnapshotDigest||o.rights.existingGroupLayoutMode!==b.rights.existingGroupLayoutMode))bad.add(k)}
 // Prevent aliasing the same actual floor behind different group IDs.
 const sharedHomes=new Map();for(const o of valid)if(o.layoutMode==='lawful-shared'){const prev=sharedHomes.get(o.homeId);if(prev&&(prev.exclusiveGroup!==o.exclusiveGroup||prev.rights.sharedBedCapacity!==o.rights.sharedBedCapacity||stable(prev.rights.occupiedBedKeys.slice().sort())!==stable(o.rights.occupiedBedKeys.slice().sort()))){bad.add(prev.exclusiveGroup);bad.add(o.exclusiveGroup)}else sharedHomes.set(o.homeId,o)}
 const floorGroups=new Map();for(const o of valid){const prev=floorGroups.get(o.floorKey);if(prev&&prev!==o.exclusiveGroup){bad.add(prev);bad.add(o.exclusiveGroup)}else floorGroups.set(o.floorKey,o.exclusiveGroup)}
 const choices=valid.filter(o=>!bad.has(o.exclusiveGroup));for(const o of valid)if(bad.has(o.exclusiveGroup))rejectedOffers.push({offerId:o.offerId,reason:'conflicting-exclusive-layout-scope'});
 const selected=[],unmatched=[],usedOffers=new Set(),usedGroups=new Map(),usedBeds=new Set(),usedHomes=new Set(),usedSharedBeds=new Map();
 const sorted=applicants.slice().sort((a,b)=>(N(a?.queueReceiptTick)?a.queueReceiptTick:Number.MAX_SAFE_INTEGER)-(N(b?.queueReceiptTick)?b.queueReceiptTick:Number.MAX_SAFE_INTEGER)||cmp(String(a?.requestId),String(b?.requestId)));
 for(const a of sorted){
  if(!validApplicant(a,scope)){unmatched.push({householdId:a?.householdId??null,reason:'applicant-right-intent-or-queue-unverified'});continue}
  const possible=choices.filter(o=>{if(usedOffers.has(o.offerId)||!fit(a,o,scope,policy)||o.bedKeys.some(k=>usedBeds.has(k)))return false;const mode=usedGroups.get(o.exclusiveGroup);if(mode&&(mode!==o.layoutMode||mode==='whole-family'))return false;if(o.layoutMode!=='lawful-shared'&&usedHomes.has(o.homeId))return false;if(o.layoutMode==='lawful-shared'&&(usedSharedBeds.get(o.homeId)??0)+o.rights.occupiedBedKeys.length+o.bedKeys.length>o.rights.sharedBedCapacity)return false;return true}).sort((x,y)=>(x.verifiedBeds-a.memberCount)-(y.verifiedBeds-a.memberCount)||rentCmp(x,y)||cmp(x.offerId,y.offerId));
  if(!possible.length){unmatched.push({householdId:a.householdId,reason:'no-unconflicted-affordable-lawful-offer'});continue}
  const o=possible[0];usedOffers.add(o.offerId);usedGroups.set(o.exclusiveGroup,o.layoutMode);usedHomes.add(o.homeId);if(o.layoutMode==='lawful-shared')usedSharedBeds.set(o.homeId,(usedSharedBeds.get(o.homeId)??0)+o.bedKeys.length);for(const b of o.bedKeys)usedBeds.add(b);
  const payload={domain:'world63-tenant-selection-proposal-v1',scope,requestId:a.requestId,householdId:a.householdId,actorKey:a.actorKey,memberCount:a.memberCount,queueReceiptDigest:a.queueReceiptDigest,offerId:o.offerId,offerRevision:o.offerRevision,kind:o.kind,homeId:o.homeId,floorKey:o.floorKey,exclusiveGroup:o.exclusiveGroup,layoutMode:o.layoutMode,layoutRevision:o.layoutRevision,district:o.district,providerKey:o.providerKey,bedKeys:o.bedKeys,verifiedBeds:o.verifiedBeds,amount:o.quote.amount,periodShifts:o.quote.periodShifts,currency:'联邦币',rightsRevision:o.rights.rightsRevision,applicantRightsRevision:a.rightsRevision,accountRevision:a.balance.accountRevision,consentRevision:o.consent.consentRevision,proofDigests:[a.sourceDigest,a.income.sourceDigest,a.balance.sourceDigest,a.jurisdiction.sourceDigest,o.sourceDigest,o.rights.sourceDigest,o.consent.sourceDigest,o.quote.sourceDigest,policy.sourceDigest,marketSnapshot.sourceDigest]};
  selected.push({payload,proposalDigest:await hash(payload),status:'review-only',authorizesLease:false,authorizesDebit:false,authorizesMove:false});
 }
 return {status:'review-only',scope,proposals:selected,unmatched,rejectedOffers,writes:0,authorizesLease:false,authorizesDebit:false,authorizesMove:false,notReservations:true};
}
