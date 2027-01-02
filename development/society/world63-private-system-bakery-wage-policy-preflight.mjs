// Private source-only policy preparation. No signing, command, write or route.
// Reuses the already reviewed #2414 model and #2417 current signed geometry.
import {makePrivateWageReference} from './world63-pln-wage-reference-read.mjs';
import {createModernSystemBakeryGeometryRead} from './world63-modern-system-bakery-geometry-read.mjs';
import {isPrivateOriginalWageDistrictMapReader} from './world63-private-original-wage-district-map-read.mjs';
const query=Object.freeze({city:1,firmKey:'18',roleKey:'base:0'});
const nat=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function exactQuery(input){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype)return false;
 const d=Object.getOwnPropertyDescriptors(input);
 return Reflect.ownKeys(d).length===3&&Object.keys(query).every(k=>Object.hasOwn(d,k)&&Object.hasOwn(d[k],'value')&&d[k].value===query[k]);
}
function bindGeometry(result){
 const g=result?.geometry,u=result?.recordedUnit;
 if(result?.kind!=='signed-system-bakery-geometry-reference-only'||result.privateOwnerOnly!==true||
    result.roleKey!==query.roleKey||result.formalQuote!==null||result.actualVacancy!==null||!g||!u||
    u.firmKey!==query.firmKey||u.city!==1||u.sector!==6||!nat(u.worldVersion,1)||!nat(u.revision,1,u.worldVersion)||
    g.doorId!=='district-1-6'||g.cityId!=='YD-XL-02'||!key(g.districtId)||g.sourceVariant!==0||!nat(g.lotId,1)||
    g.pin?.world!=='YD'||g.pin.major!==1||g.pin.frame!=='XL-KM-SE-1'||g.pin.unitsPerMetre!==24||
    !key(g.pin.revision)||!hex(g.pin.manifestDigest)||!hex(g.releaseDigest)||!hex(g.districtDigest))return null;
 return Object.freeze({city:1,firmKey:'18',sector:6,roleKey:'base:0',doorId:g.doorId,cityId:g.cityId,districtId:g.districtId,lotId:g.lotId,
    mapRevision:g.pin.revision,manifestDigest:g.pin.manifestDigest,releaseDigest:g.releaseDigest,districtDigest:g.districtDigest,
    worldVersion:u.worldVersion,firmRevision:u.revision});
}
function bindMapping(m,g,db){
 if(!m||m.db!==db||m.kind!=='current-signed-district-reference-crosswalk'||m.verified!==true||m.current!==true||
    m.cityId!==g.cityId||m.districtId!==g.districtId||m.mapRevision!==g.mapRevision||
    m.manifestDigest!==g.manifestDigest||m.releaseDigest!==g.releaseDigest||m.districtDigest!==g.districtDigest||
    m.worldVersion!==g.worldVersion||m.firmRevision!==g.firmRevision||m.firmKey!==g.firmKey||m.roleKey!==g.roleKey||
    !key(m.historicalCityId)||!key(m.historicalDistrictId)||!key(m.mappingRevision)||!hex(m.mappingAuthorityReceiptHash)||
    !nat(m.expiresRealMs,Date.now()+1))return null;
 return Object.freeze({kind:m.kind,verified:true,current:true,cityId:m.cityId,districtId:m.districtId,
    historicalCityId:m.historicalCityId,historicalDistrictId:m.historicalDistrictId,mapRevision:m.mapRevision,
    mappingRevision:m.mappingRevision,manifestDigest:m.manifestDigest,releaseDigest:m.releaseDigest,districtDigest:m.districtDigest,
    worldVersion:m.worldVersion,firmRevision:m.firmRevision,firmKey:m.firmKey,roleKey:m.roleKey,mappingAuthorityReceiptHash:m.mappingAuthorityReceiptHash,expiresRealMs:m.expiresRealMs});
}
function candidate(g,r){
 if(r?.known!==true||r.formal!==false||r.publicOutput!==false||r.kind!=='reference-not-price'||r.unit!=='cent-v2'||
    !nat(r.referenceGrossMonthlyCents,480600)||r.shiftAverageCentsNumerator!==r.referenceGrossMonthlyCents||
    r.shiftAverageCentsDenominator!==44||r.hoursPerShift!==4||r.formalQuoteCents!==null||r.newApprovedQuoteCents!==null||
    r.oldContractCents!==null||r.paidCents!==null||r.contract!==null)return null;
 // Exact integer arithmetic for an OPTIONAL private policy suggestion, not an approved rate.
 const rounded=Number((2n*BigInt(r.referenceGrossMonthlyCents)+4400n)/8800n);
 const minimum=Number((480600n+4399n)/4400n);
 const amount=Math.max(minimum,rounded);
 if(!nat(amount,1,10000000))return null;
 return Object.freeze({kind:'private-unapproved-policy-row-suggestion',formal:false,
   suggestedRateRow:Object.freeze({city:g.city,districtId:g.districtId,sector:g.sector,roleKey:g.roleKey,floor:amount,ceiling:amount}),
   modelReferenceGrossMonthlyCents:r.referenceGrossMonthlyCents,referenceHoursPerShift:4,modelReferenceShiftsPerMonth:44,
   planningRounding:'nearest-whole-major-v1-not-below-2026-minimum-reference',approvedRateRows:null,formalQuote:null});
}
export function createPrivateSystemBakeryWagePolicyPreflight({db,regionsSource,citySourceById,readOriginalSignedMap,mappingReader,authorizeOriginalOwner}={}){
 if(!db?.prepare||!isPrivateOriginalWageDistrictMapReader(mappingReader,db)||![citySourceById,readOriginalSignedMap,authorizeOriginalOwner].every(x=>typeof x==='function'))return null;
 const originalDb=db;
 const geometry=createModernSystemBakeryGeometryRead({db:originalDb,readOriginalSignedMap,authorizeOriginalOwner});
 if(!geometry)return null;
 const frameFor=async owner=>bindGeometry(await geometry.lookup(owner,query));
 const mappingFor=async(owner,g)=>bindMapping(await mappingReader.lookup(owner,Object.freeze({...g}),originalDb),g,originalDb);
 return Object.freeze({async lookup(owner,input){
  try{
   if(!exactQuery(input)||await authorizeOriginalOwner(owner,query,Object.freeze({db:originalDb,phase:'private-wage-policy-planning-before'}))!==true)return null;
   const before=await frameFor(owner);if(!before)return null;
   const m=await mappingFor(owner,before);if(!m)return null;
   let planned=null;
   if(m){
    const reference=makePrivateWageReference({regionsSource,citySourceById,readCurrentSignedDistrictMapping:async(o,q)=>{
      if(o!==owner||q.cityId!==before.cityId||q.districtId!==before.districtId||q.sector!==before.sector||q.roleKey!==before.roleKey)return null;
      return m;
     },authorizeExistingOwner:async(o,q,proof)=>o===owner&&q.cityId===before.cityId&&q.districtId===before.districtId&&q.sector===before.sector&&q.roleKey===before.roleKey&&
       proof.mapRevision===m.mapRevision&&proof.mappingRevision===m.mappingRevision&&proof.historicalCityId===m.historicalCityId&&proof.historicalDistrictId===m.historicalDistrictId&&
       await authorizeOriginalOwner(owner,query,Object.freeze({db:originalDb,phase:'private-reference-exact-owner',geometry:before,mapping:m}))===true});
    if(!reference)return null;
    planned=candidate(before,await reference.lookup(owner,Object.freeze({cityId:before.cityId,districtId:before.districtId,sector:before.sector,roleKey:before.roleKey})));
   }
   const finalGeometry=await frameFor(owner);
   if(!eq(before,finalGeometry))return null;
   if(await authorizeOriginalOwner(owner,query,Object.freeze({db:originalDb,phase:'private-wage-policy-planning-final',geometry:before,mapping:m,planned}))!==true)return null;
   // Last await is the original branded direct-station reader's actual final
   // D1 session/current identity/map receipt/revocation read, never a boolean.
   const finalMapping=await mappingFor(owner,before);
   if(!isPrivateOriginalWageDistrictMapReader(mappingReader,originalDb)||!eq(m,finalMapping)||m.expiresRealMs<=Date.now())return null;
   return Object.freeze({kind:'private-system-bakery-new-wage-policy-preflight',sourceOnly:true,privateOwnerOnly:true,publicOutput:false,
     status:planned?'unsigned-planning-suggestion-only':'current-signed-historical-crosswalk-or-reference-unverified',
     geometry:before,planning:planned,actualApprovedPolicy:null,actualApprovedQuote:null,actualPayrollBudget:null,actualVacancy:null,
     authorizesHire:false,authorizesPay:false,maySign:false,writes:0});
  }catch{return null;}
 }});
}
