import {readFileSync} from 'node:fs';
import {planRuralServiceAccess} from '../../world/rural-services.mjs';
const kinds=['school','clinic','busStop'];
const bySettlement=new Map(JSON.parse(readFileSync(new URL('../../../design/world/settlements.json',import.meta.url),'utf8')).map(({id,districtId})=>[id,districtId]));
const tally=()=>({settlements:0,residents:0});
const add=(bucket,residents)=>{bucket.settlements++;bucket.residents+=residents;};
function summarize(rows,districtId,kind,limit){
 const counts={sameDistrict:tally(),crossDistrict:tally(),noRoadPath:tally(),unmatchedProviderDistrict:tally()};
 const threshold=limit===undefined?null:{km:limit,within:tally(),farther:tally()};
 for(const row of rows){
  const result=row.services[kind];
  if(!result){add(counts.noRoadPath,row.demandResidents);continue;}
  const provider=bySettlement.get(result.providerSettlementId);
  add(counts[provider===undefined?'unmatchedProviderDistrict':provider===districtId?'sameDistrict':'crossDistrict'],row.demandResidents);
  if(threshold)add(result.roadDistanceKm<=limit?threshold.within:threshold.farther,row.demandResidents);
 }
 return {counts,threshold,operationalCapacity:null,travelTime:null};
}
export function auditRuralCoverage(demandRows,{diagnosticKm={}}={}){
 if(!diagnosticKm||typeof diagnosticKm!=='object'||Array.isArray(diagnosticKm))throw new TypeError('diagnosticKm must be an object');
 for(const [k,v] of Object.entries(diagnosticKm))if(!kinds.includes(k)||!Number.isFinite(v)||v<0)throw new TypeError('diagnosticKm entries must be finite nonnegative distances for known service kinds');
 const p=planRuralServiceAccess(demandRows);
 return {version:p.version,period:p.period,sourceRevision:p.sourceRevision,sourceEventIds:p.sourceEventIds,status:'candidate',distanceUnit:'km',capacityKnown:false,productionApproved:false,districts:p.districts.map(d=>({districtId:d.districtId,ruralResidents:d.demandResidents,services:Object.fromEntries(kinds.map(k=>[k,summarize(d.settlements,d.districtId,k,Object.hasOwn(diagnosticKm,k)?diagnosticKm[k]:undefined)]))}))};
}
