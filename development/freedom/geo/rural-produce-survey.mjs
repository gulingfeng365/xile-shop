import {readFileSync} from 'node:fs';
import * as space from '../../world/space.mjs';
import {ecologyAt} from './rural-ecology.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url),'utf8'));
const climate=read('climate.json');
const {version,frame}=space.metadata;
if(climate.status!=='candidate'||climate.version!==version||climate.frame!==frame||climate.zones!==null)
 throw new TypeError('Candidate climate does not match Space');
const settlementKinds=new Map(read('settlements.json').map(({id,kind})=>[id,kind]));
const ruralKinds=new Set(['village','hamlet','dispersed']);
const sectorFailure=(source,reason)=>({
 status:'candidate',productionApproved:false,settlementId:source,reason,
 district:null,ecology:null,annualClimate:null,firstHandoff:null,
 shipment:null,operatingWeather:null,parcelSuitability:'unknown'
});

// A preview for agriculture/trade planners. This reads the first geographic
// handoff; it does not treat a road as a carrier, a crop label as supply, or
// an annual climate average as weather at the caller's game time.
export function surveyRuralProduce(settlementId,context) {
 if(!ruralKinds.has(settlementKinds.get(settlementId)))return sectorFailure(settlementId,'not-a-rural-settlement');
 const origin=space.getSettlementSpace(settlementId,context);
 if(!origin)return sectorFailure(settlementId,'unresolved-origin');
 const eco=ecologyAt(origin.eastKm,origin.southKm,context);
 if(eco.ambiguous||eco.districtId!==origin.districtId||!eco.ecology)
  return sectorFailure(settlementId,'unresolved-district');
 const {meanC,rainMm}=climate.districts[eco.districtId]??{};
 const annualClimate=Number.isFinite(meanC)&&Number.isFinite(rainMm)&&rainMm>=0?
  {meanC,rainMm,scope:'district-annual-average'}:null;
 const route=space.getRoute('F/'+settlementId,context)?.route;
 const target=route&&space.getSettlementSpace(route.destination,context);
 const point=(p,q)=>Array.isArray(p)&&p[0]===q.eastKm&&p[1]===q.southKm;
 const firstHandoff=target&&route.origin===settlementId&&Number.isFinite(route.km)&&route.km>0&&
  typeof route.mode==='string'&&Array.isArray(route.path)&&route.path.length>=2&&
  point(route.path[0],origin)&&point(route.path.at(-1),target)?
  {routeId:route.id,destinationSettlementId:target.settlementId,destinationDistrictId:target.districtId,
   mode:route.mode,distanceKm:route.km,scope:'candidate-geographic-link'}:null;
 return {...sectorFailure(settlementId,null),version:eco.version,sourceRevision:eco.sourceRevision,frame:eco.frame,
  eventId:eco.eventId,worldMs:eco.worldMs,district:eco.districtId,ecology:eco.ecology,annualClimate,firstHandoff};
}
