// Original terminal hall route observations + candidate room geometry, never
// convert local render coordinates/painted chairs into actual floor area,
// certified accessibility, passenger capacity or opening status.
import {createHash} from 'node:crypto';
import {terminals,hasOrdinaryRail,ordinaryRailGate} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {flightGate} from '../../site/city2d-aviation.js';
import {terminalWayfinding,terminalAccessStatus} from '../../site/city2d-terminal.js';
import {terminalAccessCounter,blocker} from '../../site/city2d-geometry.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {width,originY} from '../../site/city2d-region.js';
import {territories} from '../../site/city2d-territories.js';
import {createFloorPlanCandidate} from './xl-map-02-d-floorplan.mjs';
import {renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const eq=(a,b)=>h(a)===h(b);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const districts=territories.filter(t=>t.tier==='district');
// Literal original subway() entry/exit coordinates from site/city2d.js;
// service and ordinary railway gate points come from their original exports.
const originalEntry=Object.freeze([420,470]),originalExit=Object.freeze([420,499]);
function hallRoom(station){
 const gate=station.mode==='航空'?flightGate:metro2Gate;
 const room={service:[gate.x,gate.y],exit:originalExit,'terminal-access':terminalAccessCounter.point};
 if(station.mode==='高铁'&&hasOrdinaryRail(station.name))room.ordinaryRail=[ordinaryRailGate.x,ordinaryRailGate.y];
 return room;
}
function observeHall(station,world,roomKey){
 const room=hallRoom(station),passable=(x,y)=>!blocker(roomKey,x,y,world,true);
 const route=(from,to)=>{
  if(!passable(...from)||!passable(...to))return {path:null,reachable:false};
  const path=findFootPath(from,to,{width:world.w,maxNodes:4000,passable,cell:10}),last=path.at(-1);
  return {path:last&&Math.hypot(last[0]-to[0],last[1]-to[1])<29?path:null,reachable:!!last&&Math.hypot(last[0]-to[0],last[1]-to[1])<29};
 };
 const from=terminalAccessCounter.point,entryToCounter=route(originalEntry,from),targets=terminalWayfinding(station,room);
 const paths=new Map(targets.map(t=>[t.id,route(from,t.point)]));
 // Same original owner terminalAccessStatus callback and native route engine,
 // limited to hall floor 1 and same original fixture collision frame.
 const access=terminalAccessStatus(station,room,1,point=>{
  const target=targets.find(t=>eq(t.point,point));return target?paths.get(target.id).reachable:false;
 });
 if(!access)return null;
 return {scope:'original-terminal-hall-local-route-observation-v1',coordinateFrame:'original-indoor-render-units-not-architectural-metres',roomKey,floor:1,originalEntry,originalCounter:from,entryToCounter,
  originalTargets:access.entries.map(e=>({id:e.id,label:e.name,point:e.point,reachable:e.reachable,path:paths.get(e.id).path})),limit:access.limit,
  actualHallFloorAreaM2:null,actualWaitingPlaces:null,actualEquipment:null,actualAccessibleLift:null,actualAccessibleToilet:null,actualPlatformAccess:null,actualOperatingCapacity:null,formalWriteAuthorized:false};
}
export function collectTerminalHallCandidateEvidence(world,survey,{revision}={}){
 if(!world?.at||typeof revision!=='string'||survey?.districts?.length!==296||survey.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only')throw Error('wrong D source');
 const rows=new Map(districts.map(d=>[d.id,{districtId:d.id,cityId:d.parentId,terminals:[]}]));
 const by=new Map(survey.districts.flatMap(d=>d.buildings.map(b=>[b.id,{d,record:b}]))),unresolved=[];
 for(const s of terminals){
  const tile=world.at(s.i*width+300,originY(s.j)+200),id='metro-'+tile?.key,o=by.get(id),lot=tile?.lots?.find(l=>l.plotId===id),door=tile?.stops?.[id];
  if(!o||!lot||!tile.terminal||tile.terminal.mode!==s.mode||tile.terminal.city!==s.city||o.record.terminalMode!==s.mode||!Array.isArray(door)||!eq(door.slice(0,2),o.record.originalDoorWorld)){
   unresolved.push({mode:s.mode,city:s.city,id,reason:'original-terminal-geometry-or-mode-unverified'});continue;
  }
  const hall=observeHall(s,world,id+':1'),plan=createFloorPlanCandidate(o.record);
  if(!hall||!plan||!['terminal','airport'].includes(plan.programme)||plan.originalDoorId!==id)throw Error('invalid original terminal plan or hall');
  const floors=plan.existingEnvelopeGeometryFits?plan.existingPlateFloorPlans:plan.unplacedAlternative?.levelPlans;
  if(!floors?.length)throw Error('no candidate terminal programme');
  rows.get(o.d.district).terminals.push({id,mode:s.mode,originalFootprintRectWorld:o.record.footprintRectWorld,originalMarkerWorld:o.record.originalDoorWorld,originalFootprintM2:o.record.footprintM2,sourceDistrictId:o.d.district,sourceTileKey:tile.key,hall,plan,
   candidatePlacement:plan.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',candidateGrossM2:floors.reduce((n,f)=>n+f.grossM2,0),candidateWaitingRoomM2:floors.flatMap(f=>f.rooms.filter(r=>r.use==='waiting')).reduce((n,r)=>n+r.areaM2,0),
   actualOperatingCapacity:null,activationEligible:false,formalWriteAuthorized:false});
 }
 const districtsOut=[...rows.values()].map(r=>{const core={scope:'terminal-hall-candidate-evidence-district-v1',revision,...r,actualOperatingCapacity:null,formalWriteAuthorized:false};return {...core,digest:h(core)}});
 const core={scope:'terminal-hall-candidate-evidence-national-v1',revision,districts:districtsOut,originalTerminalRegistryRecords:terminals.length,unresolved,formalWriteAuthorized:false};
 return {...core,digest:h(core)};
}
export function renderTerminalHallEvidenceSvg(record){
 const hall=record?.hall;if(!hall||hall.formalWriteAuthorized!==false||record.activationEligible!==false)return null;
 const path=r=>r?.path?.length?'<polyline fill="none" stroke="#26966c" stroke-width="4" points="'+r.path.map(p=>p.join(',')).join(' ')+'"/>':'';
 const point=(p,label)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="6" fill="#ba5d22"/><text x="'+(p[0]+8)+'" y="'+(p[1]-8)+'" font-size="14">'+esc(label)+'</text>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="840" height="560" viewBox="0 0 840 560" style="max-width:100%;height:auto" role="img" aria-label="original terminal hall local route evidence"><rect width="840" height="560" fill="#edf1f5"/><text x="24" y="45" font-size="18">原站厅本层路线 · '+esc(record.id)+'</text><text x="24" y="72" font-size="14">局部渲染坐标，不是建筑平方米或实际客流容量</text><rect x="26" y="199" width="788" height="325" fill="#fff" stroke="#203341" stroke-width="2"/>'+path(hall.entryToCounter)+point(hall.originalEntry,'原进站点')+point(hall.originalCounter,'原问询台')+hall.originalTargets.map(t=>path(t)+point(t.point,t.label+(t.reachable?' 已核本层路线':' 未核路线'))).join('')+'</svg>';
}
// Snapshot reader binds the exact national and district digest once and does
// not recreate map/terminal candidates for a layer preview.
export function createTerminalEvidenceReader(evidence,expectedDigest){
 if(evidence?.scope!=='terminal-hall-candidate-evidence-national-v1'||evidence.digest!==expectedDigest||evidence.formalWriteAuthorized!==false||evidence.districts.length!==296)throw Error('wrong evidence pin');
 const {digest,...core}=evidence;if(h(core)!==digest)throw Error('evidence digest mismatch');
 const rows=new Map(evidence.districts.map(r=>[r.districtId,structuredClone(r)]));if(rows.size!==296)throw Error('duplicate district');
 return Object.freeze({read(q){const r=rows.get(q?.districtId);if(!r||q.revision!==evidence.revision||q.expectedDigest!==expectedDigest||q.expectedDistrictDigest!==r.digest)return null;const {digest,...body}=r;if(h(body)!==digest)return null;const record=r.terminals.find(t=>t.id===q.originalId);if(!record)return null;const {plan,...publicRecord}=record;
  return {...publicRecord,candidateFloorSvg:q.includeCandidateSvg?renderCandidateFloorSVG(plan,record.candidatePlacement,1):null,originalHallSvg:q.includeOriginalSvg?renderTerminalHallEvidenceSvg(record):null};}});
}
