import {npcHousehold} from './city2d-vehicle-owner.js';
// Street NPC cars and public-transit boarding. Cars stay at real bays and
// never summon; players may take over a regular street car in person.
import {parkingBays,layout,throughLane,onRoad} from './city2d-streets.js';
import {national} from './city2d-grid.js';
import {rail,railClock,railY} from './city2d-corridors.js';
import {models,transitPassengerDoorSides,transitDoorSlots} from './city2d-vehicles.js';
import {catalog} from './city2d-catalog.js';
import {column,row} from './city2d-region.js';
import {colors} from './city2d-fleet.js';
import {streetBusPassengerDoor} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2-own-civil-portal-solid-v1-contact-episode-r1072-v1-retained-junction-live-signal-v1-quiet-queue-cue-v1-ambient-bus-pace-v1-shared-door-v1';

export const NPC_CAR_CYCLE_MS=28000;
export const NPC_TRANSIT_CYCLE_MS=24000;

const hash=s=>{
 let n=2166136261;
 for(const ch of String(s||''))n=Math.imul(n^ch.charCodeAt(0),16777619);
 return n>>>0;
};

const CIVILIAN_BASE_SHAPES=['compact','sedan','suv','wagon','van','truck'];
const BLOCKED_KITS=new Set(['taxi','hail','police','command','ambulance','school','rescue','engine','ranger','tow','tarp','relief','wedding']);
const BLOCKED_BODIES=new Set(['bus','coach','school','minibus','tour','freight','heavy','tractor','tank']);

export function npcCarFootprint(shape='sedan'){
 const spec=models[shape]||models.sedan;
 return {halfLength:spec[0],halfWidth:spec[1]};
}

export function civilianStreetShapes(bayLength=126){
 const maxHalf=Math.max(30,(Number(bayLength)||126)/2-1);
 const shapes=[...CIVILIAN_BASE_SHAPES];
 for(const [style,spec] of Object.entries(catalog)){
  if(!spec||spec.group<1||spec.group>5)continue;
  if(BLOCKED_KITS.has(spec.kit)||BLOCKED_BODIES.has(spec.body))continue;
  shapes.push(style);
 }
 return shapes.filter(shape=>{
  const {halfLength}=npcCarFootprint(shape);
  return halfLength<=maxHalf;
 });
}

export function npcStreetCarLook(seed,bayLength=126){
 const pool=civilianStreetShapes(bayLength);
 const n=hash(seed);
 const shape=pool[n%pool.length]||'sedan';
 const color=colors[(n>>>7)%colors.length]||'#c45b3a';
 // Subtle optional roof/stripe finish; most cars stay plain paint.
 const livery=((n>>>18)%5)===0?1+((n>>>23)%4):0;
 return {shape,color,livery,...npcCarFootprint(shape)};
}

export function isSpecialStreetShape(shape){
 const spec=catalog[shape];
 if(!spec)return false;
 if(spec.group>=8)return true;
 if(BLOCKED_KITS.has(spec.kit))return spec.kit!=='taxi'&&spec.kit!=='hail';
 if(spec.group===6||BLOCKED_BODIES.has(spec.body)&&['bus','coach','school','minibus','tour'].includes(spec.body))return true;
 return false;
}
const lerp=(a,b,t)=>a+(b-a)*t;
const walkStep=ms=>Math.sin(ms/82)*2.6;

export function cityBusDoorSides(){
 return transitPassengerDoorSides('公交');
}
export function railDoorSides(mode='有轨电车'){
 return transitPassengerDoorSides(mode);
}
export function cityBusDoorSlots(){
 return transitDoorSlots('公交');
}

export function tramPose(tile,ms,dir=1){
 if(!tile?.avenue?.tram)return null;
 const clock=railClock(ms,dir);
 const f=Math.min(1,Math.max(0,(clock.phase-4)/12));
 const travel=f*f*(3-2*f)*1260;
 const u=((631+(4-(tile.avenue.n||0))*840+travel*dir)%1260+1260)%1260;
 if(u>=840)return null;
 const open=clock.waiting?Math.min(1,clock.phase*2,(4-clock.phase)*2):0;
 const doors=tile.avenue.station&&Math.abs(u-631)<1?open:0;
 return {x:tile.x+u,y:tile.y+railY(dir),u,dir,doors,waiting:clock.waiting,phase:clock.phase,mode:'有轨电车'};
}

