import {g102JourneyNeighbor,g102RestSeat,transitCabinLocation} from './city2d-rail-resume.js';

// Playable section of a modern 2+3 second-class coach, not a scale model.
const west='喜乐西站',lake='松泽湖站';
const endpoints=[[west,lake],[lake,west]];
const rooms=new Set(endpoints.map(([from,to])=>transitCabinLocation('高铁','G102',from,to)+':1'));
export const isG102CabinRoom=room=>rooms.has(room);
export const isG102CabinLeg=leg=>leg?.line?.mode==='高铁'&&leg.line.name==='G102'&&endpoints.some(([from,to])=>leg.from===from&&leg.to===to);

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
