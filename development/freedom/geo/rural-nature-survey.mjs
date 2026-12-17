import {readFileSync} from 'node:fs';
import * as space from '../../world/space.mjs';
import {surveyRuralProduce} from './rural-produce-survey.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url),'utf8'));
const catalog=read('landmarks.json'),hydrology=read('hydrology.json'),{frame,version,sourceRevision}=space.metadata;
if(hydrology.frame!==frame||hydrology.version!==version||hydrology.status!=='candidate')
 throw new TypeError('Candidate water geography does not match Space');
const anchors=[
 ...catalog.filter(q=>q.layer==='habitat'||q.layer==='geomorphology').map(q=>({...q,source:'landmarks.json'})),
 ...hydrology.lakes.map(([kind,east,south,,,type],index)=>({id:'hydrology/lake/'+index,kind,type,layer:'water',
  center:[east,south],source:'hydrology.json'}))
].filter(q=>typeof q.kind==='string'&&q.kind.trim()&&q.center?.length===2&&q.center.every(Number.isFinite));

// Search documented candidate anchors, not routes or legally open places.
// No habitat/geomorphology anchor coincides with a labelled road endpoint in
// this seed; drawing a walk to it would be inventing a connection.
export function surveyVillageNature(settlementId,context,{radiusKm=25,limit=5}={}){
 if(!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>50||!Number.isSafeInteger(limit)||limit<1||limit>8)
  throw new RangeError('Use a search radius of up to 50 km and at most 8 places');
 const v=surveyRuralProduce(settlementId,context);
 const report={status:'candidate',productionApproved:false,version,frame,sourceRevision,settlementId,
  districtId:v.district,eventId:v.eventId??null,worldMs:v.worldMs??null,radiusKm,sites:[]};
 if(!v.district)return {...report,reason:'unresolved-rural-origin'};
 const {eastKm,southKm}=space.getSettlementSpace(settlementId,context);
 const nearby=anchors.map(q=>({q,distance:Math.hypot(eastKm-q.center[0],southKm-q.center[1])}))
  .filter(q=>q.distance<=radiusKm)
  .sort((a,b)=>a.distance-b.distance||a.q.id.localeCompare(b.q.id));
 for(const {q,distance} of nearby){
  const [east,south]=q.center;
  const district=space.districtAt(east,south,context);
  if(!district.districtId||q.districtId&&district.districtId!==q.districtId)continue;
  const coord=space.toMap(q.center);
  report.sites.push({siteId:q.id,name:q.kind,...(q.type?{type:q.type}:{}),layer:q.layer,source:q.source,
   districtId:district.districtId,anchorEastSouthKm:[east,south],anchorMapUnits:coord,
   mapDistanceKm:Number(distance.toFixed(6)),distanceMeaning:'straight-line-to-anchor-not-travel-or-shoreline',
   route:null,publicAccess:'unknown',protectionStatus:'unknown'});
  if(report.sites.length===limit)break;
 }
 return {...report,reason:report.sites.length?null:'no-verified-anchor-in-radius'};
}