function bayWorld(tile,bay){
 return {x:tile.x+bay.x,y:tile.y+bay.y,heading:bay.dir===1?0:Math.PI,length:bay.length,dir:bay.dir};
}

function doorBeside(car){
 const side=1;
 const hw=18;
 return {
  x:car.x-side*hw*Math.sin(car.heading),
  y:car.y+side*hw*Math.cos(car.heading)
 };
}

function sidewalkNear(tile,x,y){
 const {cy}=layout(tile);
 return {x,y:tile.y+cy+(y>=tile.y+cy?1:-1)* (36+18)};
}

function carCycle(ms,seed){
 const t=((ms+(seed%NPC_CAR_CYCLE_MS))+NPC_CAR_CYCLE_MS)%NPC_CAR_CYCLE_MS;
 if(t<5000)return {phase:'walk',u:t/5000};
 if(t<7000)return {phase:'board',u:(t-5000)/2000};
 if(t<17000)return {phase:'drive',u:(t-7000)/10000};
 if(t<19000)return {phase:'park',u:(t-17000)/2000};
 if(t<21000)return {phase:'alight',u:(t-19000)/2000};
 return {phase:'leave',u:(t-21000)/7000};
}

function transitCycle(ms,seed){
 const t=((ms+(seed%NPC_TRANSIT_CYCLE_MS))+NPC_TRANSIT_CYCLE_MS)%NPC_TRANSIT_CYCLE_MS;
 if(t<6000)return {phase:'wait',u:t/6000};
 if(t<8000)return {phase:'board',u:(t-6000)/2000};
 if(t<16000)return {phase:'ride',u:(t-8000)/8000};
 if(t<18000)return {phase:'alight',u:(t-16000)/2000};
 return {phase:'leave',u:(t-18000)/6000};
}

const LANE_FOLLOW_GAP=32;

function carBody(car){
 const heading=car.heading??car.angle??(Number.isFinite(car.c)?Math.atan2(car.s||0,car.c):0);
 const fallback=npcCarFootprint(car.shape||car.style||'sedan');
 return {
  x:car.x,y:car.y,c:Math.cos(heading),s:Math.sin(heading),
  halfLength:car.halfLength||fallback.halfLength,halfWidth:car.halfWidth||fallback.halfWidth
 };
}

export function npcCarOverlaps(a,b,pad=4){
 if(!a||!b||![a.x,a.y,b.x,b.y].every(Number.isFinite))return false;
 const A=carBody(a),B=carBody(b);
 const dx=B.x-A.x,dy=B.y-A.y;
 const along=Math.abs(dx*A.c+dy*A.s),across=Math.abs(-dx*A.s+dy*A.c);
 if(along<=A.halfLength+B.halfLength+pad&&across<=A.halfWidth+B.halfWidth+pad)return true;
 const alongB=Math.abs(dx*B.c+dy*B.s),acrossB=Math.abs(-dx*B.s+dy*B.c);
 return alongB<=A.halfLength+B.halfLength+pad&&acrossB<=A.halfWidth+B.halfWidth+pad;
}

function occupiedHit(pose,occupied,pad=4){
 return (occupied||[]).some(other=>other&&npcCarOverlaps(pose,other,pad));
}

