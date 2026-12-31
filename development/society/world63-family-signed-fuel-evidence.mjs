// Private owner-side fuel and service ESTIMATE evidence; not a quote issuer,
// actual refuelling receipt, budget policy, consent, or purchase authority.
import {privatePassenger} from './world63-family-mobility.mjs';
import {readProspectiveCashOperatingEvidence,formalFamilyOperatingReadAuthority} from './world63-family-formal-operating-evidence.mjs';
export const familyFuelEvidenceAuthority=Symbol('read independently issued formal operating estimate only');
const domain='world63-family-fuel-estimate-v1', DAY=86400000;
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(s);
const token=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(s);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const scopeKeys=['sourceKind','uid','cid','generation','ordinal','householdId','epochId','epochAt','manifestId','worldVersion','worldMs','memberRevision','stateHash','topologyHash'];
const keys=['domain','keyId','receipt','tariffReceipt','forecastReceipt','serviceReceipt','scope','city','model','fuelKind','rateMilliCoinsPerLitre','consumptionMilliLitresPer100Km','monthlyMetres','serviceVisitsPerYear','componentsDigest','issuedAt','expiresAt','validFromWorldMs','validUntilWorldMs'];
const shape=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const raw=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const canonical=(o,fields)=>fields.map(k=>o[k]);
const signedFields=r=>keys.map(k=>k==='scope'?canonical(r.scope,scopeKeys):r[k]);
export function familyFuelEstimateBytes(r){
 if(!shape(r,keys)||!shape(r.scope,scopeKeys)||r.domain!==domain||!['keyId','receipt','tariffReceipt','forecastReceipt','serviceReceipt'].every(k=>ref(r[k]))||
  new Set([r.receipt,r.tariffReceipt,r.forecastReceipt,r.serviceReceipt]).size!==4||
  r.scope.sourceKind!=='player'||!['uid','cid','householdId','epochId','manifestId'].every(k=>token(r.scope[k]))||
  !['generation','ordinal','epochAt','worldVersion','worldMs','memberRevision'].every(k=>positive(r.scope[k]))||
  !hex(r.scope.stateHash,64)||!hex(r.scope.topologyHash,64)||r.scope.worldMs<r.scope.epochAt||
  !nat(r.city)||r.city>=63||!privatePassenger(r.model)||!['petrol','diesel'].includes(r.fuelKind)||
  !positive(r.rateMilliCoinsPerLitre)||!positive(r.consumptionMilliLitresPer100Km)||
  !nat(r.monthlyMetres)||!nat(r.serviceVisitsPerYear)||!hex(r.componentsDigest,64)||
  !['issuedAt','expiresAt','validFromWorldMs','validUntilWorldMs'].every(k=>positive(r[k]))||
  r.expiresAt<=r.issuedAt||r.expiresAt-r.issuedAt>6*3600000||
  r.validFromWorldMs>r.scope.worldMs||r.validUntilWorldMs<=r.scope.worldMs||r.validUntilWorldMs-r.validFromWorldMs>31*DAY)return null;
 return new TextEncoder().encode(JSON.stringify(signedFields(r)));
}
const deny=reason=>Object.freeze({ready:false,reason,readOnly:true,actualFuelConsumptionVerified:false,operatingCostsVerified:false,authorizesQuote:false,authorizesPurchase:false,writes:0});
const sameScope=(r,q)=>scopeKeys.every(k=>r[k]===q[k]);
const keyOkay=(k,id)=>k?.active===true&&k.domain===domain&&k.keyId===id&&hex(k.publicKeyRawHex,64);
export function createFamilyFuelEstimateReader(config,authority){
 if(authority!==familyFuelEvidenceAuthority||!config||typeof config.readTrustedOwnerKey!=='function'||typeof config.readApprovedEstimate!=='function'||typeof config.readReceiptStatus!=='function')return null;
 const {readTrustedOwnerKey,readApprovedEstimate,readReceiptStatus}=config;
 return async(env,q)=>{
  try{
   const requested=Object.freeze({...q});
   const now=Date.now(),reply=await readApprovedEstimate(env,requested);
   if(!shape(reply,['record','signature'])||!hex(reply.signature,128))return deny('signed-fuel-estimate-unavailable');
   // Snapshot untrusted returned data before any await; callback cannot mutate
   // the record between canonical signing verification and use.
   const r=structuredClone(reply.record),signature=reply.signature,bytes=familyFuelEstimateBytes(r);
   if(!bytes||!sameScope(r.scope,requested)||!sameScope(requested,q)||now<r.issuedAt||now>=r.expiresAt)return deny('fuel-estimate-scope-unavailable');
   Object.freeze(r.scope);
   const k=await readTrustedOwnerKey(r.keyId);
   if(!keyOkay(k,r.keyId))return deny('fuel-estimate-owner-unavailable');
   const publicKeyRawHex=k.publicKeyRawHex;
   const key=await crypto.subtle.importKey('raw',raw(publicKeyRawHex),'Ed25519',false,['verify']);
   if(!await crypto.subtle.verify('Ed25519',key,raw(signature),bytes))return deny('fuel-estimate-signature-invalid');
   const digest=await hash(bytes);
   const status=await readReceiptStatus(env,{keyId:r.keyId,receipt:r.receipt,digest,scope:r.scope});
   if(status?.active!==true||status.digest!==digest||status.receipt!==r.receipt)return deny('fuel-estimate-revoked-or-unverified');
   const actual=await readProspectiveCashOperatingEvidence(env,requested,formalFamilyOperatingReadAuthority);
   const matching=actual?.known?.filter(o=>o.city===r.city&&o.model===r.model&&o.proofDigest===r.componentsDigest&&o.until>=r.validUntilWorldMs);
   if(matching?.length!==1)return deny('original-operating-components-changed');
   const component=matching[0];
   // Exact rational arithmetic and upward whole-coin rounding. Tariff is
   // milli-coins/L, consumption milli-L/100km, distance metres.
   const num=BigInt(r.rateMilliCoinsPerLitre)*BigInt(r.consumptionMilliLitresPer100Km)*BigInt(r.monthlyMetres),den=100000000000n;
   const fuel=(num+den-1n)/den;
   const annual=BigInt(component.annualInsuranceQuote)+BigInt(component.serviceVisitQuote)*BigInt(r.serviceVisitsPerYear);
   const total=fuel+BigInt(component.monthlyParkingQuote)+(annual+11n)/12n;
   if(total>BigInt(Number.MAX_SAFE_INTEGER))return deny('fuel-estimate-overflow');
   const finalKey=await readTrustedOwnerKey(r.keyId);
   if(!keyOkay(finalKey,r.keyId)||finalKey.publicKeyRawHex!==publicKeyRawHex)return deny('fuel-estimate-changed');
   const again=await readReceiptStatus(env,{keyId:r.keyId,receipt:r.receipt,digest,scope:r.scope});
   if(again?.active!==true||again.digest!==digest||again.receipt!==r.receipt)return deny('fuel-estimate-changed');
   // A provider callback may outlive the original parking right or licence.
   const final=await readProspectiveCashOperatingEvidence(env,requested,formalFamilyOperatingReadAuthority);
   const currentTime=Date.now();
   if(!sameScope(requested,q)||
      currentTime<r.issuedAt||currentTime>=r.expiresAt||final?.known?.filter(o=>o.city===r.city&&o.model===r.model&&o.proofDigest===r.componentsDigest&&o.until>=r.validUntilWorldMs).length!==1)return deny('fuel-estimate-changed');
   return Object.freeze({...deny('independent-purchase-approval-required'),estimateVerified:true,estimateOnly:true,
     evidenceSource:domain,evidenceDigest:digest,city:r.city,model:r.model,monthlyFuel:Number(fuel),serviceVisitsPerYear:r.serviceVisitsPerYear,
     totalMonthlyOperatingCost:Number(total),validUntilWorldMs:r.validUntilWorldMs});
  }catch{return deny('fuel-estimate-unavailable')}
 };
}
