// One private, read-only observation. Map consumers supply capabilities, never
// records from the caller. No cached people, movement, entry, or economic writes.
import {expectRevision,mapFormat,requireId,requirePin,routeMetres,segmentId,unitId,verifyLot} from './city2d-map-contract.js';
import {contains,directions} from './city2d-rebuild-block.js';
import {createFloorVisit} from './city2d-rebuild-floor.js';
import {floorClear} from './city2d-rebuild-physics.js';
import {housingFloor,housingSlots} from './city2d-rebuild-housing.js';
import {serviceFloor,isRetailStore} from './city2d-rebuild-services.js';

// read({epochId,epochAt,cid,generation,worldVersion,worldMs,ordinal | uid},pin)
// passes only that identity and time to readPerson. The returned verified
// frame repeats them and pin. addresses use {district,door,homeId?,floor?}.
// plan.target and actual.target name an address role independently. Outdoor
// points are world coordinates, indoor points are floor-local coordinates.
// A verified walk is the owner's observed prefix {points,streets,distanceM,
// progress}. A verified crossing has {action,district,door,street,entry,floor}
// for the current observed transition, never an old or pending event.
const roles=['home','work','school','shop'];
const role=v=>roles.includes(v) ? v : null;
const byRole=fn=>Object.fromEntries(roles.map(key=>[key,fn(key)]));
const positive=n=>Number.isSafeInteger(n) && n>0;
const fraction=n=>Number.isFinite(n) && n>=0 && n<=1 ? n : null;
const point=p=>Array.isArray(p) && p.length===2 && [p[0],p[1]].every(Number.isFinite);
const same=(a,b)=>point(a) && point(b) && a.every((v,i)=>v===b[i]);
const id=s=>{
  try {return requireId(s)===s} catch {return false}
};
function streetId(value) {
  if(!id(value))return false;
  try {
    const [kind,a,b,...rest]=value.split('/');
    return kind==='street'&&!!a&&!!b&&!rest.length&&segmentId(decodeURIComponent(a),decodeURIComponent(b))===value;
  } catch {return false}
}
const floorPlan=(spec,floor)=>spec.kind==='housing'?housingFloor(spec,floor):serviceFloor(spec,floor);
const flags={writes:0,rightsAuthority:false,authorizesMovement:false};
const deny=code=>({ok:false,code,...flags});

function subject(q) {
  if(!id(q?.epochId)||!id(q.cid)||![q.epochAt,q.generation,q.worldVersion,q.worldMs].every(positive)||
     q.worldMs<q.epochAt || (q.uid!=null ? !id(q.uid)||q.ordinal!=null : !positive(q.ordinal)||q.ordinal>25000000))
    return null;
  const {epochId,epochAt,cid,generation,worldVersion,worldMs}=q;
  return Object.freeze({epochId,epochAt,cid,generation,worldVersion,worldMs,
    ...(q.uid==null ? {ordinal:q.ordinal} : {uid:q.uid})});
}

// An exact existing unit is required even in a one-family numbered building.
// A retained unnumbered door has its own address and never acquires #101.
function address(kind,ref,lot) {
  if(!lot) return null;
  const {spec,district,id:door}=lot;
  let floor=ref.floor??null,homeId=null;
  if(kind==='home') {
    if(spec.kind!=='housing')return null;
    homeId=ref.homeId;
    const room=spec.unnumbered ? null : id(homeId) && homeId.slice(door.length+1);
    if(spec.unnumbered ? homeId!==door : !/^[1-9]\d{0,2}0[1-4]$/.test(room)||unitId(door,room)!==homeId)
      return null;
    const level=room===null?1:Number(room.slice(0,-2));
    if(level>spec.levels || floor!==null&&level!==floor || !housingSlots(spec,level).some(u=>u.room===room))
      return null;
    floor=level;
  } else if(spec.kind!=='service' || kind==='school'&&spec.use!=='education' ||
     kind==='shop'&&!isRetailStore(spec) || floor!==null&&(!positive(floor)||floor>spec.levels))return null;
  return {district,door,floor,homeId,point:[...lot.point]};
}

function visit(place,pos) {
  if(!place||!pos)return {atDoor:null,inside:null,atAddress:null};
  const inside=pos.scene==='indoor'&&pos.district===place.district&&pos.door===place.door;
  return {atDoor:pos.scene==='street'&&same(pos.point,place.point),inside,
    atAddress:inside && (place.homeId ? place.homeId===pos.homeId : place.floor===null||pos.floor===place.floor)};
}

