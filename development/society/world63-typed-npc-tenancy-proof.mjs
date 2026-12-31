// Independent typed-economic-principal tenancy checkout proof adapter.
// Internal owner-only, no POST/DB/write and no temporary insertion of generated NPCs into people.
// An actual transaction owner must bind and consume this proposal with its own atomic ledger,
// legal tenancy/occupancy CAS, provider settlement and idempotent request receipt.
import {homeInventory,homeMarketView,homeTerm,homeQuote,settleHome} from './home-market.mjs';
import {apartment} from '../../site/city2d-atlas.js';
import catalogue from './housing-supply/housing-supply-catalogue.json' with {type:'json'};
export const typedNpcTenancyAuthority=Symbol('isolated verified typed NPC tenancy planning');
const N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),S=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const scopeValid=s=>S(s?.epochId)&&N(s.epochAt)&&N(s.worldVersion)&&N(s.tick);
const scopeEq=(a,b)=>a&&b&&a.epochId===b.epochId&&a.epochAt===b.epochAt&&a.worldVersion===b.worldVersion&&a.tick===b.tick;
const verified=(a,b)=>a?.authorityVerified===true&&scopeEq(a,b);
const blocked=(reason)=>({status:'blocked',reason,writes:0,authorizesLease:false,authorizesDebit:false,authorizesMove:false});
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}'):JSON.stringify(x);
const scopeHash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canon(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const subject=(a,b)=>a?.cid===b?.cid&&a?.generation===b?.generation;
const homeMatch=(a,b)=>a?.homeId===b?.homeId&&a?.floorKey===b?.floorKey&&a?.district===b?.district;
export async function prepareTypedNpcTenancy({scope,requestId,state,principal,household,unit,tenureSnapshot,rights,consent,marketOccupancy,income,policy}={},authority){
 if(authority!==typedNpcTenancyAuthority)return null;
 if(!scopeValid(scope)||!S(requestId)||state?.tick!==scope.tick||!state?.people||!state?.firms)return blocked('world-or-request-unverified');
 if(!verified(principal,scope)||principal.kind!=='generated-npc'||!S(principal.cid)||!N(principal.generation)||principal.generation<1||!S(principal.principalKey)||!/^npc-economy:[a-f0-9]{64}$/.test(principal.principalKey)||!N(principal.actorRevision)||!N(principal.homeRevision)||principal.homeRevision===Number.MAX_SAFE_INTEGER||!N(principal.memberRevision)||!N(principal.currentDeposit)||principal.actorRevision===Number.MAX_SAFE_INTEGER||principal.currency!=='联邦币'||principal.lifecycleVerified!==true||principal.autonomousSyntheticAuthorized!==true||!H(principal.sourceDigest))return blocked('typed-economic-actor-unverified');
 if(!verified(household,scope)||!subject(household,principal)||!S(household.householdId)||!H(household.sourceDigest)||household.membersVerified!==true||!N(household.memberCount)||household.memberCount<1||household.tenureIntent!=='rent'||!S(household.district)||household.noCurrentHousingConflict!==true)return blocked('household-rental-intent-or-identity-unverified');
 if(!verified(rights,scope)||!subject(rights,principal)||rights.householdId!==household.householdId||rights.currentHolding!=='none'||rights.memberRightsComplete!==true||rights.coTenancyConflicts!==0||!N(rights.rightsRevision)||!H(rights.sourceDigest))return blocked('preserve-existing-household-rights');
 if(!verified(unit,scope)||!S(unit.homeId)||!S(unit.floorKey)||!S(unit.district)||!H(unit.geometrySha)||unit.nativeMarketListingExact!==true||unit.legalExclusiveLayoutVerified!==true||!N(unit.marketUnit)||unit.marketUnit>=1890||!N(unit.verifiedBeds)||unit.verifiedBeds<household.memberCount||unit.exclusiveScope!=='floor')return blocked('legal-unit-or-bed-capacity-unverified');
 if(!verified(tenureSnapshot,scope)||!H(tenureSnapshot.shardDigest)||tenureSnapshot.authorizesWrite!==false||!Array.isArray(tenureSnapshot.items)||tenureSnapshot.items.length>1000)return blocked('tenure-snapshot-unverified');
 if(tenureSnapshot.shardDigest!==await scopeHash({epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,tick:scope.tick,items:tenureSnapshot.items}))return blocked('tenure-snapshot-digest-mismatch');
 const expectedKey='npc-economy:'+await hash([scope.epochId,scope.epochAt,principal.cid,principal.generation]);
 if(principal.principalKey!==expectedKey)return blocked('typed-economic-principal-key-mismatch');
 const x=tenureSnapshot.items.filter(y=>y.homeId===unit.homeId);
 if(x.length!==1||!homeMatch(x[0],unit)||x[0].exclusiveScope!==unit.exclusiveScope||x[0].geometrySha!==unit.geometrySha||x[0].verifiedBeds!==unit.verifiedBeds||x[0].tenure!=='native-market-quote-possible'||x[0].privateRentOrPurchaseNeedsOriginalTransaction!==true||x[0].existingNativeRights!==0||x[0].existingPopResidents!==0||x[0].formalPublicOccupancy!==false||x[0].authorizesWrite!==false)return blocked('unit-has-protected-or-ambiguous-right');
 const city=Math.floor(unit.marketUnit/30),listing=catalogue.cities[city]?.listings.find(r=>r[0]===unit.marketUnit);
 let actual;try{actual=apartment(unit.marketUnit)}catch{return blocked('original-market-address-mismatch')}
 if(!listing||actual?.id!=='road-'+listing[1]||actual.city!==city||unit.homeId!==actual.id+'#'+listing[2]+'01'||unit.floorKey!==actual.id+':'+listing[2])return blocked('original-market-address-mismatch');
 if(!verified(consent,scope)||!homeMatch(consent,unit)||consent.kind!=='original-market-provider-offer'||consent.providerId!==city*12+9||!N(consent.providerRevision)||consent.providerRevision===Number.MAX_SAFE_INTEGER||!H(consent.sourceDigest)||consent.ownerAuthorityVerified!==true||consent.offerOpen!==true||consent.ownerConsentVerified!==true||consent.tenantJurisdictionVerified!==true||consent.householdDistrict!==household.district||consent.allowLease!==true)return blocked('landlord-consent-or-jurisdiction-unverified');
 const provider=state.firms[consent.providerId];
 if(!provider?.open||provider.sealed||!N(provider.cash))return blocked('original-provider-unavailable');
 // The old market knows only its native titles/leases. A typed tenant
 // cannot be offered a unit unless a complete same-scope typed occupancy
 // ledger check rules out both its own and other typed leases.
 if(!verified(marketOccupancy,scope)||marketOccupancy.completeCurrentMarketRights!==true||!H(marketOccupancy.sourceDigest)||!N(marketOccupancy.revision)||!Array.isArray(marketOccupancy.activeTypedLeases)||marketOccupancy.activeTypedLeases.length>1890)return blocked('typed-market-occupancy-unverified');
 const units=new Set(),keys=new Set();
 // Build an ephemeral projection solely for the original market read and
 // settleHome calculation. No native person, login, title or bank record
 // is created or persisted by this adapter.
 const projected={...state,people:{...state.people},firms:{...state.firms}};
 for(const l of marketOccupancy.activeTypedLeases){
  if(!S(l?.cid)||!N(l.generation)||l.generation<1||!N(l.actorRevision)||!N(l.homeRevision)||!N(l.marketUnit)||l.marketUnit>=1890||!N(l.untilTick)||l.untilTick<=scope.tick||l.principalKey!=='npc-economy:'+await hash([scope.epochId,scope.epochAt,l.cid,l.generation])||keys.has(l.principalKey)||units.has(l.marketUnit)||Object.hasOwn(projected.people,l.principalKey))return blocked('typed-market-occupancy-conflict');
  if(l.principalKey===principal.principalKey||l.marketUnit===unit.marketUnit)return blocked('typed-tenancy-already-occupies-unit-or-household');
  keys.add(l.principalKey);units.add(l.marketUnit);projected.people[l.principalKey]={homeRevision:l.homeRevision,lease:{unit:l.marketUnit,until:l.untilTick}};
 }
 if(Object.hasOwn(projected.people,principal.principalKey))return blocked('typed-native-key-conflict');
 projected.people[principal.principalKey]={homeRevision:principal.homeRevision};
 projected.firms[consent.providerId]={...provider};
 let quote,base,leaseResult,bankDelta;
 try{const {demand}=homeInventory(projected);
 const preview=homeMarketView(projected,principal.principalKey);base=preview.quotes.find(q=>q[0]===unit.marketUnit);quote=homeQuote(unit.marketUnit,demand);
 if(preview.term!==homeTerm||!base||base[1]!==quote.rent||!N(quote.rent)||quote.rent===0)return blocked('no-current-original-market-offer');
 const [delta]=settleHome(projected,principal.principalKey,{type:'homeMarket',op:'rent',unit:unit.marketUnit,revision:principal.homeRevision,price:quote.rent});
 leaseResult=projected.people[principal.principalKey].lease;bankDelta=delta;
 if(delta!==-quote.rent||projected.firms[consent.providerId].cash!==provider.cash+quote.rent||projected.people[principal.principalKey].homeRevision!==principal.homeRevision+1||leaseResult.home!==unit.homeId||leaseResult.until!==scope.tick+homeTerm)return blocked('original-settlement-proof-mismatch');
 }catch{return blocked('original-market-conflict')}
 if(!verified(income,scope)||!subject(income,principal)||income.householdId!==household.householdId||income.source!=='settled-household-net-income'||income.completePeriod!==true||income.periodShifts!==homeTerm||income.currency!=='联邦币'||!N(income.amount)||!H(income.sourceDigest))return blocked('settled-income-unverified');
 if(!verified(policy,scope)||policy.approvedForIsolatedSyntheticOnly!==true||!N(policy.maximumRentShareBps)||policy.maximumRentShareBps>10000||policy.maximumRentShareBps===0||!H(policy.sourceDigest))return blocked('affordability-policy-unapproved');
 if(BigInt(quote.rent)*10000n>BigInt(income.amount)*BigInt(policy.maximumRentShareBps))return blocked('rent-exceeds-approved-planning-affordability');
 if(principal.currentDeposit<quote.rent)return blocked('insufficient-verified-available-balance');
 const payload={domain:'world63-typed-npc-tenancy-checkout-proof-v1',requestId,epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,tick:scope.tick,cid:principal.cid,generation:principal.generation,actorKey:principal.principalKey,memberRevision:principal.memberRevision,accountRevision:principal.actorRevision,homeRevision:principal.homeRevision,householdId:household.householdId,memberCount:household.memberCount,householdDistrict:household.district,homeId:unit.homeId,floorKey:unit.floorKey,district:unit.district,geometrySha:unit.geometrySha,verifiedBeds:unit.verifiedBeds,marketUnit:unit.marketUnit,providerId:consent.providerId,providerRevision:consent.providerRevision,rightsRevision:rights.rightsRevision,marketOccupancyRevision:marketOccupancy.revision,availableBalance:principal.currentDeposit,providerBalance:provider.cash,quotedRent:quote.rent,originalBankDelta:bankDelta,originalLease:leaseResult,originalActorRevisionAfter:principal.actorRevision+1,originalHomeRevisionAfter:principal.homeRevision+1,currency:'联邦币',termShifts:homeTerm,untilTick:scope.tick+homeTerm,maximumRentShareBps:policy.maximumRentShareBps,proofDigests:[principal.sourceDigest,household.sourceDigest,rights.sourceDigest,tenureSnapshot.shardDigest,consent.sourceDigest,marketOccupancy.sourceDigest,income.sourceDigest,policy.sourceDigest]};
 if(!N(payload.worldVersion+1)||!N(payload.untilTick)||!N(payload.providerBalance+payload.quotedRent))return blocked('amount-or-term-out-of-range');
 return {status:'ready-for-isolated-atomic-writer-review',payload,proofDigest:await hash(payload),writes:0,authorizesLease:false,authorizesDebit:false,authorizesMove:false,requiresAtomicWriter:true};
}
export async function revalidateTypedNpcTenancy(previous,current,authority){
 if(authority!==typedNpcTenancyAuthority||previous?.status!=='ready-for-isolated-atomic-writer-review'||!H(previous.proofDigest)||previous.proofDigest!==await hash(previous.payload))return blocked('invalid-checkout-proof');
 const fresh=await prepareTypedNpcTenancy(current,authority);
 if(fresh.status!=='ready-for-isolated-atomic-writer-review')return fresh;
 if(fresh.proofDigest!==previous.proofDigest)return blocked('checkout-proof-stale-or-rebound');
 return fresh;
}
// Verify a completed atomic receipt only; cannot manufacture a receipt or
// invoke a ledger. Caller must fetch this from the actual owner store.
export async function verifyTypedNpcTenancyReceipt(prepared,receipt,authority){
 if(authority!==typedNpcTenancyAuthority||prepared?.status!=='ready-for-isolated-atomic-writer-review'||!H(prepared.proofDigest)||prepared.proofDigest!==await hash(prepared.payload)||receipt?.authorityVerified!==true||receipt.atomicCommitted!==true||!S(receipt.receiptId))return null;
 const p=prepared.payload,r=receipt;
 if(r.requestId!==p.requestId||r.proofDigest!==prepared.proofDigest||r.epochId!==p.epochId||r.epochAt!==p.epochAt||r.worldVersion!==p.worldVersion||r.tick!==p.tick||r.cid!==p.cid||r.generation!==p.generation||r.actorKey!==p.actorKey||r.householdId!==p.householdId||r.homeId!==p.homeId||r.floorKey!==p.floorKey||r.providerId!==p.providerId||r.marketUnit!==p.marketUnit||r.currency!==p.currency||r.untilTick!==p.untilTick||r.actorDebit!==p.quotedRent||r.providerCredit!==p.quotedRent||r.actorBalanceBefore!==p.availableBalance||r.actorBalanceAfter!==p.availableBalance-p.quotedRent||r.providerBalanceBefore!==p.providerBalance||r.providerBalanceAfter!==p.providerBalance+p.quotedRent||r.providerRevisionBefore!==p.providerRevision||r.providerRevisionAfter!==p.worldVersion+1||r.worldVersionAfter!==p.worldVersion+1||r.homeRevisionBefore!==p.homeRevision||r.homeRevisionAfter!==p.originalHomeRevisionAfter||r.memberRevisionBefore!==p.memberRevision||r.memberRevisionAfter!==p.memberRevision||r.accountRevisionBefore!==p.accountRevision||r.accountRevisionAfter!==p.accountRevision+1||r.principalLeaseCount!==1||r.unitLeaseCount!==1||r.ledgerReceiptCount!==1||r.membershipUnchanged!==true||r.existingPlayerRightsUnchanged!==true||r.titleCountChanged!==0||r.leaseDigest!==await hash(p.originalLease))return null;
 return {verified:true,receiptId:r.receiptId,requestId:p.requestId,proofDigest:prepared.proofDigest,leaseCount:1,debit:p.quotedRent,providerCredit:p.quotedRent,currency:p.currency,writes:0,authorizesMove:false};
}
