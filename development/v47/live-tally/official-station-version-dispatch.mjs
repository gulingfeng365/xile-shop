// Exact mapping-version dispatch. Callers must supply the server-selected,
// verified contest pin. A new/unknown version is never treated as legacy.
import {MAP_VERSION_V3} from './official-national-station-v3.mjs';
import {MAP_VERSION as MAP_VERSION_V2} from './official-national-station-v2.mjs';
import {packVerifiedStationProof as packLegacy,unpackAuthenticatedStationProof as unpackLegacy} from './official-station-proof-codec.mjs';
import {packVerifiedStationProofV3,unpackAuthenticatedStationProofV3} from './official-station-proof-codec-v3.mjs';

const V1='xile-national-station-policy-v1';
const need=(x,why)=>{if(!x)throw Error('station-runtime-dispatch:'+why);};
const id=x=>typeof x==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(x);
function lane(pin){
 need(pin?.verified===true,'trusted-version-pin-required');
 switch(pin.mappingVersion){
  case V1:return 'v1';
  case MAP_VERSION_V2:return 'v2';
  case MAP_VERSION_V3:return 'v3';
  default:throw Error('station-runtime-dispatch:unknown-mapping-version');
 }
}
export function packVerifiedVersionedStationProof(record,plan){
 return lane(plan)==='v3'?packVerifiedStationProofV3(record,plan):packLegacy(record,plan);
}
export function unpackAuthenticatedVersionedStationProof(raw,plan){
 return lane(plan)==='v3'?unpackAuthenticatedStationProofV3(raw,plan):unpackLegacy(raw,plan);
}
export function createVerifiedStationRuntimeDispatch({v1,v2,v3}={}){
 const lanes=Object.freeze({v1,v2,v3});
 function selected(pin,request,method){
  const target=lanes[lane(pin)];
  need(id(pin.id)&&pin.id===request?.id&&pin.registry===request.registry&&pin.commitment===request.commitment&&
   typeof target?.[method]==='function','verified-contest-dispatch-binding');
  return target;
 }
 return Object.freeze({
  readClosed(pin,request){
   const t=selected(pin,request,'readClosed');
   if(lane(pin)==='v3')need(typeof request.closedAtUtcMs==='number'&&!Object.hasOwn(request,'closedAt'),'explicit-v3-wall-utc-closure-required');
   else need(typeof request.closedAt==='number'&&!Object.hasOwn(request,'closedAtUtcMs'),'explicit-legacy-closure-required');
   return t.readClosed(request);
  },
  openCompiler(pin,request){
   const t=selected(pin,request,'openCompiler');
   need(pin.npcManifest===request.npcManifest,'wrong-npc-manifest');
   return t.openCompiler(request);
  },
  packProof:packVerifiedVersionedStationProof,
  unpackAuthenticatedProof:unpackAuthenticatedVersionedStationProof,
 });
}
