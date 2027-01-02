// Source-only input inventory: current shared original numbered bus survey.
// A horizontal surveyed span is not a route distance, a platform, or authorization.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const pins=Object.freeze({
 survey:'068132a0a1f302b4496e713985d4150cb5403a2bdb7cc1e90b19e3b82c5b1714',
 entry:'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',
 runtime:'bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562',
 map:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',
 detachedTable:'c1db7e10a77d0612adad4ac4a3976c83d8579fd7692036043580dd8bcfae676f'
});
const authority=()=>({actualRouteDistanceVerified:false,actualStationChainVerified:false,actualVehicleAndDoorVerified:false,formalOperatingTransit:false,maySign:false,mayDeploy:false,formalWrites:0});
export function reviewCurrentNumberedSurvey(raw){
 if(typeof raw!=='string'||sha(raw)!==pins.survey)throw Error('exact current original survey bytes');
 const start='// City and line -> street row, western column, consecutive column deltas encoded at U+0054.\nexport const survey={\n';
 if(!raw.startsWith(start)||!raw.endsWith('};\n'))throw Error('exact original survey format');
 const rows=[],seen=new Set(),body=raw.slice(start.length,-3);
 for(const line of body.split('\n').filter(Boolean)){
  const m=line.match(/^ '(\d+)\|(\d+)':\[(\d+),(\d+),'([^']+)'\],$/);
  if(!m)throw Error('unreviewed survey row');
  const city=Number(m[1]),number=Number(m[2]),streetRow=Number(m[3]),westColumn=Number(m[4]),deltas=Array.from(m[5],c=>c.charCodeAt(0)-84),key=city+'|'+number;
  if(city<0||city>=63||number<1||number>100||streetRow<0||streetRow>=22901||westColumn<0||westColumn>=20829||
    seen.has(key)||!deltas.length||deltas.length>100||deltas.some(d=>d<=0))throw Error('original survey bounds');
  const columns=deltas.reduce((n,d)=>n+d,0),eastColumn=westColumn+columns;
  if(eastColumn>=20829)throw Error('survey endpoint outside grid');
  seen.add(key);rows.push({key,city,number,streetRow,westColumn,eastColumn,surveyColumnDeltas:deltas,surveyedHorizontalSpanM:columns*35});
 }
 if(rows.length!==1813||new Set(rows.map(r=>r.city)).size!==63)throw Error('original coverage mismatch');
 const cities=Array.from({length:63},(_,city)=>{
  const r=rows.filter(q=>q.city===city).sort((a,b)=>a.number-b.number);
  return {city,surveyRows:r.length,sourceRowDigest:sha(JSON.stringify(r)),minHorizontalSpanM:Math.min(...r.map(q=>q.surveyedHorizontalSpanM)),maxHorizontalSpanM:Math.max(...r.map(q=>q.surveyedHorizontalSpanM)),horizontalSpanInTarget:r.filter(q=>q.surveyedHorizontalSpanM>=12000&&q.surveyedHorizontalSpanM<=20000).length,actualEligibleRoutes:0};
 });
 return {sourceOnly:true,surveySha:pins.survey,currentMap:pins.map,sourceSurveyRows:rows.length,cities:63,unknownSourceCities:0,
  minHorizontalSpanM:Math.min(...rows.map(q=>q.surveyedHorizontalSpanM)),maxHorizontalSpanM:Math.max(...rows.map(q=>q.surveyedHorizontalSpanM)),
  actualNumberedRoutes12To20KmVerified:0,actualFormalRouteCoverageCities:0,actualRouteEligibilityUnknownCities:63,
  ...authority(),sourceRowsDigest:sha(JSON.stringify(rows)),perCity:cities};
}
export function reviewCurrentBusMount({entry,runtime}){
 if(typeof entry!=='string'||typeof runtime!=='string'||sha(entry)!==pins.entry||sha(runtime)!==pins.runtime)throw Error('exact current official modules required');
 const prefix='digest:"'+pins.detachedTable+'"}),Ib=null';
 if(!runtime.includes(prefix)||!runtime.includes('busTablePin:o=Ib')||
    !runtime.includes('MY({view:H,original:G,index:S,openActor:E,read:v})')||
    /links\/bus-map\/|busTablePin|c1db7e10a77d0612adad4ac4a3976c83d8579fd7692036043580dd8bcfae676f/.test(entry))throw Error('actual mounting shape changed');
 return {currentEntry:pins.entry,currentRuntime:pins.runtime,currentMap:pins.map,detachedTableManifestDigest:pins.detachedTable,
  detachedTableManifestBytes:354466,detachedTableMounted:false,originalProtectedSilverTrialRemains:true,...authority()};
}
