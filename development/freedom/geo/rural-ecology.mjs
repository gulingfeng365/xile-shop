import {readFileSync} from 'node:fs';
import * as space from '../../world/space.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url),'utf8'));
export function makeCandidateEcology(geo,ecology,territories) {
 const meta=geo?.metadata,fields=['habitat','soil','crop'];
 if(meta?.status!=='candidate'||meta.frame!=='XL-KM-SE-1'||typeof geo.districtAt!=='function'||!meta.version||!meta.sourceRevision||
    ecology?.status!=='candidate'||ecology.version!==meta.version||ecology.frame!==meta.frame||ecology.zones!==null)
  throw new TypeError('Candidate ecology version, frame or coverage is incompatible');
 const ids=territories.filter(row=>row.tier==='district').map(row=>row.id), expected=new Set(ids);
 const rows=new Map(Object.entries(ecology.districts??{}));
 if(!ids.length||expected.size!==ids.length||rows.size!==ids.length||[...rows].some(([id,row])=>!expected.has(id)||
    fields.some(key=>typeof row?.[key]!=='string'||!row[key].trim()))) throw new TypeError('Candidate ecology district coverage is invalid');
 for(const [id,row] of rows) rows.set(id,Object.freeze({habitat:row.habitat,soil:row.soil,crop:row.crop}));
 return (east,south,context)=>{
  const found=geo.districtAt(east,south,context);
  if(found.version!==meta.version||found.frame!==meta.frame||found.sourceRevision!==meta.sourceRevision||found.status!=='candidate')
   throw new TypeError('Candidate Space changed after ecology was loaded');
  const summary=found.districtId?rows.get(found.districtId):null;
  if(found.districtId&&!summary)throw new TypeError('Resolved district lacks ecology data');
  return {...found,ecology:summary??null,ecologyResolution:summary?'district-summary':null,
   parcelSuitability:'unknown',protectionStatus:'unknown',speciesStatus:'unknown'};
 };
}
export const ecologyAt=makeCandidateEcology(space,read('ecosystems.json'),read('territories.json'));
