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

// Presentation for this tab only. The caller supplies the accepted live receipt;
// this data never creates a train, a ticket, or a presence row.
const visualKey='xile.world63.g102-cabin-view.v1';
export function g102CabinVisual({storage,scope,receipt,cars,authorized,walkable}){
 if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    typeof receipt?.id!=='string'||!receipt.id||receipt.id.length>120||
    !Number.isSafeInteger(receipt.generation)||receipt.generation<0||receipt.line!=='G102'||
    !endpoints.some(([a,b])=>receipt.from===a&&receipt.to===b)||
    !Number.isInteger(cars)||cars<1)return null;
 const identity=JSON.stringify([scope,receipt.id,receipt.generation,receipt.from,receipt.to,receipt.departMotion,receipt.arriveMotion]);
 // A remembered side aisle/footwell must have an unobstructed return to the
 // central aisle on the same collision that walking uses. No flood of queries.
 function segment(x,y,u,v){
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/4));
  for(let i=0;i<=n;i++)if(!walkable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
  return true
 }
 function validated(p){
  if(!p||!Number.isInteger(p.x)||p.x<240||p.x>625||!Number.isInteger(p.y)||p.y<57||p.y>517||
     ![0,90,180,270].includes(p.yaw)||typeof p.inside!=='boolean'||
     !Number.isInteger(p.bearing)||p.bearing<0||p.bearing>=16||
     !Number.isInteger(p.focus)||p.focus<0||p.focus>=cars||
     !segment(420,402,420,p.y)||!segment(420,p.y,p.x,p.y))return null;
  const {x,y,yaw,inside,bearing,focus}=p;
  const leg={line:{mode:'高铁',name:'G102'},from:receipt.from,to:receipt.to};
  const {windowSide}=p;
  const staysAtWindow=inside&&[-1,1].includes(windowSide)&&g102NearbyWindow(leg,x,y)?.side===windowSide;
  return {x,y,yaw,inside,bearing,focus,...(staysAtWindow?{windowSide}:{})}
 }
 let last=null;
 return {
  read(){
   if(!authorized())return null;
   try{
    const row=JSON.parse(storage().getItem(visualKey));
    if(row?.identity!==identity)return null;
    const pose=validated(row.pose);
    if(pose)last=JSON.stringify({identity,pose});
    return pose
   }catch{return null}
  },
  remember(point){
   if(!authorized())return false;
   const pose=validated(point);if(!pose)return false;
   const next=JSON.stringify({identity,pose});if(next===last)return true;
   try{storage().setItem(visualKey,next);last=next;return true}catch{return false}
  },
  forget(){
   try{const s=storage();if(JSON.parse(s.getItem(visualKey))?.identity===identity)s.removeItem(visualKey)}catch{}
  }
 }
}
