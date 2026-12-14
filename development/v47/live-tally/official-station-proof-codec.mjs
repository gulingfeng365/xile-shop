// Codec is versioned per immutable plan. Decode only after the retained secure
// MAC/signature has authenticated the entire envelope and verified plan root.
import {encodeStationRows,decodeStationRows} from './official-station-compact-rows.mjs';
const F='xile-npc-c38-compact-proof/2';
const SID=/^c38-station-(?:00[1-9]|0[1-9][0-9]|1[0-1][0-9]|12[0-8])-[1-8]$/;
const ok=(v,n)=>{if(!v)throw Error('station-proof-wire:'+n);};
const signedIds=plan=>{
 const a=plan?.stationIds;
 ok(plan?.mappingVersion==='xile-national-station-policy-v2'&&Array.isArray(a)&&a.length===1024&&
  a.every((id,i)=>typeof id==='string'&&SID.test(id)&&(i===0||a[i-1]<id)),'signed-station-directory');
 return a;
};
export function packVerifiedStationProof(record,plan){
 if(plan?.mappingVersion!=='xile-national-station-policy-v2')return JSON.stringify(record);
 const names=signedIds(plan),lookup=new Map(names.map((id,i)=>[id,i]));
 const {stations,...meta}=record;
 ok(meta.partitionRoot===plan.partitionRoot&&Array.isArray(stations),'partition');
 const rows=stations.map(s=>{
  ok(lookup.has(s?.id),'directory-index');
  return {ordinal:lookup.get(s.id),counts:s.counts};
 }).sort((a,b)=>a.ordinal-b.ordinal);
 return JSON.stringify({...meta,encoding:F,packedRows:encodeStationRows(rows,{mode:'count'})});
}
export function unpackAuthenticatedStationProof(raw,plan){
 const p=JSON.parse(raw);
 if(plan?.mappingVersion!=='xile-national-station-policy-v2'){
  ok(p?.encoding===undefined&&Array.isArray(p?.stations),'unexpected-version');return p;
 }
 const names=signedIds(plan);
 const {encoding,packedRows,...meta}=p;
 ok(encoding===F&&meta.partitionRoot===plan.partitionRoot&&!Object.hasOwn(p,'stations'),'partition');
 const rows=decodeStationRows(packedRows,{mode:'count'});
 ok(rows.every(x=>x.ordinal<names.length),'directory-index');
 return {...meta,stations:rows.map(x=>({id:names[x.ordinal],counts:x.counts}))};
}
