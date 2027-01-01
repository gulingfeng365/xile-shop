// Static, unplaced remote CIVIL airport campus design using the actual
// retained surveyed airfield owner. No scene, route, ticket, asset or
// property is activated. All public and controlled entry paths remain with
// the original airport owner until a new signed geometry migration.
import {metre as m,national} from './city2d-grid.js';
import {airPin} from './city2d-rebuild-air-catalog.js';
import {mapFormat} from './city2d-map-contract.js';
import {airAirport} from './city2d-rebuild-air-airport.js';
import {airfieldPoint,airfieldFrame,runway} from './city2d-rebuild-air-airfield.js';
import {immutable} from './city2d-rebuild-air-geometry.js';
import {measureFloor} from './city2d-rebuild-area.js';
import {floorClear} from './city2d-rebuild-physics.js';

const wall=.25,part=4/m,door=2.5;
const asUnits=values=>values.map(n=>Math.round(n*m));
const rectUnits=([x,y,w,h])=>{const [a,b,c,d]=asUnits([x,y,x+w,y+h]);return [a,b,c-a,d-b];};
const box=(site,[x,y,w,h])=>{
  const a=airfieldPoint(site,x,y),b=airfieldPoint(site,x+w,y+h);
  return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
};
const rectArea=rect=>rect[2]*rect[3]/m**2;
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-6;
const overlap=(a,b)=>a[0]<b[0]+b[2]-1e-6&&a[0]+a[2]>b[0]+1e-6&&a[1]<b[1]+b[3]-1e-6&&a[1]+a[3]>b[1]+1e-6;

// A large terminal should have a real clear lobby and multiple programme
// spaces, not a scaled old icon. All sizes here are game planning choices.
function plan(width,depth,level,gateOffsets){
  const W=width,D=depth,rooms=[],walls=[],fixtures=[],doors=[];
  const addWall=(x,y,w,h)=>{if(w>0&&h>0)walls.push(rectUnits([x,y,w,h]));};
  const gapWall=(from,to,y,gaps)=>{
    let start=from;
    for(const x of [...gaps].sort((a,b)=>a-b)){
      if(x-door/2<start||x+door/2>to)throw Error('invalid terminal opening');
      addWall(start,y,x-door/2-start,wall);start=x+door/2;
    }
    addWall(start,y,to-start,wall);
  };
  const addRoom=(id,kind,x,y,w,h,opening)=>{
    if(w<=0||h<=0)throw Error('invalid airport room');
    const item={id,kind,rect:rectUnits([x,y,w,h]),door:asUnits(opening)};
    rooms.push(item);return item;
  };
  // The outer wall openings and the internal room door gaps are identical
  // in the collision and area geometry.
  addWall(0,wall,wall,D-2*wall);addWall(W-wall,wall,wall,D-2*wall);
  const center=W/2+8,entry=asUnits([center,D-1]),core=asUnits([center,D/2]);
  const streetGaps=level===1?[center]:[];
  gapWall(wall,W-wall,D-wall,streetGaps);
  gapWall(wall,W-wall,0,level===2?gateOffsets.map(q=>q.x):[]);
  if(level===1){
    // Public landside lobby: separate arrival/departure room groups with an
    // 8m central spine and 10m transverse aisle. No actual commercial entry
    // or gate permission is conferred by this geometry.
    const spine=4,mid=D/2,aisle=5;
    let ids=0;
    for(const [left,right] of [[wall,center-spine],[center+spine,W-wall]]){
      const x=left,w=right-left;
      for(const [top,bottom,north] of [[wall,mid-aisle,true],[mid+aisle,D-wall,false]]){
        const y=top,h=bottom-top;
        const label=['departure-lobby','departure-service','arrival-lobby','arrival-service'][ids++];
        const opening=(left+right)/2,doorY=north?bottom+part/2:top-part/2;
        addRoom('public-'+label,label,x,y,w,h,[opening,doorY]);
        const wallY=north?bottom:top-part;
        addWall(left,wallY,opening-door/2-left,part);
        addWall(opening+door/2,wallY,right-opening-door/2,part);
        if(right<=center)addWall(right,top,part,bottom-top+(north?part:0));
        else addWall(left-part,top,part,bottom-top+(north?part:0));
        // Real finite service desks occupy a small, counted rectangle; the
        // room is not filled by stretching furniture with footprint width.
        for(let i=0;i<Math.min(8,Math.floor((w-8)/5));i++){
          const xx=left+3+i*5,yy=north?top+2:bottom-3;
          fixtures.push({kind:'information-counter',room:'public-'+label,rect:rectUnits([xx,yy,2,.8])});
        }
      }
    }
  }else{
    // The north concourse remains an unobstructed shared hall. Each existing
    // native gate gets a separate waiting lounge, without inventing new
    // flights, QR rights, operational capacity, or a new gate owner.
    const y=16+part,h=D-wall-y;
    for(let i=0;i<gateOffsets.length;i++){
      const {x,service,code}=gateOffsets[i],left=i? (x+gateOffsets[i-1].x)/2:wall;
      const right=i+1===gateOffsets.length?W-wall:(x+gateOffsets[i+1].x)/2;
      const roomLeft=left+(i?part:0),roomW=right-roomLeft;
      const room=addRoom('wait-'+code,'controlled-waiting',roomLeft,y,roomW,h,[x,16+part/2]);
      addWall(roomLeft,16,x-door/2-roomLeft,part);
      addWall(x+door/2,16,right-x-door/2,part);
      if(i)addWall(left,y,part,h);
      // 32 explicit seats per service at normal fixed sizes in 4 rows with
      // a generously clear middle aisle; no implied real occupancy.
      for(let row=0;row<4;row++)for(let col=0;col<8;col++){
        const xx=x-5+(col<4?col*.8:3.6+col*.8),yy=y+3+row*1.6;
        if(xx<roomLeft||xx+.55>right)throw Error('airport waiting seat outside room');
        fixtures.push({kind:'waiting-seat',room:room.id,rect:rectUnits([xx,yy,.55,.55])});
      }
      doors.push({service,code,point:asUnits([x,1]),northOpening:asUnits([x,0])});
    }
  }
  // Two aligned vertical cores are explicit fixed geometry; no lift movement
  // or authorization is created. Both levels leave the central aisle clear.
  fixtures.push({kind:'lift-shaft',rect:rectUnits([center-3.7,4,3,3])});
  fixtures.push({kind:'stair-core',rect:rectUnits([center+1,3,2.5,5])});
  const verticalLanding=asUnits([center,8.75]);
  const spec={frontage:W*m,depth:D*m};
  const geometry={rooms,walls,fixtures,entry,core,doors,verticalLanding};
  const metrics=measureFloor(spec,geometry);
  // Check actual collision-free doors, source lobby circulation and the
  // gate-to-concourse path at the existing native clearance radius.
  const lobby=level===1?entry:asUnits([center,10]);
  if(!floorClear(spec,geometry,lobby)||!floorClear(spec,geometry,lobby,verticalLanding))throw Error('blocked airport lobby or aligned vertical landing');
  for(const r of rooms){
    const via=level===1?[r.door[0],core[1]]:[r.door[0],10*m];
    const spine=level===1?core:asUnits([center,10]);
    if(!floorClear(spec,geometry,lobby,spine)||!floorClear(spec,geometry,spine,via)||
      !floorClear(spec,geometry,via,r.door))throw Error('blocked terminal room route '+r.id);
  }
  for(const g of doors){
    if(!floorClear(spec,geometry,g.point,[g.point[0],10*m]))throw Error('blocked remote concourse portal');
  }
  return {level,spec,geometry,metrics,designWaitingSeats:fixtures.filter(f=>f.kind==='waiting-seat').length};
}

