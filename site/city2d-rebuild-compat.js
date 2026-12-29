// Geometry projection only. No storage writes, permissions, inventory changes,
// vehicle reservations or gameplay actions. The caller owns identity and must
// keep each actor's pose and rollback copy in its original private scope.
import {bayId,expectRevision,requireId,requirePin,unitId,verifyLot} from './city2d-map-contract.js';
import {blocker} from './city2d-geometry.js';
import {blockKey,streetRow} from './city2d-grid.js';
import {seats} from './city2d-nation-data.js';
import {floorClear} from './city2d-rebuild-physics.js';
import {housingSlots} from './city2d-rebuild-housing.js';

const positive = n => Number.isSafeInteger(n) && n>0;
const coordinate = n => Number.isFinite(n) && n>=0 && n<=Number.MAX_SAFE_INTEGER;
const point = p => Array.isArray(p) && p.length===2 && p.every(coordinate);
const same = (a,b) => Array.isArray(b) && a.length===b.length && a.every((v,i)=>v===b[i]);
const validId = value => {
  try {return requireId(value)===value} catch {return false}
};
const deny = () => false;
class Rejected extends Error {}
function check(ok,reason) {
  if (!ok) throw new Rejected(reason);
}
function readonly(value) {
  if (value && typeof value==='object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) readonly(v);
  }
  return value;
}
const snapshot = value => readonly(structuredClone(value));
const noWrites = {writes:0,authorizesWrite:false};
const failed = e => ({ok:false,...noWrites,reason:e instanceof Rejected ? e.message : 'source-unavailable'});