// Report only original owner facts. A station arrival or shift start is never
// evidence of current physical presence at a school, shop, workplace or home.
function commute(f,q) {
  if(f?.contract!=='actual-commute-evidence-v1'||f.actualEvidenceOnly!==true||
     f.worldMs!==q.worldMs||f.worldVersion!==q.worldVersion)return null;
  const select=(v,keys)=>v && id(v.stage) ? Object.fromEntries(['stage',...keys]
    .filter(k=>id(v[k])||Number.isSafeInteger(v[k])).map(k=>[k,v[k]])) : null;
  return {actualEvidenceOnly:true,physicalPosition:null,rail:select(f.rail,['line','from','to']),
    connection:select(f.rail?.connection,['station','fromLine','toLine']),
    arrival:select(f.arrival,['station','line','arrivalWorldMs']),
    workplace:select(f.workplace,['worksite','checkedInWorldMs']),
    attendance:select(f.attendance,['siteId','worldMs'])};
}

// A dedicated capability owns the underground position. Ignore any alleged
// train, station, or passage in the caller's input or in a ground sample.
// Until an exit has been acknowledged, neither side may claim ground arrival.
function journeyPosition(sample,query,pin) {
  if(sample?.verified!==true||!['epochId','epochAt','cid','generation','worldMs'].every(k=>sample[k]===query[k]))
    throw Error('journey subject mismatch');
  expectRevision(sample.pin,pin);
  if(sample.state==='absent'&&sample.position===null)return undefined;
  if(sample.state==='handoff'&&sample.position===null)return null;
  const {stage,status,point:xy,depthM,lineId,stationId,toId}=sample.position??{};
  if(sample.state!=='present'||!['enter','platform','ride','exit','passage','transfer'].includes(stage)||
     !point(xy)||!Number.isFinite(depthM)||depthM<0||![status,lineId,stationId].every(id)||
     (toId!==null&&!id(toId)))throw Error('invalid journey observation');
  // A verified interchange stays underground with no selected train.
  // The waiting and boarding stages belong to the destination platform.
  if(stage==='transfer'&&(depthM<12||toId!==null||!['walking','lift','paused'].includes(status)))
    throw Error('invalid interchange observation');
  return {scene:stage==='passage'?'passage':'metro',stage,status,point:[...xy],depthM,lineId,stationId,toId};
}

