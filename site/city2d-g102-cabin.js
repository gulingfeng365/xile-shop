import {g102JourneyNeighbor,g102RestSeat,transitCabinLocation} from './city2d-rail-resume.js';

// Playable section of a modern 2+3 second-class coach, not a scale model.
const west='喜乐西站',lake='松泽湖站';
const endpoints=[[west,lake],[lake,west]];
const rooms=new Set(endpoints.map(([from,to])=>transitCabinLocation('高铁','G102',from,to)+':1'));
export const isG102CabinRoom=room=>rooms.has(room);
export const isG102CabinLeg=leg=>leg?.line?.mode==='高铁'&&leg.line.name==='G102'&&endpoints.some(([from,to])=>leg.from===from&&leg.to===to);

// Flat, cardinal viewing directions keep seats, aisle and door geometry legible.
export function nextG102CabinYaw(current,step){
 return step?(current+90*Math.sign(step)+360)%360:0
}
export const g102CabinFloor=[231,48,403,478];
export const g102CabinAisle=[375,48,78,478];
export const g102Rows=[105,156,208,276,320,370,430,477].map((y,ix)=>({
 number:ix+1,
 seats:[[245,'F'],[295,'D'],[464,'C'],[516,'B'],[568,'A']].map(([x,letter])=>({letter,box:[x,y,46,20]}))
}));
// These cabinets are at the side of the vestibule, never across the passage.
export const g102Racks=[[249,54,107,28],[514,54,103,28]];
export const g102CabinWindows=g102Rows.flatMap(({seats})=>[231,622].map(x=>[x,seats[0].box[1]-13,12,43]));
export const g102CabinFixtures=g102Racks.concat(g102Rows.flatMap(row=>row.seats.map(seat=>seat.box)));
export const g102CabinRiders=[[272,115],[g102JourneyNeighbor.x,g102JourneyNeighbor.y],[539,286],[487,440],[591,487]];
export const g102RestMarker=[g102RestSeat.x,401];
// Stand in the vestibule footwell in front of a real rack, not on the cabinet.
export const g102LuggageCooldown=1500;
export const g102LuggageCarryPace=0.78;
export const g102LuggageRelief=2;
export const g102RackApproaches=g102Racks.map(([x,y,w,h],rack)=>({
 rack,x:x+w/2,y:y+h+10,radius:28
}));
export function g102NearbyRack(leg,x,y){
 if(!isG102CabinLeg(leg)||!Number.isFinite(x)||!Number.isFinite(y))return null;
 return g102RackApproaches.find(p=>Math.hypot(p.x-x,p.y-y)<=p.radius)??null
}
export function g102LuggageCarrying(journey){
 if(journey?.line!=='G102')return false;
 return journey.cabinLuggage?.stowed!==true&&journey.cabinLuggage?.carrying!==false
}
export function g102CabinCarryPace(inCabin,journey){
 return inCabin&&g102LuggageCarrying(journey)?g102LuggageCarryPace:1
}

// Stand in a row's open footwell, not on a seat or through the outer wall.
// Each approach derives from the same window as the cabin painter.
export const g102WindowApproaches=g102CabinWindows.map(([x,y,w],i)=>({
 side:i%2===0?-1:1,x:i%2===0?x+w+13:x-17,y:y+2
}));
export function g102NearbyWindow(leg,x,y){
 if(!isG102CabinLeg(leg)||!Number.isFinite(x)||!Number.isFinite(y))return null;
 return g102WindowApproaches.find(p=>Math.hypot(p.x-x,p.y-y)<=12)??null
}

// The selected side follows the actual direction of travel in both ways.
export function g102WindowCamera(pose,side,look=480){
 if(!pose||!Number.isFinite(pose.axis)||!Number.isFinite(pose.x)||!Number.isFinite(pose.y)||![-1,1].includes(side))return null;
 return {x:pose.x-Math.sin(pose.axis)*side*look,y:pose.y+Math.cos(pose.axis)*side*look,
  angle:(side<0?-pose.axis:Math.PI-pose.axis)||2*Math.PI};
}
