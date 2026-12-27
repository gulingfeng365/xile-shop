// Candidate internal one-home owner. Explicit initial tenancy begins at
// initialization under a signed paid public program; no historic payment,
// debt, title, bank activity, or physical move is manufactured.
import {urbanQuotaPlanSha} from './world63-residential-urban-quota.mjs';
import {isVerifiedRuralInitialTenureQuotaCatalogue} from './world63-rural-initial-tenure-quota.mjs';
import {publicRentalProgramAuthority} from './world63-public-rental-program-read.mjs';
export const ruralInitialTenureSeedAuthority=Symbol('internal explicit rural initial tenure owner');
const N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=256,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),K=new Set(['village','hamlet','dispersed']);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x),bytes=x=>new TextEncoder().encode(canonical(x)),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join('');
export const ruralInitialTenureSeedBytes=bytes;
const scopeValid=s=>S(s?.epochId)&&[s.epochAt,s.worldVersion,s.tick].every(N);
const same=(v,s)=>v?.epochId===s.epochId&&v.epochAt===s.epochAt&&v.worldVersion===s.worldVersion&&v.tick===s.tick;
const proof=(v,s)=>v?.authorityVerified===true&&same(v,s)&&H(v.sourceDigest);
const fail=code=>({ok:false,code,newRegistration:0,newTenancy:0,actualCharge:0,historicalRentPaid:0,historicalArrears:0,physicalMoveVerified:false});
const registrationFields=['domain','basis','approvalId','issuerKeyId','epochId','epochAt','issuedAt','expiresAt','homeId','door','floorKey','district','settlementClass','geometrySha','verifiedBeds'];
const seedFields=['domain','basis','approvalId','issuerKeyId','epochId','epochAt','issuedAt','expiresAt','homeId','door','district','settlementClass','geometrySha','quotaPlanSha','householdId','householdSourceDigest','memberCount','cohort','programId','programApprovalDigest','publicOwnerKey','tariffReference','rentAmount','periodShifts','currency','firstChargePolicy'];
const safeHome=p=>[p.homeId,p.door,p.district].every(S)&&/^road-\d+$/.test(p.door)&&p.homeId===p.door+'#101'&&K.has(p.settlementClass)&&H(p.geometrySha);
const memberOK=m=>N(m?.ordinal)&&m.ordinal>=1&&S(m.cid)&&N(m.generation)&&m.generation>=1&&N(m.revision)&&H(m.stateHash);
const noRights=(r,s,p)=>proof(r,s)&&r.homeId===p.homeId&&r.exclusiveGroup===p.door&&r.geometrySha===p.geometrySha&&r.currentRightsComplete===true&&r.nativeMarketListingExact===false&&['physical-unallocated-unverified-legal-use','preserve-existing-physical-registration'].includes(r.tenure)&&r.existingNativeRights===0&&r.existingPopResidents===0&&r.existingTitleCount===0&&r.formalPublicOccupancy===false&&r.activePaidRentalCount===0&&r.ambiguousRights===0&&r.birthReservations===0&&r.existingOccupantCount===0;
const get=(db,q,...a)=>db.prepare(q).bind(...a).first(),stmt=(db,q,...a)=>db.prepare(q).bind(...a);
export function createRuralInitialTenureSeedOwner({db,readCurrentScope,readTrustedIssuer,readPhysicalRegistrationApproval,readPhysicalGeometry,readCurrentTenure,readSeedApproval,readCurrentHousehold,now=()=>Date.now()}={}){
 if(!db?.prepare||!db?.batch||![readCurrentScope,readTrustedIssuer,readPhysicalRegistrationApproval,readPhysicalGeometry,readCurrentTenure,readSeedApproval,readCurrentHousehold,now].every(f=>typeof f==='function'))throw Error('trusted rural initial tenure owner sources required');
 async function verify(record,scope,purpose,fields){
  const p=record?.policy,signature=record?.signature;
  if(record?.authorityVerified!==true||record.revoked!==false||!exact(p,fields)||!S(p.approvalId)||!S(p.issuerKeyId)||p.epochId!==scope.epochId||p.epochAt!==scope.epochAt||!N(p.issuedAt)||!N(p.expiresAt)||p.expiresAt<=p.issuedAt||p.expiresAt-p.issuedAt>86400000||now()<p.issuedAt||now()>=p.expiresAt||typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature))return null;
  const digest=await hash([p,signature]);if(record.approvalDigest!==digest)return null;const issuer=await readTrustedIssuer(p.issuerKeyId,purpose);
  return issuer?.valid===true&&issuer.purpose===purpose&&issuer.publicKey&&await crypto.subtle.verify('Ed25519',issuer.publicKey,Uint8Array.from(signature.match(/../g).map(v=>parseInt(v,16))),bytes(p))?{p,digest}:null;
 }
 return Object.freeze({
 async registerPhysical({approvalId,scope}={},authority){
  if(authority!==ruralInitialTenureSeedAuthority)return null;if(!S(approvalId)||!scopeValid(scope))return fail('registration-scope-unverified');
  try{
   const current=await readCurrentScope();if(!proof(current,scope))return fail('world-scope-unverified');
   const v=await verify(await readPhysicalRegistrationApproval({approvalId,epochId:scope.epochId,epochAt:scope.epochAt}),scope,'rural-physical-registration',registrationFields);if(!v)return fail('no-explicit-rural-physical-registration-approval');const {p,digest}=v;
   if(p.domain!=='world63-rural-whole-home-physical-registration-v1'||p.basis!=='explicit-one-home-no-ownership-or-tenancy-granted'||p.approvalId!==approvalId||!safeHome(p)||p.floorKey!==p.door+':1'||!N(p.verifiedBeds)||p.verifiedBeds<1||p.verifiedBeds>128)return fail('registration-approval-invalid');
   const g=await readPhysicalGeometry({scope,homeId:p.homeId}),r=await readCurrentTenure({scope,homeId:p.homeId});
   if(!proof(g,scope)||g.homeId!==p.homeId||g.floorKey!==p.floorKey||g.exclusiveGroup!==p.door||g.district!==p.district||g.geometrySha!==p.geometrySha||g.verifiedBeds!==p.verifiedBeds||g.exclusiveScope!=='building'||g.currentGeometryVerified!==true||g.independentLayoutVerified!==true||!noRights(r,scope,p))return fail('geometry-or-current-rights-unverified');
   const existing=await get(db,'SELECT approval_digest FROM world63_rural_registered_unit_v1 WHERE epoch_id=? AND epoch_at=? AND home_id=?',scope.epochId,scope.epochAt,p.homeId);
   if(existing)return existing.approval_digest===digest?{ok:true,replayed:true,newRegistration:0,newTenancy:0,actualCharge:0,grantsLegalTitle:false}:fail('existing-registration-preserved');
   const final=await readCurrentScope();if(!proof(final,scope)||final.sourceDigest!==current.sourceDigest||now()>=p.expiresAt)return fail('registration-current-scope-changed');
   const result=await db.batch([stmt(db,'INSERT INTO world63_rural_registered_unit_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',scope.epochId,scope.epochAt,p.homeId,p.door,p.floorKey,p.district,p.settlementClass,p.geometrySha,g.sourceDigest,p.verifiedBeds,scope.worldVersion,digest,approvalId)]);
   if(!result[0]?.success||result[0].meta?.changes!==1)return fail('registration-not-committed');
   return {ok:true,replayed:false,newRegistration:1,newTenancy:0,actualCharge:0,grantsLegalTitle:false,grantsPublicControl:false,physicalMoveVerified:false};
  }catch{return fail('registration-cas-or-right-conflict')}
 },
 async activateInitialTenancy({approvalId,scope,quotaCatalogue,programReader}={},authority){
  if(authority!==ruralInitialTenureSeedAuthority)return null;if(!S(approvalId)||!scopeValid(scope)||!isVerifiedRuralInitialTenureQuotaCatalogue(quotaCatalogue)||typeof programReader?.read!=='function')return fail('new-rural-quota-and-owner-program-required');
  try{
   const current=await readCurrentScope();if(!proof(current,scope))return fail('world-scope-unverified');
   const v=await verify(await readSeedApproval({approvalId,epochId:scope.epochId,epochAt:scope.epochAt}),scope,'rural-initial-tenure-seed',seedFields);if(!v)return fail('no-explicit-initial-tenancy-approval');const {p,digest}=v;
   if(p.domain!=='world63-rural-initial-tenure-seed-v1'||p.basis!=='developer-authorized-one-public-paid-initial-tenancy-no-historic-rent'||p.approvalId!==approvalId||!safeHome(p)||p.quotaPlanSha!==quotaCatalogue.proofSha||!S(p.householdId)||!H(p.householdSourceDigest)||!N(p.memberCount)||p.memberCount<1||p.memberCount>4||!['first','append'].includes(p.cohort)||![p.programId,p.publicOwnerKey,p.tariffReference].every(S)||!H(p.programApprovalDigest)||!N(p.rentAmount)||p.rentAmount<1||!N(p.periodShifts)||p.periodShifts<1||scope.tick>Number.MAX_SAFE_INTEGER-p.periodShifts||p.currency!=='联邦币'||p.firstChargePolicy!=='after-first-full-period-no-historic-rent')return fail('initial-tenant-policy-invalid');
   const old=await get(db,'SELECT seed_approval_digest,contract_digest FROM world63_rural_initial_tenancy_v1 WHERE epoch_id=? AND epoch_at=? AND home_id=?',scope.epochId,scope.epochAt,p.homeId);
   if(old)return old.seed_approval_digest===digest?{ok:true,replayed:true,newRegistration:0,newTenancy:0,contractDigest:old.contract_digest,actualCharge:0,historicalRentPaid:0,historicalArrears:0,physicalMoveVerified:false}:fail('existing-tenancy-preserved');
   const listing=await programReader.read({programId:p.programId,scope,homeIds:[p.homeId]},publicRentalProgramAuthority),o=listing?.offers?.[0];
   if(listing?.status!=='read-only-offers'||listing.offers.length!==1||o.kind!=='public-authorized-lease'||o.homeId!==p.homeId||o.exclusiveGroup!==p.door||o.geometrySha!==p.geometrySha||o.district!==p.district||o.approvalDigest!==p.programApprovalDigest||o.providerKey!==p.publicOwnerKey||o.quote.tariffReference!==p.tariffReference||o.quote.amount!==p.rentAmount||o.quote.periodShifts!==p.periodShifts||o.quote.currency!==p.currency||o.authorizesWrite!==false)return fail('no-current-lawful-public-paid-offer');
   const cap=o.quotaEligibility.find(q=>q.cohort===p.cohort&&q.householdSize===p.memberCount);
   if(!cap||cap.used>=cap.limit||cap.limit!==quotaCatalogue.baseLimit||o.programRemainingHomes<1||o.programRemainingPeople<p.memberCount)return fail('current-shared-rural-quota-unavailable');
   const h=await readCurrentHousehold({scope,householdId:p.householdId});
   if(!proof(h,scope)||h.householdId!==p.householdId||h.householdSourceDigest!==p.householdSourceDigest||h.district!==p.district||h.cohort!==p.cohort||h.memberCount!==p.memberCount||h.membersVerified!==true||h.formallyEstablishedHousehold!==true||h.currentRightsComplete!==true||h.currentHousingRight!=='none'||h.noCurrentHousingConflict!==true||h.voluntaryPaidRentalIntentVerified!==true||h.initialDeferredFirstPaymentTermsAccepted!==true||!Array.isArray(h.members)||h.members.length!==p.memberCount||!h.members.every(memberOK)||new Set(h.members.map(m=>m.ordinal)).size!==p.memberCount||new Set(h.members.map(m=>m.cid)).size!==p.memberCount)return fail('current-established-household-or-voluntary-terms-unverified');
   const members=h.members.map(m=>({ordinal:m.ordinal,cid:m.cid,generation:m.generation,revision:m.revision,stateHash:m.stateHash})).sort((a,b)=>a.ordinal-b.ordinal);
   const contract={scope,seedApprovalDigest:digest,programApprovalDigest:p.programApprovalDigest,classificationDigest:p.quotaPlanSha,householdId:p.householdId,homeId:p.homeId,householdSourceDigest:p.householdSourceDigest,memberCount:p.memberCount,publicOwnerKey:p.publicOwnerKey,tariffReference:p.tariffReference,rentAmount:p.rentAmount,periodShifts:p.periodShifts,currency:p.currency,startTick:scope.tick,firstDueTick:scope.tick+p.periodShifts,initialTermUntilTick:scope.tick+p.periodShifts,historicalRentPaid:0,historicalPaymentReceipts:0,historicalArrears:0,initialCharge:0,physicalMoveVerified:false},contractDigest=await hash(contract);
   const final=await readCurrentScope();if(!proof(final,scope)||final.sourceDigest!==current.sourceDigest||now()>=p.expiresAt)return fail('initial-tenure-current-scope-changed');
   // Re-read the exact lawful paid offer after household inspection. No
   // prior quote or unauthorized historic charge acts as a write grant.
   const end=await programReader.read({programId:p.programId,scope,homeIds:[p.homeId]},publicRentalProgramAuthority);if(end?.offers?.length!==1||end.offers[0].sourceDigest!==o.sourceDigest)return fail('current-paid-offer-changed');
   const values=[scope.epochId,scope.epochAt,p.homeId,p.door,p.householdId,p.householdSourceDigest,p.memberCount,canonical(members),p.district,p.settlementClass,p.cohort,urbanQuotaPlanSha,p.quotaPlanSha,cap.limit,p.geometrySha,p.programId,p.programApprovalDigest,p.publicOwnerKey,p.tariffReference,p.rentAmount,p.periodShifts,p.currency,contract.startTick,contract.firstDueTick,contract.initialTermUntilTick,scope.worldVersion,0,0,0,0,approvalId,digest,contractDigest];
   const result=await db.batch([stmt(db,'INSERT INTO world63_rural_initial_tenancy_v1 VALUES('+values.map(()=>'?').join(',')+')',...values)]);
   if(!result[0]?.success||result[0].meta?.changes!==1)return fail('initial-tenancy-not-committed');
   return {ok:true,replayed:false,newRegistration:0,newTenancy:1,tenure:'initial-public-paid-tenancy',contractDigest,householdSize:p.memberCount,startTick:contract.startTick,firstDueTick:contract.firstDueTick,initialTermUntilTick:contract.initialTermUntilTick,actualCharge:0,historicalRentPaid:0,historicalPaymentReceipts:0,historicalArrears:0,grantsTitle:false,physicalMoveVerified:false,automaticDebitAuthorized:false};
  }catch{return fail('initial-tenancy-cas-or-right-conflict')}
 }
 });
}

