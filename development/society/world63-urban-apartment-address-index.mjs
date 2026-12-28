// Bounded read-only address catalogue pages. Source geography is generated
// from actual map cells, not room-number counts. No legal/occupancy action.
import {urbanWardCells,urbanEnvelopeCells} from './world63-urban-physical-stock.mjs';
import {urbanQuotaPlanSha} from './world63-residential-urban-quota.mjs';
import {readUrbanApartmentTileShard,resolveUrbanApartmentAddress,urbanApartmentCatalogueAuthority as A} from '../../site/city2d-urban-apartment-catalogue.js';
export const urbanApartmentAddressIndexAuthority=Symbol('internal bounded apartment catalogue index');
const N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validScope=s=>typeof s?.epochId==='string'&&s.epochId.length>0&&N(s.epochAt)&&N(s.worldVersion)&&H(s.geometryDigest);
const same=(s,t)=>s.epochId===t?.epochId&&s.epochAt===t?.epochAt&&s.worldVersion===t?.worldVersion&&s.geometryDigest===t?.geometryDigest;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canon(x)))),b=>b.toString(16).padStart(2,'0')).join('');
// The frozen quota contains only entries for specified existing floor-home IDs.
// Do not inherit #01 classification or reuse its quota for #02.
const decorate=(u,q)=>{const c=q?.proofSha===urbanQuotaPlanSha&&typeof q.classify==='function'?q.classify(u.homeId):null;return {...u,sourceQuotaClassification:c?.homeId===u.homeId&&c.planSha===urbanQuotaPlanSha?{district:c.district,settlementClass:c.kind,sourcePlanSha:c.planSha}:null,formalQuotaEligibility:null,legalRegistration:null}};
const block={geometryOnly:true,actualLegalUnits:null,actualOccupiedUnits:null,actualRentalAvailability:null,mayRegister:false,mayAllocate:false,mayEnter:false,maySignLease:false,writes:0};
function cells(q){if(!q||!N(q.city)||q.city>=63)return null;
 if(q.kind==='ward'&&N(q.ward)&&q.ward<30)return [...urbanWardCells(q.city)].filter(x=>x.ward===q.ward);
 if(q.kind==='outer'&&N(q.envelopeOffset)&&N(q.envelopeWindow)&&q.envelopeWindow>=1&&q.envelopeWindow<=144)try{return [...urbanEnvelopeCells(q.city,q.envelopeOffset,q.envelopeWindow)]}catch{return null}
 return null}
const shardDescriptor=q=>q.kind==='ward'?{kind:q.kind,city:q.city,ward:q.ward}:{kind:q.kind,city:q.city,envelopeOffset:q.envelopeOffset,envelopeWindow:q.envelopeWindow};
export async function readUrbanApartmentAddressIndexPage({map,scope,query,cursor=null,quotaCatalogue,maxGroups=64}={},authority){
 if(authority!==urbanApartmentAddressIndexAuthority||!validScope(scope)||!map?.at||!N(maxGroups)||maxGroups<1||maxGroups>128)return null;
 const list=cells(query);if(!list)return null;const descriptor=shardDescriptor(query);
 if(cursor&&(!same(scope,cursor.scope)||canon(cursor.query)!==canon(descriptor)||!N(cursor.cell)||cursor.cell>=list.length||!(cursor.afterFloorKey===null||typeof cursor.afterFloorKey==='string')))return null;
 const rows=[];let start=cursor?.cell??0,after=cursor?.afterFloorKey??null,next=null,visited=0;
 const seen=new Set();
 for(let index=start;index<list.length;index++){const {i,j}=list[index],shard=await readUrbanApartmentTileShard(map,{i,j},A,{maxGroups:maxGroups-rows.length,afterFloorKey:index===start?after:null});if(!shard)return null;visited++;
  // Outer envelope may overlap a named ward: exclude those groups rather
  // than adding the same actual floor twice.
  for(const g of shard.groups){if(g.city!==query.city||(query.kind==='ward'?g.origin!=='named-urban-ward':g.origin!=='procedural-urban-envelope'))continue;
   if(seen.has(g.floorKey))throw Error('duplicate apartment group in page');seen.add(g.floorKey);
   rows.push({...g,alternatives:g.alternatives.map(a=>({...a,units:a.units.map(u=>decorate(u,quotaCatalogue))}))});
  }
  if(!shard.complete){next={scope,query:descriptor,cell:index,afterFloorKey:shard.nextAfterFloorKey};break}
  if(rows.length>=maxGroups&&index+1<list.length){next={scope,query:descriptor,cell:index+1,afterFloorKey:null};break}
 }
 const split=rows.filter(r=>r.additionalIndependentRoomKeys>0),units=split.reduce((n,r)=>n+r.maximumIndependentApartmentCount,0);
 return {...block,scope,query:descriptor,rows,complete:next===null,nextCursor:next,visitedTiles:visited,groupCount:rows.length,splitFloorGroups:split.length,explicitIndependentSplitApartmentKeys:units,additionalIndependentRoomKeysVsLegacyFloor:split.reduce((n,r)=>n+r.additionalIndependentRoomKeys,0),familyAlternativeFloorGroups:rows.filter(r=>r.maximumFamilyBeds>0).length,nonAdditiveLayoutAlternatives:true,pageProofSha:await hash([scope,descriptor,rows.map(r=>[r.floorKey,r.sourceProofSha]),next])};
}
export async function resolveUrbanApartmentIndexAddress({map,scope,homeId,layoutKind,familyBeds,quotaCatalogue}={},authority){
 if(authority!==urbanApartmentAddressIndexAuthority||!validScope(scope))return null;
 const p=await resolveUrbanApartmentAddress(map,{homeId,layoutKind,familyBeds},A);return p?{...decorate(p,quotaCatalogue),scope,...block}:null;
}
