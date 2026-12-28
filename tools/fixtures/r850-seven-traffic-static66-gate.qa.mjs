// Actual R850 candidate public function slices, exact synthetic cross-guard scenarios.
// No browser, network, production account, or write. This is targeted V8 evidence, not formal traffic acceptance.
export default function check(){
 const result=(()=>{
const busBodies={'公交':[240,60,72],'大巴':[264,60,84]};
const transitSize={
 '高铁':[406,52,56],'航空':[300,226,97],
 ...busBodies, '有轨电车':[132,46,61],
 '地铁':[344,54,68], '城际':[398,56,71], '渡轮':[168,54,36]
};
function streetBusAccess(v,mode='公交'){
 if(!v?.bus||!v.stopped||!v.atStop||![v.x,v.y,v.angle,v.doorX,v.doorY].every(Number.isFinite))return null;
 const [length,width]=transitSize[mode]??transitSize['公交'],l=length/2,w=width/2;
 const c=Math.cos(v.angle),s=Math.sin(v.angle),dx=v.doorX-v.x,dy=v.doorY-v.y;
 const sideOffset=-dx*s+dy*c;
 if(Math.abs(sideOffset)<w-.5)return null;
 const u=dx*c+dy*s;
 if(Math.abs(u)>l-15)return null;
 const side=Math.sign(sideOffset);
 // Road buses and coaches keep a single passenger door on the vehicle-right
 // side of travel. Left/right follow heading, not the camera or screen.
 // Map y grows south, so (-sin, cos) is the heading-right axis and side===1.
 if((mode==='公交'||mode==='大巴')&&side!==1)return null;
 const curb=Number.isFinite(v.footX)&&Number.isFinite(v.footY)?[v.footX,v.footY]:
  Number.isFinite(v.curbX)&&Number.isFinite(v.curbY)?[v.curbX,v.curbY]:[v.doorX,v.doorY];
 const [curbX,curbY]=curb;
 if((-(curbX-v.x)*s+(curbY-v.y)*c)*side<w-.5)return null;
 return {u,side,curbX,curbY,thresholdX:v.x+u*c-side*w*s,thresholdY:v.y+u*s+side*w*c}
}

const footHalf=8.25;
// A zero-length movement check allows standing still to escape overlaps.
// Spawning or stepping off a bus instead needs an unoccupied footprint.
function occupiedLanding(bodies,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return true;
 const feet={x,y,c:1,s:0,halfLength:footHalf,halfWidth:footHalf};
 return bodies.some(body=>body&&body.level!=='underpass'&&stationaryRoadOverlap(feet,body))
}
function pedestrianVehicleBlocked(bodies,x,y,u,v){
 if(x===u&&y===v)return false;
 let from,to;
 for(const body of bodies){
  if(!body||body.level==='underpass')continue;
  const radius=body.halfLength+body.halfWidth+2*footHalf;
  if(Math.min(x,u)>body.x+radius||Math.max(x,u)<body.x-radius||
     Math.min(y,v)>body.y+radius||Math.max(y,v)<body.y-radius)continue;
  from??={x,y,c:1,s:0,halfLength:footHalf,halfWidth:footHalf};
  to??={...from,x:u,y:v};
  const overlap=depth(from,body);
  if(overlap>=-eps){
   // A refresh may leave feet inside a vehicle. Permit a step out
   // across a nearest face, never a shortcut through the opposite side.
   const escaping=contactAxes(from,body).some(([a,b])=>{
    const prior=(x-body.x)*a+(y-body.y)*b,delta=(u-x)*a+(v-y)*b;
    const penetration=projectedHalf(from,a,b)+projectedHalf(body,a,b)-Math.abs(prior);
    return penetration<=overlap+eps&&Math.abs(prior+delta)>Math.abs(prior)+eps&&
     (Math.abs(prior)<eps||prior*delta>=0)
   });
   if(escaping)continue;
   return true
  }
  if(sweep(from,to,body))return true
 }
 return false
}

// The same ground rectangles used by the sprites: four separating axes and
// a swept translation, rather than screen distance, sprite bounds or a shove.
const eps=1e-7;
function contactAxes(a,b){return [[a.c,a.s],[-a.s,a.c],[b.c,b.s],[-b.s,b.c]]}
function projectedHalf(a,u,v){
 return a.halfLength*Math.abs(a.c*u+a.s*v)+a.halfWidth*Math.abs(a.c*v-a.s*u)
}
function depth(a,b){
 let d=Infinity;
 for(const [u,v] of contactAxes(a,b)){
  d=Math.min(d,projectedHalf(a,u,v)+projectedHalf(b,u,v)-Math.abs((a.x-b.x)*u+(a.y-b.y)*v));
 }
 return d
}
function sweep(from,to,other,axes=to,padding=0){
 let enter=0,exit=1;
 const dx=to.x-from.x,dy=to.y-from.y;
 for(const [u,v] of contactAxes(axes,other)){
  const limit=projectedHalf(axes,u,v)+projectedHalf(other,u,v)+padding;
  const start=(from.x-other.x)*u+(from.y-other.y)*v,delta=dx*u+dy*v;
  if(Math.abs(delta)<eps){if(Math.abs(start)>limit+eps)return false;continue}
  const a=(-limit-start)/delta,b=(limit-start)/delta;
  enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
  if(enter>exit+eps)return false
 }
 return enter<=exit+eps
}

const stationaryRoadOverlap=(a,b)=>!!a&&!!b&&
 (a.level===undefined||b.level===undefined||a.level===b.level)&&depth(a,b)>=-eps;
function busMode(v){
 return v.mode==='大巴'||v.shape==='v-coach'||v.style==='v-coach'?'大巴':'公交'
}
// A certified standing point must be outside the pedestrian-expanded body,
// not just outside the drawn metal. The last doorway segment still excludes
// only the actual target bus. Legacy sketches retain their published mark.
function streetBusStandingPoint(bus,door=streetBusAccess(bus,busMode(bus))){
 if(!door)return null;
 const {curbX,curbY,thresholdX,thresholdY,side}=door;
 if(![bus.footX,bus.footY].every(Number.isFinite))return {x:curbX,y:curbY};
 const s=Math.sin(bus.angle)*side,c=Math.cos(bus.angle)*side;
 const margin=(thresholdX-curbX)*s+(curbY-thresholdY)*c;
 // Keep the existing nine-unit curb margin on straight streets.
 // On a bend the corner of an axis-aligned foot extends farther.
 const reach=footHalf*(Math.abs(c)+Math.abs(s));
 const shift=Math.max(0,reach+.75-margin);
 return {x:curbX-shift*s,y:curbY+shift*c};
}
// Passenger visuals and the physical gate share the same open right-side
// aperture and cleared standing point. A terminal unloading hold is evidence
// for drawing/alighting only: it can never become a boarding stop.
function streetBusPassengerDoor(bus){
 if(!bus?.bus||bus.doors!=null&&(!Number.isFinite(bus.doors)||bus.doors<.6))return null;
 let witness=bus,alightOnly=bus.alightOnly===true;
 const held=bus.passengerLayover;
 if(held&&!(Number.isFinite(held.elapsed)&&held.elapsed>=2400&&
    bus.alightOnly===true&&bus.stopped===true&&bus.atStop)){
  if(![held.elapsed,held.x,held.y,held.footX,held.footY,held.doorX,held.doorY,
       bus.x,bus.y,bus.angle].every(Number.isFinite)||held.elapsed<0||held.elapsed>=2400||
     typeof held.name!=='string'||!held.name||![1,-1].includes(held.d)||
     Math.hypot(bus.x-held.x,bus.y-held.y)>.01||Math.abs(Math.sin(bus.angle))>.002||
     Math.cos(bus.angle)*held.d<.999)return null;
  witness={...bus,stopped:true,atStop:held.name,footX:held.footX,footY:held.footY,
   doorX:held.doorX,doorY:held.doorY};
  alightOnly=true;
 }
 const door=streetBusAccess(witness,busMode(bus));
 const standing=streetBusStandingPoint(witness,door);
 return door&&standing?{door,standing,alightOnly}:null;
}
// Keep the boarding gate anchored to exactly the same aperture/ground
// projection used by drawTraffic. The curb marker alone is not proof that
// the two physical metres from curb to vehicle have remained passable.
function visibleStreetBusBoarding(bus,rendered,x,y,{walkable,bodies=[]}={}){
 if(!bus?.route||!rendered||![x,y].every(Number.isFinite)||typeof walkable!=='function'||
    rendered.route!==bus.route||rendered.vehicleId!==bus.vehicleId||rendered.cycle!==bus.cycle||
    rendered.atStop!==bus.atStop||rendered.nextStop!==bus.nextStop||
    rendered.groundRevision!==bus.groundRevision||bus.alightOnly||rendered.alightOnly)return false;
 const access=streetBusPassengerDoor(bus),painted=streetBusPassengerDoor(rendered);
 if(!access||!painted||access.alightOnly||painted.alightOnly)return false;
 const mode=busMode(bus),{door}=access,shown=painted.door;
 if(door.side!==shown.side||
    Math.hypot(door.thresholdX-shown.thresholdX,door.thresholdY-shown.thresholdY)>.01||
    Math.hypot(door.curbX-shown.curbX,door.curbY-shown.curbY)>.01||
    Math.hypot(x-bus.doorX,y-bus.doorY)>=44||!walkable(x,y))return false;
 const s=Math.sin(bus.angle),c=Math.cos(bus.angle),halfWidth=transitSize[mode][1]/2;
 if((-(x-bus.x)*s+(y-bus.y)*c)*door.side<halfWidth-.5)return false;
 const clear=(a,b,u,v)=>{
  const steps=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
  for(let i=0;i<=steps;i++)if(!walkable(a+(u-a)*i/steps,b+(v-b)*i/steps))return false;
  return true
 };
 const {thresholdX:u,thresholdY:v}=door;
 const {x:a,y:b}=access.standing;
 const surface=bodies.filter(q=>q&&q.level!=='underpass');
 // Walking may escape an existing overlap. Boarding must start from a
 // clear platform, even if the approach is zero length at the exact curb.
 const standing={x:a,y:b,c:1,s:0,halfLength:footHalf,halfWidth:footHalf};
 if(surface.some(q=>stationaryRoadOverlap(standing,q)||stationaryRoadOverlap({...standing,x,y},q)))return false;
 // On the street side walkers still respect every body. Only the last leg
 // through this bus's own door may approach its target chassis.
 return clear(x,y,a,b)&&clear(a,b,u,v)&&!pedestrianVehicleBlocked(surface,x,y,a,b)&&
   !pedestrianVehicleBlocked(surface.filter(q=>q.kind!=='bus'||q.route!==bus.route||
    Math.hypot(q.x-bus.x,q.y-bus.y)>.01),a,b,u,v)
}

function canEnterSilver(bus,queue=busWait){
 const rendered=renderedBuses.get(bus?.route);
 return !document.hidden&&!silverRide&&!!queue&&!!bus&&society?.live()===true&&!society.boardingIssue()&&
  !paused()&&!car&&!cab&&!cycleRide&&!passage&&!indoor()&&!inDetention()&&
  bus?.route===queue.route&&bus.atStop===queue.from&&bus.nextStop===queue.to&&
  arrivedAtTransitPlatform(routeStop(queue.from),'公交')&&
  visibleStreetBusBoarding(bus,rendered,x,y,{walkable,bodies:roadBodies});
}

const bus={route:'r-test',vehicleId:'v-test',cycle:5,groundRevision:'g-test',atStop:'a',nextStop:'b',x:100,y:100,angle:0,doorX:136,doorY:130,footX:136,footY:140,stopped:true,bus:true,doors:1};
const document={hidden:false};let silverRide=null,busWait={route:bus.route,from:'a',to:'b'},society={live:()=>true,boardingIssue:()=>false},car=null,cab=false,cycleRide=false,passage=false,x=136,y=140,roadBodies=[];
const paused=()=>false,indoor=()=>false,inDetention=()=>false,routeStop=a=>({name:a}),arrivedAtTransitPlatform=()=>true,walkable=()=>true,renderedBuses=new Map();
const run=(name,{hidden=false,activeCar=false,model={},paint={}}={})=>{document.hidden=hidden;car=activeCar?{}:null;const current={...bus,...model},render={...current,...paint};renderedBuses.set(current.route,render);return {name,board:canEnterSilver(current),physical:visibleStreetBusBoarding(current,render,x,y,{walkable,bodies:roadBodies}),door:!!streetBusPassengerDoor(current)}};
return [run('visible normal'),run('hidden normal',{hidden:true}),run('old active car',{activeCar:true}),run('stale vehicle',{paint:{vehicleId:'stale'}}),run('closed door',{model:{doors:.1}}),run('wrong side',{model:{doorY:70,footY:60}}),run('terminal alight-only',{model:{alightOnly:true}})];
 })();
 const expected=[{"name":"visible normal","board":true,"physical":true,"door":true},{"name":"hidden normal","board":false,"physical":true,"door":true},{"name":"old active car","board":false,"physical":true,"door":true},{"name":"stale vehicle","board":false,"physical":false,"door":true},{"name":"closed door","board":false,"physical":false,"door":false},{"name":"wrong side","board":false,"physical":false,"door":false},{"name":"terminal alight-only","board":false,"physical":false,"door":true}];
 if(JSON.stringify(result)!==JSON.stringify(expected))throw Error('R850 traffic cross-guard output mismatch');
 return result;
}