const currentPin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,
  revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const measuredBlockConflicts=Object.freeze({'metro-161210542':[2,1,2],'metro-355390876':[3,2,3]});
export function remoteAirportCampusCandidate(id){
  if(!national||m!==24||Object.entries(currentPin).some(([k,v])=>airPin[k]!==v)||
    Object.keys(mapFormat).some(k=>mapFormat[k]!==currentPin[k]))throw Error('exact current surveyed national map required');
  const site=airAirport(id);
  if(!site)return null;
  const natives=site.doors.map(d=>{
    const [u,v]=airfieldFrame(site,d.gate);
    if(!close(v,runway.gateM))throw Error('unexpected original gate frame');
    return {u,service:d.service,code:d.code,gate:d.gate};
  }).sort((a,b)=>a.u-b.u);
  const max=Math.max(60,Math.ceil(Math.max(...natives.map(q=>Math.abs(q.u)))+18));
  const width=max*2,depth=natives.length>=10?64:52,u=-max,v=runway.deckSouthM;
  const footprint=box(site,[u,v,width,depth]),frontageV=v+depth;
  // The current airfield is a high deck over retained road/land. A terminal
  // at its rear must preserve roads below and needs a new support/site
  // review. These are geometric reservations, not building rights.
  const plaza=box(site,[u,frontageV,width,12]);
  const deckHalf=site.lengthM/2+runway.stopwayM;
  const sideWidth=Math.min(deckHalf-max,Math.max(35,Math.min(85,natives.length*4)));
  if(sideWidth<20)throw Error('no adjacent airport campus design reserve');
  const sideDepth=natives.length>=10?52:35;
  const futurePublicTransportParking=box(site,[u-sideWidth,v,sideWidth,sideDepth]);
  const futureServiceAndLogistics=box(site,[max,v,sideWidth,sideDepth]);
  const planningEnvelope=box(site,[-deckHalf,runway.deckNorthM,deckHalf*2,frontageV+26-runway.deckNorthM]);
  const localStreet=box(site,[u,frontageV+12,width,14]);
  if(overlap(footprint,site.deck)||overlap(plaza,site.deck)||overlap(localStreet,site.deck)||
    overlap(footprint,plaza)||overlap(plaza,localStreet)||
    [futurePublicTransportParking,futureServiceAndLogistics].some(r=>[site.deck,footprint,plaza,localStreet].some(q=>overlap(r,q))))throw Error('airport candidate overlaps original deck');
  const gateOffsets=natives.map(q=>({x:q.u-u,service:q.service,code:q.code}));
  const floors=[plan(width,depth,1,gateOffsets),plan(width,depth,2,gateOffsets)];
  const links=natives.map(q=>({service:q.service,code:q.code,existingGate:[...q.gate],
    candidateConcourseDoor:airfieldPoint(site,q.u,v),
    // This is a geometric endpoint correspondence only. Original controlled
    // passage/gate and receipt requirements cannot be bypassed.
    actualPath:null,entryAuthorized:false}));
  const groundPortal=airfieldPoint(site,8,frontageV+6);
  const portalShaft=box(site,[6.5,frontageV+4.5,3,3]);
  const groundRoad=airfieldPoint(site,8,frontageV+19);
  // Physical local curb/road design, not a connection or gameplay authorization.
  let curb=frontageV+12;
  const localStreetSections=[['terminal-side-footway',1,null],['departure-dropoff',2.5,null],
    ['departure-through-lane',3,1],['median',1,null],['arrival-through-lane',3,-1],
    ['arrival-pickup',2.5,null],['outer-footway',1,null]].map(([use,w,localDirection])=>{
      const section={use,sizeM:w,rect:box(site,[u,curb,width,w]),localDirection};curb+=w;return section;
    });
  if(!close(curb,frontageV+26))throw Error('airport street section mismatch');
  const deckAreaM2=rectArea(site.deck),terminalAreaM2=rectArea(footprint);
  const plazaAreaM2=rectArea(plaza),localStreetAreaM2=rectArea(localStreet);
  const conflict=Object.hasOwn(measuredBlockConflicts,id)?Object.freeze([...measuredBlockConflicts[id]]):null;
  const candidate={
    sourcePin:{...currentPin},siteReview:{state:conflict?'blocked-known-measured-block-overlap':'candidate-pending-full-protected-source-screen',
      knownCoreBlockConflicts:conflict,actualGroundClearance:null,actualLandRights:null,mayActivate:false},
    scope:'remote-civil-airport-campus-geometry-candidate-v1',airportId:site.id,city:site.city,
    name:site.name,fieldDistrict:site.fieldDistrict,cityLoungeDistrict:site.district,
    existing:{airportId:site.id,cityEntry:[...site.point],cityRoom:site.terminalRoom,
      fieldShaftId:site.dock.id,fieldShaft:[...site.dock.point],deck:[...site.deck],
      tunnelM:site.tunnel.distanceM,deckM:site.deckM,originalServices:site.doors.map(d=>d.service)},
    terminal:{proposalId:'candidate-air-campus/'+site.id+'/terminal',footprint,
      sizeM:[width,depth],floors,elevationsM:[site.deckM-5,site.deckM],
      sourceGroundDatumM:site.fieldM,siteTerrainVerified:null,operatingCapacity:null},
    landside:{plaza,localStreet,groundPortal,portalShaft,groundRoad,
      candidateElevatedPortalConnection:[groundPortal,airfieldPoint(site,8,frontageV)],
      localStreetSections,candidateFootwayToPortal:[airfieldPoint(site,8,frontageV+12.5),groundPortal],
      actualVerticalConnection:null,existingRoadConnection:null,
      actualPublicEntry:null,actualParkingOrDropoffRights:null},
    futureSideReservations:{publicTransportAndParking:futurePublicTransportParking,serviceAndLogistics:futureServiceAndLogistics,
      actualParkingSpaces:null,actualServiceAccess:null,actualFreightAccess:null,actualTitle:null},
    planningEnvelope,
    links,areaM2:{existingDeck:deckAreaM2,candidateTerminalFootprint:terminalAreaM2,
      candidateTerminalGross:floors.reduce((n,f)=>n+f.metrics.grossM2,0),
      candidatePublicPlaza:plazaAreaM2,candidateLocalStreet:localStreetAreaM2,
      additiveGeometryArea:deckAreaM2+terminalAreaM2+plazaAreaM2+localStreetAreaM2,
      existingRunwayWithinDeck:site.lengthM*runway.widthM,
      proposedSideReserveArea:rectArea(futurePublicTransportParking)+rectArea(futureServiceAndLogistics),
      candidatePlanningEnvelope:rectArea(planningEnvelope),actualAirportLand:null},
    designWaitingSeats:floors.reduce((n,f)=>n+f.designWaitingSeats,0),
    actualCapacity:null,actualTitle:null,actualStructuralSupport:null,actualPlacement:null,
    signedRevision:null,mayActivate:false,formalWriteAuthorized:false
  };
  return immutable(candidate);
}
