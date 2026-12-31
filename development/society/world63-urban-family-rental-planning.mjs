// Independent candidate eligibility/affordability; cannot issue a right,
// allocate a dwelling, sign a lease, change a balance, or move a resident.
import {chooseExclusiveHousingGeometry,urbanFamilyGeometryAuthority as G} from '../../site/city2d-urban-family-interiors.js';
import {rentalHouseholdFit,urbanRentalAuthority as R} from './world63-urban-rental-stock.mjs';
export const urbanFamilyRentalPlanningAuthority=Symbol('candidate family rental planning only');
const N=n=>Number.isSafeInteger(n)&&n>=0,rightsKinds=new Set(['active-lease','title','public-occupancy','none']);
const oldFloorClear=(p,k)=>p?.authorityVerified===true&&p.legacyFloorKey===k&&p.currentPhysicalTopologyVerified===true&&['oldFloorHoldings','oldDoorAmbiguousHoldings','oldEditorLayouts','oldRegisteredFloor','oldSaveReferences'].every(x=>p[x]===0);
export function familyRentalCandidate({layout,choice,household,currentRight,marketUnit,verifiedIncome,verifiedQuote,lawfulSharing}={},authority){if(authority!==urbanFamilyRentalPlanningAuthority||!layout||!choice)return null;const picked=chooseExclusiveHousingGeometry(layout,choice,G);if(!picked)return null;
 const householdSize=household?.authorityVerified===true&&N(household.memberCount)&&household.memberCount>0?household.memberCount:null;
 const old=currentRight?.authorityVerified===true&&rightsKinds.has(currentRight.kind)?currentRight.kind:'unknown';
 const oneFamily=picked.kind==='whole-floor-family',capacity=oneFamily?picked.householdBedCapacity:1;
 const candidateRoomKeys=oneFamily?[picked.homeId]:picked.roomKeys;
 const candidateUnit=marketUnit?.authorityVerified===true&&marketUnit.exclusiveGroup===layout.exclusiveGroup&&candidateRoomKeys.includes(marketUnit.homeId)&&marketUnit.independentlyRegistered===true&&marketUnit.noCompetingRight===true&&oldFloorClear(marketUnit.legacyFloorClearProof,layout.legacyFloorKey)&&N(marketUnit.quoteTermShifts)&&marketUnit.quoteTermShifts>0&&marketUnit.exclusiveLayoutVerified===true&&marketUnit.activeLayout===picked.kind&&(!oneFamily||Array.isArray(marketUnit.reservedRoomKeys)&&marketUnit.reservedRoomKeys.length===layout.allRoomKeys.length&&layout.allRoomKeys.every(k=>marketUnit.reservedRoomKeys.includes(k)))&&marketUnit.marketListed===true&&marketUnit.quoteAvailable===true?marketUnit:null;
 const quoteBound=candidateUnit&&verifiedQuote?.authorityVerified===true&&verifiedQuote.homeId===candidateUnit.homeId&&verifiedQuote.exclusiveGroup===layout.exclusiveGroup&&verifiedQuote.periodShifts===candidateUnit.quoteTermShifts?verifiedQuote:null;
 const rightsFit=rentalHouseholdFit({householdSize,verifiedBeds:{authorityVerified:true,count:capacity},verifiedIncome,verifiedQuote:quoteBound,lawfulSharing:candidateUnit&&lawfulSharing?.homeId===candidateUnit.homeId&&lawfulSharing?.exclusiveGroup===layout.exclusiveGroup?lawfulSharing:null},R);
 const physicallyFits=householdSize!==null?householdSize<=capacity:null;
 // Whole-floor family and independent studios cannot both be marketed from
 // the same underlying floor, even where measured geometry supports both.
 // This is only permission to consider the existing market's review path, not
 // eligibility for a new signed lease or a guarantee of availability.
 let existingMarketReview=null;if(old==='active-lease'||old==='title'||old==='public-occupancy'||physicallyFits===false)existingMarketReview=false;else if(old==='none'&&candidateUnit&&physicallyFits===true)existingMarketReview=true;
 return {exclusiveGroup:layout.exclusiveGroup,selectedLayout:picked.kind,mutuallyExclusive:true,householdSize,candidateHouseholdBedCapacity:capacity,physicallyFits,geometryCandidateOnly:true,currentRight:old,preserveExistingLease:old==='active-lease',preserveExistingTitle:old==='title',preserveExistingPublicOccupancy:old==='public-occupancy',unverifiedCurrentRight:old==='unknown',candidateUnitRegisteredAndQuoteable:candidateUnit?true:null,existingMarketReview,actualRentAffordabilityAt30Percent:rightsFit?.affordableAt30Percent??null,actualVerifiedIncomeSameTerm:rightsFit?.incomeSameTerm??null,actualVerifiedQuoteSameTerm:rightsFit?.quoteSameTerm??null,actualCoTenancyRight:rightsFit?.lawfulCoTenancy??null,actualVacancy:null,actualRentalTenancy:null,maySignLease:false,mayAllocate:false,mayMove:false,mayPay:false};}
