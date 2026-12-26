// Independent signed one-home rural classification, without changing
// the immutable existing C38 whole-household population limits.
// No classified old floor is replaced. No entitlement, tariff or rights.
import {urbanQuotaPlanSha} from './world63-residential-urban-quota.mjs';
export const ruralInitialTenureQuotaAuthority=Symbol('internal signed rural initial tenure quota extension');
const verified=new WeakSet(),N=n=>Number.isSafeInteger(n)&&n>=0,S=s=>typeof s==='string'&&s.length>0&&s.length<=256,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),K=new Set(['village','hamlet','dispersed']);
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const bytes=x=>new TextEncoder().encode(canonical(x)),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(x))),b=>b.toString(16).padStart(2,'0')).join('');
export const ruralInitialTenureQuotaBytes=bytes;
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k)),same=(v,s)=>v?.epochId===s.epochId&&v.epochAt===s.epochAt&&v.worldVersion===s.worldVersion&&v.tick===s.tick;
const fields=['domain','basis','approvalId','issuerKeyId','epochId','epochAt','baseQuotaPlanSha','issuedAt','expiresAt','homeId','door','floorKey','district','settlementClass','geometrySha','verifiedBeds','householdSize','cohort'];
export const isVerifiedRuralInitialTenureQuotaCatalogue=q=>!!q&&verified.has(q);
export async function openRuralInitialTenureQuotaCatalogue({record,baseQuotaCatalogue,scope,readTrustedIssuer,readRegisteredGeometry,now=()=>Date.now()}={},authority){
 if(authority!==ruralInitialTenureQuotaAuthority||baseQuotaCatalogue?.proofSha!==urbanQuotaPlanSha||typeof baseQuotaCatalogue.get!=='function'||typeof baseQuotaCatalogue.classify!=='function'||!record||typeof readTrustedIssuer!=='function'||typeof readRegisteredGeometry!=='function'||typeof now!=='function'||!S(scope?.epochId)||![scope.epochAt,scope.worldVersion,scope.tick].every(N))return null;
 try{
  const {policy:p,signature}=record;
  if(record.authorityVerified!==true||record.revoked!==false||!exact(p,fields)||p.domain!=='world63-rural-registered-home-quota-extension-v1'||p.basis!=='explicit-one-rural-address-classification-no-base-quota-expansion'||p.baseQuotaPlanSha!==urbanQuotaPlanSha||p.epochId!==scope.epochId||p.epochAt!==scope.epochAt||![p.approvalId,p.issuerKeyId,p.homeId,p.door,p.floorKey,p.district].every(S)||!/^road-\d+$/.test(p.door)||p.homeId!==p.door+'#101'||p.floorKey!==p.door+':1'||!K.has(p.settlementClass)||!H(p.geometrySha)||!N(p.verifiedBeds)||p.verifiedBeds<1||p.verifiedBeds>128||!N(p.householdSize)||p.householdSize<1||p.householdSize>4||p.householdSize>p.verifiedBeds||!['first','append'].includes(p.cohort)||!N(p.issuedAt)||!N(p.expiresAt)||p.expiresAt<=p.issuedAt||p.expiresAt-p.issuedAt>86400000||now()<p.issuedAt||now()>=p.expiresAt||typeof signature!=='string'||!/^[0-9a-f]{128}$/.test(signature)||baseQuotaCatalogue.classify(p.homeId))return null;
  const proofSha=await hash([p,signature]);if(record.approvalDigest!==proofSha)return null;
  const issuer=await readTrustedIssuer(p.issuerKeyId,'rural-initial-tenure-quota');if(issuer?.valid!==true||issuer.purpose!=='rural-initial-tenure-quota'||!issuer.publicKey||!await crypto.subtle.verify('Ed25519',issuer.publicKey,Uint8Array.from(signature.match(/../g).map(v=>parseInt(v,16))),bytes(p)))return null;
  const g=await readRegisteredGeometry({scope,homeId:p.homeId});if(g?.authorityVerified!==true||!same(g,scope)||!H(g.sourceDigest)||g.homeId!==p.homeId||g.floorKey!==p.floorKey||g.exclusiveGroup!==p.door||g.district!==p.district||g.geometrySha!==p.geometrySha||g.verifiedBeds!==p.verifiedBeds||g.registeredPhysicalUnit!==true||g.currentGeometryVerified!==true||g.independentLayoutVerified!==true||g.exclusiveScope!=='building')return null;
  const base=baseQuotaCatalogue.get(p.district,p.settlementClass,p.cohort,p.householdSize);if(!base||base.planSha!==urbanQuotaPlanSha||!N(base.limit)||base.limit<1)return null;
  // New classification proof SHA is distinct from the old plan. The same
  // actual underlying population limit remains; max one home in the program.
  const c=Object.freeze({proofSha,baseQuotaPlanSha:urbanQuotaPlanSha,approvalId:p.approvalId,policy:Object.freeze({...p}),geometrySourceDigest:g.sourceDigest,baseLimit:base.limit,
   classify:homeId=>homeId===p.homeId?{homeId,district:p.district,kind:p.settlementClass,planSha:proofSha,baseQuotaPlanSha:urbanQuotaPlanSha}:null,
   get:(district,kind,cohort,size)=>district===p.district&&kind===p.settlementClass&&cohort===p.cohort&&size===p.householdSize?{...base,planSha:proofSha,baseQuotaPlanSha:urbanQuotaPlanSha}:null});
  verified.add(c);return c;
 }catch{return null}
}