function parseAddress(value) {
  const m = validId(value) && /^([a-z]+(?:-[a-z0-9]+)*)(?:#([1-9]\d{0,2})0([1-4])|:([1-9]\d{0,2}))?$/.exec(value);
  check(m,'invalid-address');
  const [,door,floor,slot,alias] = m;
  const room = slot ? floor+'0'+slot : null;
  return {door,level:Number(floor??alias??1),room,home:room ? unitId(door,room) : null};
}

function validPose(p) {
  return p?.mode==='national-63' && coordinate(p.x) && coordinate(p.y) &&
    (p.version===1 && p.scene==='street' || p.version===2 &&
      (['street','auto','drive'].includes(p.scene) || p.scene==='indoor' && validId(p.locationId) && positive(p.floor)));
}

// Callbacks are synchronous, scoped readers for the same immutable snapshot.
// A missing, asynchronous or indeterminate permission can never grant entry.
export function createRebuildCompatibility(options) {
  return projector(options);
}

// A later child (or rollback) has a complete previous physical snapshot.
// The IDs of new buildings and rooms must come from that snapshot, never the
// target ledger. Historical market metadata still belongs to its own reader.
export function createRevisionCompatibility({sourcePin,readSourcePin=()=>sourcePin,previousLot,...options}={}) {
  const old=snapshot(requirePin(sourcePin));
  if (typeof previousLot!=='function' || typeof readSourcePin!=='function' ||
      requirePin(options.pin).revision===old.revision ||
      options.sourceRevision!=null && options.sourceRevision!==old.revision)
    throw Error('two distinct pinned map revisions required');
  return projector({...options,sourceRevision:old.revision},{pin:old,readPin:readSourcePin,locate:previousLot});
}

function priorBuilding(prior,id,legacy) {
  const lot=prior.locate(id);
  if (!lot || lot.id!==id || lot.plotId!==id) return null;
  const {district,point,spec,source}=verifyLot(lot);
  const {levels,use}=spec,keys=[];
  if (spec.kind==='housing') for (let f=1;f<=levels;f++) {
    for (const u of housingSlots(spec,f)) if (u.room) keys.push(unitId(id,u.room));
  }
  const old={id,district,point,levels,use,keys,spec,rural:source?.rural===true};
  const record=id.startsWith('xlb-') ? null : legacy?.(id);
  if (record?.marketUnit!=null) {
    check(record.id===id && record.district===district && keys.includes(record.marketHome),'market-address-conflict');
    old.marketUnit=record.marketUnit;
    old.marketCity=record.marketCity;
    old.marketHome=record.marketHome;
  }
  return old;
}

// A passenger terminal and its new urban waiting hall use the same text
// identifier in two different namespaces. Only the old terminal had a ticket
// gate. The original map owner supplies terminal(id) = originalTerminal(map,id).
// Never infer this station from a measured lot, a name or an indoor vector.
function originalEntrance(old,hall,terminal) {
  const station=terminal?.(old.id);
  check(station?.kind==='station' && station.id===old.id && station.room===old.id+':1' &&
    station.district===old.district && station.name===old.name && station.mode===old.terminalMode &&
    ['高铁','航空'].includes(station.mode) && Number.isInteger(station.city) &&
    seats[station.city] && old.district.startsWith(seats[station.city].id+'-') &&
    (old.city==null || old.city===station.city) &&
    station.i===old.tileI && station.j===old.tileJ && station.i===Math.floor(old.point[0]/840) &&
    station.j===streetRow(old.point[1]) && station.id==='metro-'+blockKey(station.i,station.j) &&
    same(old.point,station.point) && Array.isArray(old.rect) && old.rect.length===4 &&
    same(old.rect,station.rect),'unverified-station');
  check(hall?.id===old.id && hall.plotId===old.id && hall.district===old.district &&
    hall.name===old.name && hall.spec.use===old.use && hall.source?.terminalMode===station.mode &&
    hall.spec.type===(station.mode==='航空'?'airport':'terminal'),'unverified-waiting-hall');
  verifyLot(hall);
  return snapshot(station);
}

function projector({
  pin,readPin=()=>pin,sourceRevision,legacy,locate,marker,parking,floorPlan,streetClear,
  indoorClear,authorize=deny,relocateStreet,marketDoor,verifyRecord=deny,vehicleSize,
  terminal,authorizeTerminal=deny,aliasDoor
}={},prior=null) {
  const bound = snapshot(requirePin(pin)), revision = bound.revision;
  const verifyRevision = () => {
    try {
      expectRevision(readPin(),bound);
      if (prior) expectRevision(prior.readPin(),prior.pin);
    }
    catch {throw new Rejected('stale-map-revision')}
  };
  function guarded(fn) {
    try {
      verifyRevision();
      const answer = fn();
      verifyRevision();
      return answer;
    } catch (error) {return failed(error)}
  }
  function backup(kind,data) {
    return readonly({kind,pin:bound,sourceRevision,...(prior?{sourcePin:prior.pin}:{}),original:snapshot(data)});
  }
  // Return the original owner payload, never apply it to storage or gameplay.
  function undo(rollback) {
    if (!rollback || rollback.sourceRevision!==sourceRevision ||
        !['pose','batch'].includes(rollback.kind)) return null;
    try {
      expectRevision(rollback.pin,bound);
      if (prior) expectRevision(rollback.sourcePin,prior.pin);
      else if (rollback.sourcePin) return null;
      const data=rollback.original;
      if (rollback.kind==='pose' ? !validPose(data) : !sourceRevision || data?.sourceRevision!==sourceRevision) return null;
      return structuredClone(data);
    } catch {return null}
  }

  function mapping(address) {
    const parsed = parseAddress(address), {door,home,room,level}=parsed;
    const old = prior ? priorBuilding(prior,door,legacy) : legacy(door);
    check(old?.id===door && validId(old.district) && point(old.point),'legacy-source-unavailable');
    const oldTop = Math.max(old.levels??0,old.accessibleLevels??0);
    check(positive(oldTop) && level<=oldTop,'legacy-floor-unavailable');
    // A private supplemental address keeps its source key and old owner
    // scope. The target is an already allocated building, never a synthetic
    // lot with a second ID. Revision-to-revision moves cannot use aliases.
    const canonical = prior ? null : aliasDoor?.(door);
    const mapped = canonical!=null;
    if (mapped) check(/^(?:road|front)-/.test(door) && !old.marker && !old.terminalMode &&
      validId(canonical) && canonical.startsWith('xlb-') && !locate(door),'invalid-door-alias');
    const building = locate(canonical??door);
    if (!prior && /^metro-(0|[1-9]\d*)$/.test(door) && !old.marker) {
      check(!home && level===1,'station-floor-unavailable');
      const gate=originalEntrance(old,building,terminal);
      check(streetClear(...gate.point)===true,'unreachable-station');
      return {old,gate,ref:{...parsed,kind:'station',stationId:door,district:old.district,
        buildingId:null,point:[...gate.point]}};
    }
    check(!old.marker || !building,'ambiguous-station');
    const station = !building && old.marker===true && /^metro-(0|[1-9]\d*)$/.test(door) && marker?.(door);
    const target = building || station;
    check(target?.id===(canonical??door) && target.district===old.district && point(target.point),'target-unavailable');
    check(streetClear(...target.point)===true,'unreachable-door');
    let plan=null,unit=null;
    if (station) check(!home && level===1,'marker-has-no-interior');
    else {
      verifyLot(building);
      const spec = building.spec;
      check(building.plotId===(canonical??door) && level<=spec.levels,'target-floor-unavailable');
      check(!old.use || spec.use===old.use,'target-use-conflict');
      if (home) {
        check(Array.isArray(old.keys) && old.keys.includes(home) && spec.kind==='housing','unknown-home');
        plan=floorPlan(spec,level);
        const matches=plan.units?.filter(u=>u.room===room && u.floor===level && u.slot===Number(room.at(-1)));
        check(matches?.length===1 && plan.rooms.some(r=>r.unit===room && r.slot===matches[0].slot),'target-home-unavailable');
        unit=matches[0];
      }
    }
    return {old,building,plan,unit,ref:{...parsed,district:old.district,buildingId:building?.id??null,
      ...(mapped?{targetHome:home?unitId(canonical,room):null}:{}),point:[...target.point]}};
  }
  function resolve(address) {
    return guarded(()=>({ok:true,...mapping(address).ref}));
  }

  function project(pose,{home=null,actorId=null}={}) {
    check(validPose(pose),'invalid-pose');
    check(prior ? pose.mapRevision===sourceRevision &&
      (pose.mapManifestDigest==null || pose.mapManifestDigest===prior.pin.manifestDigest) :
      pose.mapRevision==null || pose.mapRevision!==revision && pose.mapRevision===sourceRevision,'unexpected-pose-revision');
    const base = {version:2,mode:'national-63',mapRevision:revision};
    if (prior) base.mapManifestDigest=bound.manifestDigest;
    if (coordinate(pose.at)) base.at=pose.at;
    function street([x,y],reason) {
      return {ok:true,reason,pose:{...base,scene:'street',x,y}};
    }
    if (pose.scene==='drive') throw new Rejected('driving-owner-required');
    if (pose.scene!=='indoor') {
      // Do not restart an old route, ticket or vehicle command. Street points
      // are never interpreted as indoor coordinates, even inside a new wall.
      if (streetClear(pose.x,pose.y)===true) return street([pose.x,pose.y],'same-street');
      const p=relocateStreet?.(pose.x,pose.y);
      check(point(p) && streetClear(...p)===true,'street-replanning-required');
      return street(p,'relocated-street');
    }

    // Never let an indoor station snapshot re-enter through the independent
    // waiting-hall owner while switching between two measured map revisions.
    check(!prior || pose.kind!=='station','station-owner-required');
    const visit=pose.locationId.startsWith('rural-visit/');
    const location=visit ? pose.locationId.slice('rural-visit/'.length) : pose.locationId;
    const parsed=parseAddress(location);
    const alias=!prior && !visit && /^metro-(0|[1-9]\d*):1$/.test(location);
    check(visit ? parsed.room==='101' && (!home || location===home) : parsed.door===location || alias,
      'invalid-indoor-location');
    const level=pose.floor, door=parsed.door;
    const {old,building,gate,ref,unit,plan:primary}=mapping(visit ? location : home??(door+':'+level));
    check((!alias && pose.kind!=='station') || gate,'invalid-station-pose');
    check(ref.door===door && (!home || ref.home===home) && (!visit || old.rural===true),'mismatched-home');
    const {streetX,streetY}=pose;
    if (streetX!=null || streetY!=null || visit || prior || building && building.id!==door) {
      check(coordinate(streetX) && coordinate(streetY) &&
        Math.hypot(streetX-old.point[0],streetY-old.point[1])<29,'mismatched-original-door');
    }
    if (gate) {
      check(!visit && !home && level===1 && pose.mapManifestDigest==null,'invalid-station-pose');
      if (streetX!=null) check(streetClear(streetX,streetY)===true,'unreachable-station');
      // Retain an authorized visual return only. The old station controller
      // owns this floor, its transport actions and all tickets independently.
      if (validId(actorId) && !blocker(gate.room,pose.x,pose.y,null,true) &&
          authorizeTerminal({station:gate,actorId,pose})===true) {
        return {ok:true,reason:'same-station-interior',pose:{...base,scene:'indoor',kind:'station',
          locationId:door,floor:1,x:pose.x,y:pose.y,streetX:gate.point[0],streetY:gate.point[1]}};
      }
      return street(ref.point,'station-entrance');
    }
    if (!building) return street(ref.point,'station-entrance');
    const {spec}=building;
    const duplex=ref.room==='101' && (old.rural || prior && old.spec.type==='detached') &&
      old.levels===2 && spec.type==='detached' && level===2;
    check((ref.level===level || duplex) && level<=spec.levels,'mismatched-floor');
    if (prior) check(level<=old.levels &&
      floorClear(old.spec,floorPlan(old.spec,level),[pose.x,pose.y]),'blocked-source-interior');
    const allowed=authorize({building,level,home:ref.home,actorId,pose,visit});
    if (allowed!==true) return street(ref.point,'public-door-only');
    const plan=duplex || !primary ? floorPlan(spec,level) : primary;
    const destination=duplex ? plan.rooms.find(r=>r.unit===ref.room && r.slot===unit.slot)?.point :
      unit ? unit.entry : level===1 ? plan.entry : plan.core;
    check(point(destination) && floorClear(spec,plan,destination) &&
      (!indoorClear || indoorClear(plan,...destination)===true),'blocked-interior');
    const [x,y]=destination;
    return {ok:true,reason:ref.home ? 'same-home' : 'same-floor',pose:{...base,scene:'indoor',x,y,
      locationId:building.id,floor:level,streetX:ref.point[0],streetY:ref.point[1]}};
  }
  function restore(pose,options) {
    if (!validPose(pose)) return failed(new Rejected('invalid-pose'));
    const rollback=backup('pose',pose);
    return {...guarded(()=>project(rollback.original,options)),rollback};
  }

  function dwelling(kind,record) {
    const {id,assetId=id,city,unit,home,homeId=home}=record;
    check(validId(assetId) && (home==null || home===homeId),'invalid-asset');
    const listed=unit!=null;
    if (listed) {
      check(Number.isSafeInteger(unit) && unit>=0 && Number.isSafeInteger(city) && city>=0,'invalid-market-unit');
      if (kind==='title') {
        check(positive(record.serial) && record.serial===record.homeRevision,'stale-title');
      } else check(positive(record.until),'invalid-lease');
    }
    // Before room bindings, legacy leases named a market building only.
    // Preserve that exact scope and its first-floor entrance. Never turn
    // the lease into a title or issue a #101 key, even on a listed tower.
    const whole=kind==='lease' && listed && !['door','floor','home','homeId','room'].some(k=>Object.hasOwn(record,k));
    const address=whole ? marketDoor?.(unit) : homeId;
    const {old,building,ref}=mapping(address);
    check(building?.spec.kind==='housing' && (whole || ref.home),'unbound-home');
    if (listed) check(old.marketUnit===unit && old.marketCity===city &&
      (whole || ref.home===old.marketHome),'market-address-conflict');
    const expected={district:ref.district,door:ref.door,room:ref.room,floor:ref.level,floorKey:ref.door+':'+ref.level};
    for (const [key,value] of Object.entries(expected)) {
      check(!Object.hasOwn(record,key) || record[key]===value,'conflicting-address-fields');
    }
    const scope=whole ? 'building' : record.exclusiveScope ?? 'unit';
    check(['unit','floor','building'].includes(scope),'ambiguous-tenure-scope');
    return {id,assetId,...ref,exclusiveScope:scope};
  }

  function mapBay(record) {
    const {id,vehicleId,buildingId,parkingId,targetParkingId,vehicleParking:old}=record;
    check([vehicleId,buildingId,parkingId,targetParkingId].every(validId),'invalid-parking-assignment');
    check(record.vehicleInstanceId==null || vehicleId===record.vehicleInstanceId,'mismatched-vehicle');
    if (old) check(old.status==='parked' && !old.pickup && old.key===parkingId && positive(old.revision) &&
      Number.isSafeInteger(old.at) && old.at>=0 && Number.isSafeInteger(old.pose?.x) &&
      Number.isSafeInteger(old.pose?.y) && Number.isFinite(old.pose?.angle),'unsettled-vehicle');
    const building=locate(buildingId), bay=parking?.(targetParkingId);
    check(building?.id===buildingId && bay?.id===targetParkingId && bay.buildingId===buildingId &&
      bay.district===building.district && (!record.district || record.district===bay.district),'unknown-bay');
    verifyLot(building);
    const ordinal=Number(targetParkingId.split('/').at(-1)), rect=building.bays[ordinal-1];
    check(rect && targetParkingId===bayId(buildingId,ordinal) && Array.isArray(bay.rect) &&
      same(rect,bay.rect) && same([rect[0]+rect[2]/2,rect[1]+rect[3]/2],bay.point),'mismatched-bay');
    if (prior) {
      const previous=prior.locate(buildingId);
      check(parkingId===targetParkingId && previous?.id===buildingId &&
        previous.district===building.district && verifyLot(previous).bays[ordinal-1],'previous-bay-unavailable');
    }
    check((bay.occupied==null || bay.occupied===false) && bay.assignedTo==null,'occupied-bay');
    const [x,y]=bay.point.map(Math.round);
    const angle=({N:0,S:Math.PI,W:Math.PI/2,E:-Math.PI/2})[building.facing];
    const size=vehicleSize?.(record);
    if (old || vehicleSize) {
      check(point(size) && size.every(n=>n>0),'missing-vehicle-dimensions');
      const [dx,dy]=rect[2]>rect[3] ? size : [size[1],size[0]];
      check(x-dx>=rect[0] && x+dx<=rect[0]+rect[2] &&
        y-dy>=rect[1] && y+dy<=rect[1]+rect[3],'vehicle-too-large');
    }
    // Only a proposed anchor. The old foot receipt, pickup and driving proof
    // are tied to the earlier topology and may never be replayed at this bay.
    return {id,vehicleId,parkingId,targetParkingId,buildingId,district:bay.district,
      proposedPose:size ? {x,y,angle} : null,requiresOwnerRevalidation:true};
  }

  function planMigration(input) {
    return guarded(()=>{
      check(validId(sourceRevision) && sourceRevision!==revision &&
        sourceRevision===input?.sourceRevision,'stale-source-revision');
      const rollback=backup('batch',input);
      const {addresses=[],actors=[],titles=[],leases=[],parkingAssignments=[]}=rollback.original;
      check([addresses,actors,titles,leases,parkingAssignments].every(Array.isArray),'invalid-batch');
      const seen=new Set(), tenures=new Map();
      function unique(kind,id) {
        check(validId(id),'invalid-record-id');
        const key=kind+'/'+id;
        check(!seen.has(key),'duplicate-'+kind);
        seen.add(key);
      }
      function records(kind,rows,convert) {
        return Array.from(rows,r=>{
          unique(kind,r?.id);
          check(verifyRecord(kind,r,{sourceRevision,pin:bound})===true,'unverified-'+kind);
          return convert(r);
        });
      }
      function tenure(kind,rows) {
        return records(kind,rows,record=>{
          const item=dwelling(kind,record);
          unique('asset',item.assetId);
          const group=tenures.get(item.buildingId) ?? [];
          const conflict=group.some(p=>p.exclusiveScope==='building' || item.exclusiveScope==='building' ||
            p.level===item.level && (p.exclusiveScope==='floor' || item.exclusiveScope==='floor' || p.room===item.room));
          check(!conflict,'conflicting-tenure');
          group.push(item);
          tenures.set(item.buildingId,group);
          return item;
        });
      }
      const result={ok:true,...noWrites,pin:bound,sourceRevision,rollback,
        addresses:Array.from(addresses,address=>{
          unique('address',address);
          return {address,...mapping(address).ref};
        }),
        actors:records('actor',actors,r=>{
          const {pose,reason}=project(r.pose,{home:r.home,actorId:r.id});
          return {id:r.id,pose,reason};
        }),
        titles:tenure('title',titles),
        leases:tenure('lease',leases),
        parkingAssignments:records('parking',parkingAssignments,r=>{
          unique('vehicle',r.vehicleId);
          unique('old-bay',r.parkingId);
          unique('target-bay',r.targetParkingId);
          return mapBay(r);
        })
      };
      return readonly(result);
    });
  }
  return Object.freeze({resolve,restore,undo,planMigration});
}
