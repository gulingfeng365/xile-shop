// Street NPC private-car and public-transit boarding. Visual only: cars stay
// at real bays, never summon, and never enter anyone's hand.
import {parkingBays,layout,throughLane} from './city2d-streets.js';
import {rail,railClock,railY} from './city2d-corridors.js';
import {transitPassengerDoorSides,transitDoorSlots} from './city2d-vehicles.js';

export const NPC_CAR_CYCLE_MS=28000;
export const NPC_TRANSIT_CYCLE_MS=24000;

const hash=s=>{
 let n=2166136261;
 for(const ch of String(s||''))n=Math.imul(n^ch.charCodeAt(0),16777619);
 return n>>>0;
};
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

export function sampleNpcStreetMobility({
 tiles=[],crowd=[],ms=0,buses=[],metroDoors=0,metroStop=null
}={}){
 const people=[],cars=[],hidden=new Set();
 const stats={carBoard:0,carAlight:0,carDrive:0,transitWait:0,transitBoard:0,transitRide:0,transitAlight:0};
 const used=new Set();

 for(const tile of tiles){
  if(!tile||tile.lake||tile.avenue)continue;
  const bays=parkingBays(tile);
  const fallback=[{x:598,y:366,length:126,dir:1},{x:730,y:366,length:105,dir:1}];
  const slots=bays.length?bays:fallback;
  const seed=hash(tile.key||tile.x+':'+tile.y);
  const bay=bayWorld(tile,slots[seed%slots.length]);
  const other=bayWorld(tile,slots[(seed+1)%slots.length]||slots[0]);
  const cycle=carCycle(ms,seed);
  const id='npc-car-'+(tile.key||seed);
  const owner=crowd.find(p=>p&&!p.child&&!used.has(p.id)&&Math.hypot(p.x-(tile.x+420),p.y-(tile.y+280))<380)
   ||{id,name:'街坊车主',job:'私家车车主',color:'#3d6b8a',dir:1,step:0};
  used.add(owner.id);
  const door=doorBeside(bay);
  const curb=sidewalkNear(tile,door.x,door.y);
  const destDoor=doorBeside(other);
  const destCurb=sidewalkNear(tile,destDoor.x,destDoor.y);
  let car={...bay,shape:'sedan',color:'#c45b3a',route:id,selfParked:true,npcOwned:true};
  let person={...owner,id:owner.id,npcMobility:'car'};

  if(cycle.phase==='walk'){
   person.x=lerp(curb.x-40,door.x,cycle.u);
   person.y=lerp(curb.y,door.y,cycle.u);
   person.dir=door.x>=person.x?1:-1;
   person.step=walkStep(ms);
   person.travel='走向私家车';
   cars.push(car);
  }else if(cycle.phase==='board'){
   person.x=lerp(door.x,bay.x,cycle.u);
   person.y=lerp(door.y,bay.y,cycle.u);
   person.step=cycle.u<1?walkStep(ms):0;
   person.travel='上车';
   stats.carBoard++;
   cars.push(car);
   if(cycle.u>.85)hidden.add(person.id);
  }else if(cycle.phase==='drive'){
   hidden.add(person.id);
   const laneY=tile.y+throughLane(tile,bay.x,1);
   const startX=bay.x,endX=other.x;
   car={...car,x:lerp(startX,endX,cycle.u),y:laneY,heading:endX>=startX?0:Math.PI,selfParked:false,spin:ms/40};
   cars.push(car);
   stats.carDrive++;
  }else if(cycle.phase==='park'){
   hidden.add(person.id);
   car={...other,shape:'sedan',color:'#c45b3a',route:id,selfParked:true,npcOwned:true};
   cars.push(car);
  }else if(cycle.phase==='alight'){
   car={...other,shape:'sedan',color:'#c45b3a',route:id,selfParked:true,npcOwned:true};
   cars.push(car);
   person.x=lerp(other.x,destDoor.x,cycle.u);
   person.y=lerp(other.y,destDoor.y,cycle.u);
   person.travel='下车';
   person.step=walkStep(ms);
   stats.carAlight++;
  }else{
   car={...other,shape:'sedan',color:'#c45b3a',route:id,selfParked:true,npcOwned:true};
   cars.push(car);
   person.x=lerp(destDoor.x,destCurb.x+36,cycle.u);
   person.y=lerp(destDoor.y,destCurb.y,cycle.u);
   person.travel='离开私家车';
   person.step=walkStep(ms);
  }
  person.greeting=person.greeting||'我的车停在街边车位，用完会开回来。';
  person.reply=person.reply||'上车前我会先走到车门边。';
  if(!hidden.has(person.id))people.push(person);
 }

 const stopBuses=(buses||[]).filter(b=>b&&(b.stopped||b.atStop||(b.doors??0)>=.6));
 for(const tile of tiles){
  if(!tile||tile.lake)continue;
  const seed=hash('transit-'+(tile.key||tile.x));
  const cycle=transitCycle(ms,seed);
  const bus=stopBuses.find(b=>Math.abs(b.x-(tile.x+420))<520&&Math.abs(b.y-(tile.y+280))<420)
   ||(buses||[]).find(b=>Math.abs((b.x??0)-(tile.x+420))<520);
  const tram=tile.avenue?.tram?tramPose(tile,ms,1):null;
  const platform=bus?{x:bus.footX??bus.doorX??bus.x,y:bus.footY??bus.doorY??(bus.y+28),mode:'公交',vehicle:bus}
   :tram&&tile.avenue.station?{x:tile.x+631,y:tile.y+rail.mid+rail.platform,mode:'有轨电车',vehicle:tram}
   :metroStop&&Math.hypot((metroStop.x??0)-(tile.x+420),(metroStop.y??0)-(tile.y+280))<500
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
   ?!!(platform.vehicle.stopped||platform.vehicle.atStop||(platform.vehicle.doors??0)>=.6)
   :platform.mode==='有轨电车'?platform.vehicle.doors>=.6
   :metroDoors>=.6;
  if(cycle.phase==='wait'||!doorsOpen&&cycle.phase==='board'){
   rider.x=platform.x;rider.y=platform.y;rider.travel='候车';rider.step=0;
   stats.transitWait++;
   people.push(rider);
  }else if(cycle.phase==='board'){
   const vx=platform.vehicle.x??platform.x,vy=platform.vehicle.y??platform.y;
   rider.x=lerp(platform.x,vx,cycle.u);rider.y=lerp(platform.y,vy,cycle.u);
   rider.travel='上车';rider.step=walkStep(ms);
   stats.transitBoard++;
   people.push(rider);
  }else if(cycle.phase==='ride'){
   stats.transitRide++;
   // Hidden while riding with the vehicle; the moving bus/tram is the visible ride.
  }else if(cycle.phase==='alight'){
   const vx=platform.vehicle.x??platform.x,vy=platform.vehicle.y??platform.y;
   rider.x=lerp(vx,platform.x,cycle.u);rider.y=lerp(vy,platform.y+10,cycle.u);
   rider.travel='下车';rider.step=walkStep(ms);
   stats.transitAlight++;
   people.push(rider);
  }else{
   rider.x=platform.x+lerp(0,48,cycle.u);rider.y=platform.y;
   rider.travel='出站';rider.step=walkStep(ms);
   people.push(rider);
  }
 }

 return {people,cars,hidden,stats};
}

export function hijackSeatPose(vehicle){
 if(!vehicle||![vehicle.x,vehicle.y].every(Number.isFinite))return null;
 return {x:vehicle.x,y:vehicle.y,heading:vehicle.angle??vehicle.heading??0};
}

export function sidewalkSafeFromTraffic(place){
 return place!=='road';
}
