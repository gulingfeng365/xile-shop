// XL-MAP-02-C: read-only area and address-preserving dimensional review.
import {metre} from '../../site/city2d-grid.js';
import {upperWidth} from '../../site/city2d-towers.js';
import {dwellingFloors,residentialUnits} from '../../site/city2d-residential-units.js';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
const positive=x=>Number.isFinite(x)&&x>0;
const m2=(w,d)=>w*d/(metre*metre);
const unknownRights=()=>({registered:null,ownership:null,tenancy:null,occupants:null,vacant:null,mayAllocate:false,mayRegister:false});
export function reviewResidentialLot(lot){
 if(lot?.use!=='residential'||lot.site||lot.closed||lot.firm!=null||lot.branch!=null||typeof lot.plotId!=='string'||!positive(lot.w)||!positive(lot.footprint))return null;
 const units=[...residentialUnits(lot)],rural=!!(lot.ruralSettlement||lot.ruralExistingResidential),floors=dwellingFloors(lot);
 const rows=floors.map(f=>{
  const keys=units.filter(u=>u.floor===f).map(u=>u.home);
  const w=lot.tower?Math.max(0,upperWidth(lot)-(f>=4?10:0)):lot.w;
  const grossUpperBoundM2=positive(w)?m2(w,lot.footprint):null;
  const plan=rural?ruralInteriorPlan(lot,f):null;
  return {floor:f,floorKey:lot.plotId+':'+f,legacyRoomKeys:keys,rectangleM2:grossUpperBoundM2,usableM2:null,
    grossPerNumberedRoomUpperBoundM2:keys.length&&grossUpperBoundM2!==null?grossUpperBoundM2/keys.length:null,
    mappedSleepingPlaces:plan?.sleepingCapacity??null,layoutAlternativesExclusive:true};
 });
 const known=rows.length>0&&rows.every(f=>f.rectangleM2!==null);
 return {door:lot.plotId,kind:rural?'rural':'urban',footprintRectangleM2:m2(lot.w,lot.footprint),dwellingFloorRectangleSumM2:known?rows.reduce((n,r)=>n+r.rectangleM2,0):null,
  grossBuildingAreaM2:null,usableAreaM2:null,legacyRoomKeys:units.map(u=>u.home),floors:rows,...unknownRights()};
}
// A proposed floor is only dimensionally admissible, never an authority or an
// entitlement. Require every previous numbered address to remain exactly once.
export function reviewFloorProposal(existing,proposal){
 if(!existing||!proposal||proposal.floorKey!==existing.floorKey||!positive(proposal.grossAreaM2)||
    !Number.isFinite(proposal.commonAreaM2)||proposal.commonAreaM2<0||!Array.isArray(proposal.rooms))return {ok:false,reason:'invalid-floor'};
 const ids=proposal.rooms.map(r=>r?.homeId);
 if(ids.some(id=>!existing.legacyRoomKeys.includes(id))||
    new Set(ids).size!==ids.length||existing.legacyRoomKeys.some(id=>!ids.includes(id)))return {ok:false,reason:'legacy-address-mapping'};
 if(proposal.rooms.some(r=>!positive(r.usableAreaM2)))return {ok:false,reason:'unknown-room-area'};
 const assigned=proposal.rooms.reduce((n,r)=>n+r.usableAreaM2,proposal.commonAreaM2);
 if(assigned>proposal.grossAreaM2+1e-9)return {ok:false,reason:'area-overflow'};
 return {ok:true,unallocatedM2:proposal.grossAreaM2-assigned,geometryVerified:false,rightsVerified:false,mayActivate:false};
}
export function summarizeDistricts(regions,records){
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,city:r.cityId,state:r.stateId,planningPopulation:r.population,planningHousingUnits:r.housingUnits,mappedBuildings:0,legacyNumberedRooms:0,knownRectangleSumM2:0,unknownAreaBuildings:0,actualAvailable:null,actualOccupants:null}]));
 const unmatched=[],seen=new Set();
 for(const {district,review} of records){
  if(!review||seen.has(review.door))throw Error('duplicate or missing building');
  seen.add(review.door);
  const row=districts.get(district);if(!row){unmatched.push(review.door);continue;}
  row.mappedBuildings++;row.legacyNumberedRooms+=review.legacyRoomKeys.length;
  if(review.dwellingFloorRectangleSumM2===null)row.unknownAreaBuildings++;else row.knownRectangleSumM2+=review.dwellingFloorRectangleSumM2;
 }
 return {coverage:'named-urban-and-explicit-rural-catalogue-only',districts:[...districts.values()],unmatched,mappedBuildings:seen.size,actualAvailable:null};
}