// Remember the selected bay only for this tile's current parking stay.
// An arrival, alighting, departure on foot, return and boarding span two
// animation cycles. No player position or persistent ownership is stored.
const parkedBays=new WeakMap();
// Anonymous legacy-map visuals only; never a vehicle title or persisted owner.
// World-scoped keys survive recreation of an identical legacy tile at a seam.
// Changed geometry and the rebuilt side must not inherit a stale legacy pose.
const legacyCarScopes=new WeakMap(),legacyCarTiles=new WeakMap();
function legacyCarMemory(tile,scope,id,geometry,ms,carry){
 let map=null;
 if(scope&&typeof scope==='object'){
  map=legacyCarScopes.get(scope);
  if(!map){map=new Map();legacyCarScopes.set(scope,map)}
 }
 const raw=map?map.get(id):legacyCarTiles.get(tile);
 // Only the host's immediately prior actual painted same-scene road
 // hull can bridge a forward source catch-up. Exact prior and current
 // source anchors plus unchanged topology are required. Never use a stale
 // old visual cache for a cold entry, hidden scene or clock rollback.
 const carried=!!(national&&raw&&carry?.routes instanceof Set&&carry.routes.has(id)&&
  Number.isFinite(carry.advance)&&carry.advance>=0&&carry.advance<=250&&raw.at===carry.fromClock&&
  ms===carry.toClock&&ms>=raw.at&&(ms-raw.at>30000||carry.restoring===true));
 const prior=raw&&raw.geometry===geometry&&ms>=raw.at&&(ms-raw.at<=30000||carried)?raw:null;
 return {prior,carriedMs:prior&&carried?carry.advance:null,save(state){
  state={...state,at:ms,geometry};
  if(!map){legacyCarTiles.set(tile,state);return}
  map.delete(id);map.set(id,state);
  while(map.size>256)map.delete(map.keys().next().value)
 },drop(){if(map)map.delete(id);else legacyCarTiles.delete(tile)}}
}
function advanceLegacyCar(previous,next,claimed,look,dt){
 const stopped={...previous,spin:0,yielding:true};
 // A newly observed car may already be touching the previous hull. A
 // stopped contact is preferable to hiding or teleporting this visible car.
 if(next.yielding&&next.selfParked&&!previous.selfParked||
    occupiedHit(previous,claimed,4)||
    (next.selfParked?bayTaken(next,claimed,look):occupiedHit(next,claimed,10)))
  return {car:stopped,held:true};
 const dx=next.x-previous.x,dy=next.y-previous.y,distance=Math.hypot(dx,dy);
 // A yield search can propose an earlier spot on its lane. Do not reverse
 // a visible progressing car to that stale sample simply to avoid traffic.
 if(!previous.selfParked&&!next.selfParked&&
    dx*Math.cos(previous.heading)+dy*Math.sin(previous.heading)<-.5)
  return {car:stopped,held:true};
 const limit=Math.max(0,dt)*.14;
 const step=Math.min(distance,limit);
 if(distance>.001&&step<=0)return {car:stopped,held:true};
 const count=Math.max(1,Math.ceil(step/4));
 let safe=previous;
 for(let i=1;i<=count;i++){
  const fraction=distance?Math.min(1,step/distance*i/count):1;
  const pose={...next,x:previous.x+dx*fraction,y:previous.y+dy*fraction,
   selfParked:fraction===1&&next.selfParked};
  if(occupiedHit(pose,claimed,4))return {car:{...safe,spin:0,yielding:true},held:true};
  safe=pose
 }
 if(step+1e-6<distance)return {car:{...safe,driverInside:previous.driverInside||next.driverInside,
  selfParked:false,yielding:true},held:true};
 return {car:next,held:false}
}
function bayTaken(bay,occupied,look){
 const body={...bay,...look};
 return occupied.some(other=>{
  if(!other)return false;
  // The adjacent through lane is not part of the parking manoeuvre.
  // Keep the full buffer for other parking claims, and test the real
  // vehicle footprint (including bus width) for passing road traffic.
  const passing=other.route&&!other.selfParked&&(other.kind==='car'||other.kind==='bus');
  return npcCarOverlaps(body,other,passing?0:16);
 });
}

function pickFreeBay(tile,slots,preferred,occupied,look){
 const order=[preferred,...slots.map((_,i)=>i).filter(i=>i!==preferred)];
 for(const index of order){
  const bay=bayWorld(tile,slots[index]);
  if(!bayTaken(bay,occupied,look))return bay;
 }
 return null;
}

function laneBlocked(pose,occupied){
 return (occupied||[]).some(other=>{
  if(!other||!npcCarOverlaps(pose,{...other,halfLength:(other.halfLength||npcCarFootprint(other.shape||other.style||'sedan').halfLength)+LANE_FOLLOW_GAP/2},2))return false;
  return true;
 });
}