// Internal read adapter for rent/rights owners; never returns a new offer.
// A seed is an initial term only; actual subsequent rent collection/renewal/
// expiry move is a different authorized owner. No retroactive ledger event.
export async function readRuralInitialTenancyClaim(db,{scope,homeId}={},authority){
 if(authority!==ruralInitialTenureSeedAuthority||!db?.prepare||!scopeValid(scope)||!S(homeId))return null;
 try{const r=await get(db,`SELECT t.home_id,t.household_id,t.member_count,t.start_tick,t.initial_term_until_tick,t.first_due_tick,t.rent_amount,t.period_shifts,t.currency,t.contract_digest,t.historical_rent_paid,t.historical_payment_receipts,t.historical_arrears,t.initial_charge,w.version world_version,json_extract(w.body,'$.tick') tick FROM society_world w JOIN world63_rural_initial_tenancy_v1 t ON t.epoch_id=? AND t.epoch_at=? AND t.home_id=? WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.tick')=? AND EXISTS(SELECT 1 FROM society_receipts e WHERE e.actor='' AND e.command='initial-national-world' AND e.delta=0 AND e.request_id=t.epoch_id AND e.world_ms=t.epoch_at AND e.version=(SELECT max(x.version) FROM society_receipts x WHERE x.actor='' AND x.command='initial-national-world' AND x.delta=0 AND x.request_id IN('national-initial-world.formal.v1','national-initial-world.formal.v2')))`,scope.epochId,scope.epochAt,homeId,scope.worldVersion,scope.tick);if(!r||r.historical_rent_paid||r.historical_payment_receipts||r.historical_arrears||r.initial_charge)return null;
 return {authorityVerified:true,...scope,sourceDigest:r.contract_digest,homeId:r.home_id,householdId:r.household_id,memberCount:r.member_count,tenure:scope.tick<r.initial_term_until_tick?'active-initial-public-tenancy':'initial-term-expired-review-required',startTick:r.start_tick,firstDueTick:r.first_due_tick,termUntilTick:r.initial_term_until_tick,rentAmount:r.rent_amount,periodShifts:r.period_shifts,currency:r.currency,historicalRentPaid:0,historicalPaymentReceipts:0,historicalArrears:0,actualInitialCharge:0,automaticDebitAuthorized:false,physicalMoveVerified:false};}catch{return null}
}
