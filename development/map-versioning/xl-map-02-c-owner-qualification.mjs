// Own native rental/title binding hint only. Reuse original housingAccess and
// exact old listing matcher; no transaction, private room entry, authorization
// or second owner ledger. An actual original owner reader is NOT installed.
import {housingAccess} from '../society/home-market.mjs';
import {matchesHomeAddress} from '../../site/city2d-housing-return.js';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0,sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const opaqueScope=s=>typeof s==='string'&&(/^[A-Za-z0-9_-]{43}$/.test(s)||sha(s));
const safe=(status,ownerEvidence='unknown')=>({status,ownerEvidence,formalEntryEligible:null,candidateOnly:true,mayEnter:false,mayActivate:false,authorizesLease:false,authorizesDebit:false,formalWriteAuthorized:false});
const frames=['worldId','epochId','epochAt','worldVersion','tick','clockWorldMs','sourceDigest','candidateScopeDigest'];
function frameValid(f,c){
 return f?.scope==='own-native-housing-read-v1'&&f.authorityVerified===true&&f.ownPrincipalVerified===true&&f.roleEligibleVerified===true&&
  f.worldId==='YD'&&typeof f.epochId==='string'&&f.epochId.length>0&&[f.epochAt,f.worldVersion,f.tick,f.clockWorldMs].every(nat)&&sha(f.sourceDigest)&&
  opaqueScope(f.candidateScopeDigest)&&f.candidateScopeDigest===c.candidateScopeDigest&&f.person&&typeof f.person==='object';
}
// Owner-supplied verifier must authenticate the same request and original
// owner scope. UI cannot supply a person, clock, or lease object.
export function createOwnNativeHousingQualification({readCurrentOwnHousingFrame,verifyOwnerFrame}={}){
 return async function readOwnRentalQualification(request,context){
  if(typeof readCurrentOwnHousingFrame!=='function'||typeof verifyOwnerFrame!=='function'||!context||
    !/^road-(?:0|[1-9]\d*)$/.test(context.building??'')||!/^road-\d+#[1-9]\d{0,2}0[1-4]$/.test(context.homeId??'')||!context.homeId.startsWith(context.building+'#'))
   return safe('owner-evidence-unavailable');
  try{
   const initial=await readCurrentOwnHousingFrame(request,context);
   if(!frameValid(initial,context)||await verifyOwnerFrame(initial,request,context)!==true)return safe('owner-evidence-unavailable');
   const before=Object.fromEntries(frames.map(k=>[k,initial[k]]));
   const person=initial.person,access=housingAccess(person);
   let result;
   if(person.suspended||person.incident||!access||!nat(access.unit)||access.unit>=wards.length)
    result=safe('own-native-binding-unverified','verified-frame-only');
   else if(!person.homeTitle&&(!nat(access.until)||access.until<=Math.max(initial.tick,Math.floor(initial.clockWorldMs/shiftMs))))
    result=safe('own-native-binding-expired','verified-frame-only');
   else{
    const home=apartment(access.unit);
    const floor=access.floor;
    // Do not fall back to old unit-only leases or room-less authority: a
    // candidate unit needs the existing exact old source address.
    if(!nat(floor)||floor<1||typeof access.home!=='string'||typeof access.room!=='string'||typeof access.door!=='string')
     result=safe('legacy-address-binding-unverified','verified-frame-only');
    else if(home.id!==context.building||access.home!==context.homeId||!matchesHomeAddress(home,access,floor))
     result=safe('own-native-binding-not-selected-address','verified-frame-only');
    else result=safe(person.homeTitle?'own-native-title-binding-verified':'own-native-lease-binding-verified','verified-own-binding-only');
   }
   const final=await readCurrentOwnHousingFrame(request,context);
   if(!frameValid(final,context)||await verifyOwnerFrame(final,request,context)!==true||frames.some(k=>before[k]!==final[k]))
    return safe('owner-evidence-changed');
   // A verified original binding does not prove this altered candidate
   // room exists, is registered or usable; never return personal details.
   return result;
  }catch{return safe('owner-evidence-unavailable');}
 };
}