// The retained national-map car animation can only link two actual
// same-side, forward bays. Its existing straight lane/parking excursion is
// not evidence for a U-turn, a cross-median trip, or a new parking space.
const lawfulBayGeometry=new WeakMap();
function lawfulBayTransfer(tile,start,end,look,geometry){
 if(!start||!end||start.dir!==end.dir||Math.abs(start.dir)!==1||
    start.y!==end.y||(end.x-start.x)*start.dir<2*look.halfLength+4)return false;
 let cached=lawfulBayGeometry.get(tile);
 if(!cached||cached.geometry!==geometry){cached={geometry,paths:new Map()};lawfulBayGeometry.set(tile,cached)}
 const key=[start.x,start.y,start.dir,end.x,end.y,look.halfLength,look.halfWidth].join('/');
 if(cached.paths.has(key))return cached.paths.get(key);
 const save=value=>{cached.paths.set(key,value);return value};
 const d=start.dir,lane=slot=>({x:slot.x,y:tile.y+throughLane(tile,slot.x-tile.x,d)});
 const hull=(x,y)=>[-look.halfLength,0,look.halfLength].every(a=>
  [-look.halfWidth,0,look.halfWidth].every(b=>onRoad(tile,x+a,y+b)));
 const path=[start,lane(start),lane(end),end];
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/8));
  for(let j=0;j<=n;j++)if(!hull(lerp(a.x,b.x,j/n),lerp(a.y,b.y,j/n)))return save(false);
 }
 return save(true)
}
function forwardBay(tile,slots,start,occupied,look,geometry){
 return slots.map(slot=>bayWorld(tile,slot)).filter(end=>lawfulBayTransfer(tile,start,end,look,geometry)&&!bayTaken(end,occupied,look))
  .sort((a,b)=>Math.abs(a.x-start.x)-Math.abs(b.x-start.x))[0]??null
}
function yieldDrive(tile,start,end,u,occupied){
 const dir=end.x===start.x&&national?start.dir||1:end.x>=start.x?1:-1,laneDir=national?dir:1;
 let held=u;
 for(let step=0;step<12;step++){
  const x=lerp(start.x,end.x,held);
  const laneY=tile.y+throughLane(tile,x-tile.x,laneDir);
  const pose={x,y:laneY,heading:dir>0?0:Math.PI};
  if(!laneBlocked(pose,occupied)&&!occupiedHit(pose,occupied,6))return {u:held,pose,yielding:held<u-0.001,holdBay:false};
  held=Math.max(0,held-0.08);
 }
 const startLane={x:start.x,y:tile.y+throughLane(tile,start.x-tile.x,laneDir),heading:dir>0?0:Math.PI};
 if(!laneBlocked(startLane,occupied)&&!occupiedHit(startLane,occupied,6))
  return {u:0,pose:startLane,yielding:true,holdBay:false};
 return {u:0,pose:{x:start.x,y:start.y,heading:start.heading??0},yielding:true,holdBay:true};
}

// A shared bus can change route at the hub. Link both sides by physical
// vehicle and scheduled arrival, independent of frame rate and player seat.
export function scheduledBusRiders(buses,phase,clearFootway=null){
 const people=[],onboard=[],handled=new Set();
 if(!Number.isFinite(phase))return {people,onboard,handled};
 for(const b of buses){
  if(!Number.isFinite(b.legElapsed)||!Number.isFinite(b.arrivalPhase)||!b.nextStop||!b.route)continue;
  handled.add(b);
  const vehicle=b.vehicleId??b.route,t=b.legElapsed;
  const rider=(arrival,stop)=>({
   id:'npc-ride-'+vehicle+'-'+Math.round(arrival),vehicle,stop,name:'公交乘客',job:'公交乘客',
   color:'#2f6f62',hat:false,greeting:'我在这站坐公交。',reply:'等车停稳，先下后上。',
   npcMobility:'transit',dir:1,step:0
  });
  const held=b.passengerLayover;
  if(held){
   const {elapsed,name}=held,access=streetBusPassengerDoor(b);
   if(elapsed>=0&&elapsed<2400&&access?.alightOnly&&typeof clearFootway==='function'&&clearFootway(access.standing.x,access.standing.y)===true)
    people.push({...rider(phase-elapsed,name),travel:'下车',step:walkStep(phase),
     x:lerp(access.door.thresholdX,access.standing.x,elapsed/2400),
     y:lerp(access.door.thresholdY,access.standing.y,elapsed/2400)});
   continue;
  }
  if(b.layover)continue;
  const next=rider(b.arrivalPhase,b.nextStop);
  if(!b.stopped||t>=6400){onboard.push(next);continue}
  // NPC visuals require the original surveyed curb/door witness. A legacy
  // player-only fallback to the threshold cannot prove a passenger stands outside.
  if(!b.atStop||![b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite))continue;
  const access=streetBusPassengerDoor(b);
  if(!access||typeof clearFootway!=='function'||clearFootway(access.standing.x,access.standing.y)!==true)continue;
  const {standing,door}=access;
  const place=(person,u,travel)=>people.push({...person,travel,
   x:lerp(standing.x,door.thresholdX,u),y:lerp(standing.y,door.thresholdY,u),step:travel==='候车'?0:walkStep(phase)});
  if(!b.departureOnly&&t<2400&&phase-t>0)place(rider(phase-t,b.atStop),1-t/2400,'下车');
  if(!access.alightOnly&&t>=2400)place(next,Math.max(0,(t-4000)/2400),t<4000?'候车':'上车');
 }
 return {people,onboard,handled}
}