// pin() is synchronous. All other callbacks may be async. clear must confirm
// the entire street segment for this revision, including dynamic restrictions.
// authorize is scoped to the requesting principal by its owner. No callbacks
// may infer access from a floor, an address, or a scheduled appointment.
export function createRebuildActivity({pin,locate,route,clear,authorize,readPerson,readJourney}={}) {
  if((readJourney!=null&&typeof readJourney!=='function')||![pin,locate,route,clear,authorize,readPerson].every(fn=>typeof fn==='function'))
    throw Error('missing activity reader');
  async function read(input,expected) {
    const query=subject(input);
    if(!query)return deny('invalid-subject');
    const {revision,manifestDigest}=requirePin(expected);
    const bound=Object.freeze({...mapFormat,revision,manifestDigest});
    const check=()=>expectRevision(pin(),bound);
    async function call(fn,...args) {
      check();
      const data=await fn(...args);
      check();
      return data;
    }
    const allowed=async (action,detail={})=>
      await call(authorize,Object.freeze({action,query,pin:bound,...detail}))===true;
    const lots=new Map();
    async function lookup(ref) {
      if(!id(ref?.district)||!id(ref.door))return null;
      const {district,door}=ref;
      if(!lots.has(door)){
        const lot=await call(locate,district,door,bound);
        if(lot?.id!==door||lot.district!==district)return null;
        lots.set(door,verifyLot(lot));
      }
      const lot=lots.get(door);
      return lot.district===district?lot:null;
    }
    async function pass(a,b,purpose,streets=[]) {
      return await call(clear,[...a],[...b],bound,{purpose,streets})===true;
    }
    // A trusted movement owner supplies the travelled prefix. Never count a
    // route proposal, an elapsed timetable, or an endpoint-only jump as travel.
    async function path(row,from,to,purpose) {
      if(!row||!Array.isArray(row.points)||!row.points.length||!row.points.every(point)||
         !same(row.points[0],from)||!same(row.points.at(-1),to)||
         row.mode!=null&&row.mode!=='walk'||!Array.isArray(row.streets)||!row.streets.length||
         !row.streets.every(streetId))return null;
      const points=Array.from(row.points,p=>[...p]),streets=Object.freeze([...row.streets]);
      const distanceM=routeMetres(points);
      if(!distanceM||!Number.isFinite(row.distanceM)||Math.abs(row.distanceM-distanceM)>1e-6)return null;
      for(let i=1;i<points.length;i++)if(!await pass(points[i-1],points[i],purpose,streets))return null;
      return {points,streets,distanceM};
    }
    async function position(p) {
      if(!point(p?.point))return null;
      const {scene,point:xy}=p;
      if(scene==='street')return await pass(xy,xy,'position')?{scene,point:xy}:null;
      if(scene!=='indoor')return null;
      const lot=await lookup(p);
      if(!lot||!positive(p.floor)||p.floor>lot.spec.levels)return null;
      const {spec}=lot,{district,door,floor}=p;
      // Start with all private doors closed, including the doorway itself.
      // A supplied and authorized private observation may open only its own
      // unit. Coordinates can disprove the claim but cannot create it.
      const homeId=p.homeId??null,visibleUnits=[];
      if(homeId!==null) {
        if(!address('home',{homeId},lot))return null;
        visibleUnits.push(spec.unnumbered?'home':homeId.slice(door.length+1));
      }
      if(!await allowed('enter',{district,door,floor,homeId}))return null;
      const visit=createFloorVisit({lot,level:floor,visibleUnits,point:xy});
      if(!visit)return null;
      if(homeId!==null&&spec.type!=='detached'&&
         !visit.pose().plan.units.some(u=>unitId(door,u.room)===homeId&&contains(u.rect,...xy)))return null;
      return {scene,district,door,floor,homeId,point:xy};
    }
    async function crossing(event,pos) {
      if(!pos||event?.verified!==true||event.floor!==1||!['enter','exit'].includes(event.action))return null;
      const {action,district,door,street,entry}=event;
      const lot=await lookup(event);
      if(!lot||!same(lot.point,street))return null;
      const plan=floorPlan(lot.spec,1);
      const threshold=[lot.spec.frontage/2,lot.spec.depth-8];
      if(!same(entry,plan.entry)||!floorClear(lot.spec,plan,entry,threshold))return null;
      if(action==='enter' ?
        pos.scene!=='indoor'||pos.floor!==1||pos.door!==door||pos.district!==district||!same(pos.point,entry):
        pos.scene!=='street'||!same(pos.point,street)||!await allowed('exit',{district,door,floor:1}))
        return null;
      // Sweep the actual approach up to one unit before body contact.
      // Crossing the wall is a confirmed scene transition, never a route
      // segment through the building's exterior collision rectangle.
      const outside=lot.threshold.map((n,i)=>n+directions[lot.facing][i]*9);
      const path=action==='enter'?[street,outside]:[outside,street];
      if(!await pass(...path,'crossing'))return null;
      return {action,district,door,street,entry,floor:1};
    }
    try {
      if(!await allowed('read'))return deny('access-denied');
      const frame=structuredClone(await call(readPerson,query,bound));
      if(frame?.verified!==true||!Object.keys(query).every(k=>query[k]===frame[k])||
         frame.uid!==query.uid||frame.ordinal!==query.ordinal)return deny('unverified-subject');
      expectRevision(frame.pin,bound);
      const addresses={};
      for(const kind of roles) {
        const ref=frame.addresses?.[kind];
        addresses[kind]=address(kind,ref,await lookup(ref));
      }
      const scheduled=frame.plan,receipts=commute(frame.actual?.commute,query);
      // A live train journey owns the passenger until actual arrival. An old
      // outdoor sample may still be retained by its owner, but cannot be used
      // to walk the passenger across a map during that trip.
      // Never query a compact schedule as if it were an active character.
      let journey;
      if(!receipts?.rail&&frame.actual&&readJourney)
        journey=journeyPosition(await call(readJourney,query,bound),query,bound);
      const observed=receipts?.rail||journey!==undefined?null:frame.actual;
      const pos=journey===undefined?await position(observed?.position):journey;
      const event=await crossing(observed?.crossing,pos);
      const end=pos?.scene==='street'?pos.point:event?.street;
      const walked=observed?.walk;
      const confirmed=end&&walked?.verified===true?
        await path(walked,walked.points?.[0],end,'observed'):null;
      const actual={target:role(observed?.target),position:pos,
        walk:confirmed?{...confirmed,progress:fraction(walked.progress)}:null,
        crossing:event,commute:receipts,
        visits:byRole(kind=>visit(addresses[kind],pos))};
      const target=role(scheduled?.target),place=addresses[target];
      let proposed=null;
      if(place&&pos?.scene==='street'&&!actual.visits[target].atDoor) {
        const result=await call(route,[...pos.point],[...place.point],bound);
        proposed=await path(result,pos.point,place.point,'planned');
      }
      const plan={target,progress:fraction(scheduled?.progress),route:proposed,
        intent:id(scheduled?.intent)?scheduled.intent:null};
      if(!await allowed('read'))return deny('access-denied');
      check();
      return {ok:true,pin:bound,worldMs:query.worldMs,worldVersion:query.worldVersion,addresses,plan,actual,...flags};
    } catch {
      check(); // Reject stale snapshots even if the source also failed.
      return deny('activity-unavailable');
    }
  }
  return Object.freeze({read});
}
