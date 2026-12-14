// Only for a V3 plan already verified by the v3 control plane. The caller
// authenticates a stored proof MAC before using unpackAuthenticated...V3.
import {MAP_VERSION_V3,PHYSICAL_V3,stationIdsV3} from './official-national-station-v3.mjs';
import {encodeStationRowsV3,decodeStationRowsV3,PART_CAP_V3} from './official-station-compact-rows-v3.mjs';
export const PROOF_WIRE_V3='xile-npc-c38-compact-proof/3';
export const PROOF_BYTES_V3=32768;
const H=/^[a-f0-9]{64}$/,ID=/^c38-ref-[A-Za-z0-9_-]{1,54}$/,enc=new TextEncoder();
const metadata=['id','registry','commitment','planRoot','closedAt','part','source','verified','verifiedAt','memberRoot',
 'rollRoot','partitionRoot','progressDigest','evidenceRoot','counts'];
const bins=['registered','yes','no','blank','invalid'],opts=Object.freeze({mode:'count',source:'political-npc',max:PART_CAP_V3});
const is=(x,r)=>typeof x==='string'&&r.test(x);
const num=(x,max)=>Number.isSafeInteger(x)&&0<=x&&x<=max;
const need=(v,n)=>{if(!v)throw Error('station-proof-wire-v3:'+n);};
const names=stationIdsV3(),lookup=new Map(names.map((id,i)=>[id,i]));
function planCheck(plan){
 need(plan?.verified===true&&plan.mappingVersion===MAP_VERSION_V3&&is(plan.planRoot,H)&&is(plan.partitionRoot,H)&&
  Array.isArray(plan.stationIds)&&plan.stationIds.length===PHYSICAL_V3&&plan.stationIds.every((s,i)=>s===names[i]),'signed-plan');
}
function metaCheck(meta,plan){
 need(Object.keys(meta).length===metadata.length&&metadata.every(k=>Object.hasOwn(meta,k))&&is(meta.id,ID)&&
  ['registry','commitment','planRoot','memberRoot','rollRoot','partitionRoot','progressDigest','evidenceRoot'].every(k=>is(meta[k],H))&&
  ['closedAt','verifiedAt'].every(k=>num(meta[k],253402271999999))&&meta.verifiedAt>=meta.closedAt&&num(meta.part,1999)&&
  meta.planRoot===plan.planRoot&&meta.partitionRoot===plan.partitionRoot&&meta.source==='political-npc'&&meta.verified===true&&
  meta.counts&&Object.keys(meta.counts).length===bins.length&&bins.every(k=>num(meta.counts[k],PART_CAP_V3)),'bound-metadata');
}
function sumsCheck(rows,c){
 const sums=Object.fromEntries(bins.map(k=>[k,0]));
 for(const row of rows)for(const k of bins)sums[k]+=row.counts[k];
 need(bins.every(k=>sums[k]===c[k]),'totals');
}
export function packVerifiedStationProofV3(record,plan){
 planCheck(plan);
 const {stations,...meta}=record;
 metaCheck(meta,plan);need(Array.isArray(stations)&&stations.length<=PHYSICAL_V3,'station-rows');
 const rows=stations.map(s=>{const ordinal=lookup.get(s?.id);need(ordinal!==undefined,'only-physical-stations');return {ordinal,counts:s.counts};})
  .sort((a,b)=>a.ordinal-b.ordinal);
 sumsCheck(rows,meta.counts);
 const s=JSON.stringify({...meta,encoding:PROOF_WIRE_V3,packedRows:encodeStationRowsV3(rows,opts)});
 need(enc.encode(s).length<=PROOF_BYTES_V3,'proof-byte-limit');return s;
}
export function unpackAuthenticatedStationProofV3(raw,plan){
 planCheck(plan);need(typeof raw==='string'&&enc.encode(raw).length<=PROOF_BYTES_V3,'proof-byte-limit');
 const {encoding,packedRows,...meta}=JSON.parse(raw);
 need(encoding===PROOF_WIRE_V3,'version');metaCheck(meta,plan);
 const rows=decodeStationRowsV3(packedRows,opts);sumsCheck(rows,meta.counts);
 return {...meta,stations:rows.map(x=>({id:names[x.ordinal],counts:x.counts}))};
}