export function sampleNpcStreetMobility({
 busPhase=null,
 tiles=[],crowd=[],ms=0,buses=[],waitingStops=[],metroDoors=0,metroStop=null,clearFootway=()=>true,occupied=[],stolen=[],continuityScope=null,carVisualCarry=null,carClock=undefined,carVisualHold=null
}={}){
 const people=[],cars=[],hidden=new Set();
 const stats={carBoard:0,carAlight:0,carDrive:0,transitWait:0,transitBoard:0,transitRide:0,transitAlight:0};
 const used=new Set();
 const claimed=[...(occupied||[])];
 const stolenIds=stolen instanceof Set?stolen:new Set(stolen||[]);
 const roadCarTime=carClock===undefined?ms:carClock;
 const carClockMissing=carClock!==undefined&&!Number.isFinite(roadCarTime);

 for(const tile of tiles){
  if(!tile||tile.rebuild||tile.lake||tile.avenue)continue;
  const bays=parkingBays(tile);
  const fallback=[{x:598,y:366,length:126,dir:1},{x:730,y:366,length:105,dir:1}];
  const slots=bays.length?bays:fallback;
  const seed=hash(tile.key||tile.x+':'+tile.y);
  const id='npc-car-'+(tile.key||seed);
  const geometry=JSON.stringify([tile.x,tile.y,tile.dy,!!tile.fourLane,!!tile.busCourt,layout(tile),slots.map(q=>[q.x,q.y,q.dir,q.length])]);
  // In the official host the road clock can transiently disappear while
  // NPC-art scheduling continues on another axis. Never seed or advance
  // a local car from that fallback. A confirmed visible prior body may
  // be frozen without manufacturing a driver, trip, or new parking pose.
  if(carClockMissing&&(!national||!(carVisualHold?.routes instanceof Set)||
     !carVisualHold.routes.has(id)||!Number.isFinite(carVisualHold.clock)||stolenIds.has(id)))continue;
  const localCarTime=carClockMissing?carVisualHold.clock:roadCarTime;
  const memory=legacyCarMemory(tile,continuityScope,id,geometry,localCarTime,carVisualCarry);
  const previous=memory.prior;
  if(carClockMissing){
   if(!previous||previous.at!==localCarTime)continue;
   const car={...previous.car,spin:0,yielding:!previous.car.selfParked};
   cars.push(car);claimed.push({...car,halfLength:car.halfLength,halfWidth:car.halfWidth});
   if(previous.inside&&previous.driver?.id){used.add(previous.driver.id);hidden.add(previous.driver.id)}
   memory.save({...previous});continue
  }
  // A four-lane/rural/otherwise absent parking bay is not a cold origin.
  // Existing in-memory visual cars are handled below without relocating
  // them; the old non-national compatibility scene keeps its own bays.
  if(national&&!bays.length&&!previous)continue;
  const dt=previous?memory.carriedMs??Math.min(500,localCarTime-previous.at):0;
  const modelMs=previous?previous.modelMs+dt:localCarTime;
  const cycle=carCycle(modelMs,seed);
  const bayLength=Math.min(...slots.map(slot=>slot.length||126));
  const look=npcStreetCarLook(hash('look:'+id+':'+(tile.key||seed)),bayLength);
  const journey=Math.floor((modelMs+seed%NPC_CAR_CYCLE_MS)/NPC_CAR_CYCLE_MS);
  const arriving=['park','alight','leave'].includes(cycle.phase);
  const stay=journey+Number(arriving);
  const prev=parkedBays.get(tile);
  const choose=n=>{
   const held=prev?.stay===n?slots.findIndex(q=>tile.x+q.x===prev.x&&tile.y+q.y===prev.y):-1;
   const preferred=held>=0?held:((seed+n)%slots.length+slots.length)%slots.length;
   return pickFreeBay(tile,slots,preferred,claimed,look);
  };
  let bay=previous?.journey===journey?previous.bay:
   previous?.journey===journey-1?previous.other:choose(journey);
  if(!bay)continue;
  // Cold admission may choose another *actual* free starting bay with
  // a real forward exit. Never change a car's established visible bay.
  if(national&&bays.length&&!previous&&!forwardBay(tile,slots,bay,claimed,look,geometry)){
   const start=slots.map(slot=>bayWorld(tile,slot)).find(p=>!bayTaken(p,claimed,look)&&forwardBay(tile,slots,p,claimed,look,geometry));
   if(start)bay=start;
  }
  const other=previous?.journey===journey?previous.other:
   (national?forwardBay(tile,slots,bay,claimed,look,geometry):choose(journey+1))||bay;
  const owner=npcHousehold(column(tile.x+420),row(tile.y+280),tile.place?.area?.city??tile.place?.city,seed);
  const ownerId='local-'+owner.i+'-'+owner.j+'-'+(owner.family*3);
  if(national&&(!bays.length||!lawfulBayTransfer(tile,bay,other,look,geometry))&&!stolenIds.has(id)){
   // Without a proven forward connection the actual parked car remains
   // available at its established bay. Do not create a trip/driver or
   // replace an existing crowd occupant. A formerly visible body is
   // retained in place, never flashed onto a later arbitrary bay.
   const car=previous?.car?{...previous.car,spin:0,yielding:!previous.car.selfParked}:
    {...look,...bay,route:id,id,npcOwned:true,owner,ownerId,driverId:id,special:false,selfParked:true,driverInside:false};
   if(!previous&&bayTaken(car,claimed,look))continue;
   cars.push(car);claimed.push({...car,halfLength:car.halfLength,halfWidth:car.halfWidth});
   if(car.driverInside&&previous?.driver){
    used.add(previous.driver.id);hidden.add(previous.driver.id)
   }
   memory.save({car:{...car},person:previous?.person??null,driver:previous?.driver??null,
    inside:!!car.driverInside,phase:'parked',modelMs,journey,bay,other:bay});
   continue;
  }
  const driver=previous?.driver&&!used.has(previous.driver.id)?previous.driver:
   crowd.find(p=>p&&!p.child&&!p.modelOnly&&!used.has(p.id)&&Math.hypot(p.x-(tile.x+420),p.y-(tile.y+280))<380)
   ||{id,name:'街坊司机',job:'司机',color:'#3d6b8a',dir:1,step:0};
  used.add(driver.id);
  const door=doorBeside(bay);
  const curb=sidewalkNear(tile,door.x,door.y);
  const stamp=extra=>({
   ...look,route:id,id,npcOwned:true,owner,ownerId,driverId:driver.id,special:false,
   ...extra
  });
  let car=stamp({...bay,selfParked:true,driverInside:false});
  let person={...driver,id:driver.id,npcMobility:'car'};

  if(stolenIds.has(id)){
   memory.drop();
   let pose=bay;
   if(cycle.phase==='drive')pose=yieldDrive(tile,bay,other,cycle.u,claimed).pose;
   else if(arriving)pose=other;
   const slotCurb=sidewalkNear(tile,pose.x,pose.y);
   person.x=slotCurb.x;person.y=slotCurb.y;
   person.dir=slotCurb.x>=pose.x?1:-1;
   person.step=0;
   person.travel='站在人行道';
   person.greeting=person.greeting||'我开的车停在街边车位，用完会开回来。';
   person.reply=person.reply||'上车前我会先走到车门边。';
   people.push(person);
   continue;
  }

  const parkPose=slot=>stamp({...slot,selfParked:true,driverInside:cycle.phase==='park'});
  if(cycle.phase==='walk'){
   person.x=lerp(curb.x-40,door.x,cycle.u);
   person.y=lerp(curb.y,door.y,cycle.u);
   person.dir=door.x>=person.x?1:-1;
   person.step=walkStep(ms);
   person.travel='走向车辆';
  }else if(cycle.phase==='board'){
   person.x=lerp(door.x,bay.x,cycle.u);
   person.y=lerp(door.y,bay.y,cycle.u);
   person.step=cycle.u<1?walkStep(ms):0;
   person.travel='上车';
   if(cycle.u>.85)hidden.add(person.id);
   car=stamp({...bay,selfParked:true,driverInside:hidden.has(person.id)});
  }else if(cycle.phase==='drive'){
   hidden.add(person.id);
   const yielded=yieldDrive(tile,bay,other,cycle.u,claimed);
   car=stamp({...car,...yielded.pose,selfParked:!!yielded.holdBay,spin:yielded.holdBay?0:ms/40,yielding:yielded.yielding,driverInside:true});
  }else if(arriving){
   const slot=other;
   car=parkPose(slot);
   if(cycle.phase==='park')hidden.add(person.id);
   else if(cycle.phase==='alight'){
    const slotDoor=doorBeside(slot),slotCurb=sidewalkNear(tile,slotDoor.x,slotDoor.y);
    person.x=lerp(slot.x,slotDoor.x,cycle.u);
    person.y=lerp(slot.y,slotDoor.y,cycle.u);
    person.travel='下车';
    person.step=walkStep(ms);
    car.driverInside=cycle.u<.35;
    void slotCurb;
   }else{
    const slotDoor=doorBeside(slot),slotCurb=sidewalkNear(tile,slotDoor.x,slotDoor.y);
    person.x=lerp(slotDoor.x,slotCurb.x+36,cycle.u);
    person.y=lerp(slotDoor.y,slotCurb.y,cycle.u);
    person.travel='离开车辆';
    person.step=walkStep(ms);
    car.driverInside=false;
   }
  }
  let held=false;
  if(previous){
   const result=advanceLegacyCar(previous.car,car,claimed,look,dt);
   car=result.car;held=result.held;
   if(held&&national&&!previous.person){
    // The parked-only state did not board a driver. A failed next
    // plan cannot materialise that occupant or move the actual bay.
    const prior={...previous.car,spin:0,yielding:!previous.car.selfParked};
    used.delete(driver.id);hidden.delete(driver.id);
    cars.push(prior);claimed.push({...prior,halfLength:prior.halfLength,halfWidth:prior.halfWidth});
    memory.save({...previous,car:prior});continue
   }
   if(held){
    // Keep this driver tied to the same visual car while its phase waits.
    // A partial movement must not materialize a roadside driver.
    person={...previous.person};
    hidden.delete(driver.id);
    if(car.driverInside||previous.inside)hidden.add(person.id)
   }
  }else if(car&&(car.selfParked?bayTaken(car,claimed,look):occupiedHit(car,claimed,10))){
   // A not-yet-visible car may wait for a free bay; never remove a
   // vehicle that has already been rendered in this continuous scene.
   hidden.delete(person.id);continue
  }
  if(car.selfParked&&(prev?.stay!==stay||prev.x!==car.x||prev.y!==car.y))parkedBays.set(tile,{stay,x:car.x,y:car.y});
  cars.push(car);claimed.push({...car,halfLength:car.halfLength,halfWidth:car.halfWidth});
  person.greeting=person.greeting||'我开的车停在街边车位，用完会开回来。';
  person.reply=person.reply||'上车前我会先走到车门边。';
  const inside=hidden.has(person.id);
  if(!inside)people.push(person);
  // The base resident is replaced by this single mobility projection, even
  // while standing beside the car. The caller removes the base projection.
  hidden.add(driver.id);
  const effective=held?previous.phase:cycle.phase;
  if(effective==='board')stats.carBoard++;
  if(effective==='drive')stats.carDrive++;
  if(effective==='alight')stats.carAlight++;
  memory.save({car:{...car},person:{...person},driver:{...driver},inside,phase:effective,
   modelMs:held?previous.modelMs:modelMs,journey:held?previous.journey:journey,
   bay:held?previous.bay:bay,other:held?previous.other:other});
 }

 // Moving poses have no curb. Never derive a passenger position from a passing hull.
 const scheduled=scheduledBusRiders(buses||[],busPhase,clearFootway);
 stats.transitRide+=scheduled.onboard.length;
 for(const rider of scheduled.people){
  people.push(rider);
  stats[rider.travel==='候车'?'transitWait':rider.travel==='上车'?'transitBoard':'transitAlight']++;
 }
 const stopBuses=(buses||[]).filter(b=>!scheduled.handled.has(b)&&b?.stopped&&b.atStop&&
  [b.footX,b.footY,b.doorX,b.doorY].every(Number.isFinite))
  .map(bus=>({bus,access:streetBusPassengerDoor(bus)})).filter(b=>b.access&&clearFootway(b.access.standing.x,b.access.standing.y)===true);
 for(const tile of tiles){
  if(!tile||tile.lake)continue;
  const seed=hash('transit-'+(tile.key||tile.x));
  const cycle=transitCycle(ms,seed);
  const owns=(x,y)=>column(x)===column(tile.x)&&row(y)===row(tile.y);
  const heldBus=stopBuses.find(b=>owns(b.access.standing.x,b.access.standing.y));
  const bus=heldBus?.bus,busAccess=heldBus?.access;
  const waiting=waitingStops.find(p=>p&&owns(p.x,p.y));
  const tram=tile.avenue?.tram?tramPose(tile,ms,1):null;
  const platform=bus?{...busAccess.standing,mode:'公交',vehicle:bus}
   :waiting?{x:waiting.x,y:waiting.y,mode:'公交',vehicle:null}
   :tram&&tile.avenue.station?{x:tile.x+631,y:tile.y+rail.mid+rail.platform,mode:'有轨电车',vehicle:tram}
   :metroStop&&owns(metroStop.x,metroStop.y)
    ?{x:metroStop.x,y:metroStop.y,mode:'地铁',vehicle:{doors:metroDoors,x:metroStop.x,y:metroStop.y}}
    :null;
  if(!platform)continue;
  const sides=platform.mode==='公交'?cityBusDoorSides():railDoorSides(platform.mode);
  if(platform.mode==='公交'&&!sides.includes(1))continue;
  const id='npc-ride-'+(tile.key||seed);
  const rider={
   id,name:'候车乘客',job:platform.mode+'乘客',color:'#2f6f62',hat:false,
   greeting:'我在站台等车，停稳开门再上。',reply:'公交只开右侧前后门，电车和地铁两边都能上。',
   npcMobility:'transit',dir:1,step:0
  };
  const doorsOpen=platform.mode==='公交'
   ?!!bus&&!busAccess.alightOnly
   :platform.mode==='有轨电车'?platform.vehicle.doors>=.6
   :metroDoors>=.6;
  if(!platform.vehicle||cycle.phase==='wait'||!doorsOpen&&cycle.phase==='board'){
   rider.x=platform.x;rider.y=platform.y;rider.travel='候车';rider.step=0;
   stats.transitWait++;
   people.push(rider);
  }else if(cycle.phase==='board'){
   const vx=busAccess?.door.thresholdX??platform.vehicle.x??platform.x,vy=busAccess?.door.thresholdY??platform.vehicle.y??platform.y;
   rider.x=lerp(platform.x,vx,cycle.u);rider.y=lerp(platform.y,vy,cycle.u);
   rider.travel='上车';rider.step=walkStep(ms);
   stats.transitBoard++;
   people.push(rider);
  }else if(cycle.phase==='ride'){
   stats.transitRide++;
   // Hidden while riding with the vehicle; the moving bus/tram is the visible ride.
  }else if(cycle.phase==='alight'){
   const vx=busAccess?.door.thresholdX??platform.vehicle.x??platform.x,vy=busAccess?.door.thresholdY??platform.vehicle.y??platform.y;
   rider.x=lerp(vx,platform.x,cycle.u);rider.y=lerp(vy,platform.y+(tram&&!bus?10:0),cycle.u);
   rider.travel='下车';rider.step=walkStep(ms);
   stats.transitAlight++;
   people.push(rider);
  }else if(platform.mode==='地铁'){
   // Exit along a clear pavement and return before the next waiting cycle.
   // The outside gate is not a train door on the neighbouring traffic lane.
   let reach=0;
   for(const sign of [1,-1]){
    for(let d=2;d<=48;d+=2){
     const u=platform.x+sign*d;
     if(!owns(u,platform.y)||!clearFootway(u,platform.y))break;
     if(d>Math.abs(reach))reach=sign*d;
    }
    if(reach===48)break;
   }
   rider.x=platform.x+reach*(1-Math.abs(2*cycle.u-1));rider.y=platform.y;
   rider.dir=Math.sign(reach)*(cycle.u<.5?1:-1)||1;
   rider.travel=reach?'出站':'候车';rider.step=reach?walkStep(ms):0;
   people.push(rider);
  }else{
   const direction=bus?Math.sign(bus.footX-bus.doorX):0;
   rider.x=platform.x+(direction?0:lerp(0,48,cycle.u));rider.y=platform.y+(direction?lerp(0,48,cycle.u):0);
   rider.travel='出站';rider.step=walkStep(ms);
   people.push(rider);
  }
 }

 return {people,cars,hidden,stats,onboard:scheduled.onboard};
}

export function hijackSeatPose(vehicle){
 if(!vehicle||![vehicle.x,vehicle.y].every(Number.isFinite))return null;
 return {x:vehicle.x,y:vehicle.y,heading:vehicle.angle??vehicle.heading??0};
}

export function sidewalkSafeFromTraffic(place){
 return place!=='road';
}
