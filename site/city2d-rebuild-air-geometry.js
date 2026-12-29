// Public geometry only. Coordinates use XL-KM-SE-1 game units, heights
// use metres above the same surveyed ground datum as the airspace layer.
import {metre as m} from './city2d-grid.js';
import {fromFloor,contains} from './city2d-rebuild-block.js';
import {routeMetres,requireId,rectangle} from './city2d-map-contract.js';

export const padRadiusM=9;
export const rotorcraft=Object.freeze({
  rotorM:5.25, tailM:6.25, cabinWidthM:2.1, heightM:3.4, doorM:1.15
});
export const hospitalType='hospital-outpatient-and-ward';
const heading=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
export const airGap=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1])/m;
export function immutable(o){
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
    for(const v of Object.values(o))immutable(v);
    Object.freeze(o);
  }
  return o;
}
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export const roofId=district=>'xlh-'+district.toLowerCase();

// Elevator doors have an existing, unobstructed landing. It is essential
// to use the actual lift, not the stairs or any clinical room as a shortcut.
export function expandRoof(row){
  const [district,districtName,door,name,medical,levels,facing,x,y,w,h,groundM,deckM,ux,uy]=row;
  const rect=[x,y,w,h],lot={rect,facing};
  check(row.length===15&&rectangle(rect)&&['N','E','S','W'].includes(facing)&&
    [0,1].includes(medical)&&Number.isSafeInteger(levels)&&levels>=2&&
    [groundM,deckM,ux,uy].every(Number.isFinite)&&deckM>0,'invalid landing site');
  const width='NS'.includes(facing)?w:h,depth='NS'.includes(facing)?h:w;
  const topM=Math.round((groundM+deckM)*100)/100;
  const pos=(u,v)=>fromFloor(lot,[u,v]);
  // The floor interaction point is 16u in front of the 40×46u lift.
  // Board its cabin before moving vertically, then walk out at roof level.
  const cabin=pos(ux,uy-16-46/2);
  const lift=[ux,uy],entry=[width/2,depth-m];
  const publicHall=[entry,[ux,entry[1]],lift];
  const padX=medical?11*m:9.25*m,padY=depth/2;
  const point=pos(width/2,depth+m),threshold=pos(width/2,depth);
  const center=pos(padX,padY),reserve=medical?pos(width-padX,padY):null;
  const approach=[point,threshold,...publicHall.map(p=>pos(...p))];
  const holding=pos(ux,padY),doorPoint=pos(padX+rotorcraft.doorM*m,padY);
  const ramp=[approach.at(-1),holding],boarding=[holding,doorPoint];
  const routeM=routeMetres([...approach,cabin])+deckM+routeMetres([cabin,...ramp])+routeMetres(boarding);
  const guard=padRadiusM*m;
  check(contains(rect,...center,guard)&&(!reserve||contains(rect,...reserve,guard)&&
    airGap(center,reserve)>2*padRadiusM),'insufficient roof');
  check(airGap(holding,center)>padRadiusM+.25&&
    (!reserve||airGap(holding,reserve)>padRadiusM+.25),'exposed waiting position');
  return immutable({
    id:roofId(requireId(district)),district,districtName:requireId(districtName),door:requireId(door),
    doorName:requireId(name),name:districtName+(medical?'医院通航点':'文化馆通航点'),
    kind:'roof',type:medical?hospitalType:'culture',levels,facing,rect,point,threshold,groundM,deckM,topM,
    heading:heading(center,pos(padX,padY-m)),center,reserve,publicHall,cabin,approach,ramp,holding,boarding,
    doorPoint,routeM
  });
}

// Follow a surveyed route in either direction. The client never supplies
// the length, the elapsed time or the endpoints of a stage.
export function along(points,travelM){
  if(!Array.isArray(points)||points.length<2||!Number.isFinite(travelM))throw Error('invalid air walk');
  let d=Math.max(0,travelM);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],leg=airGap(a,b);
    if(!leg)continue;
    if(d<=leg||i===points.length-1){
      const f=Math.min(1,d/leg);
      return {point:[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],heading:heading(a,b)};
    }
    d-=leg;
  }
  return {point:[...points.at(-1)],heading:0};
}

export function walkStages(site,reverse=false){
  const {groundM:a,topM:b}=site,stages=[];
  function add(kind,points,fromM,toM=fromM){
    const distanceM=routeMetres(points)+Math.abs(toM-fromM);
    // motionMs walks at 1.4 m/s and includes both lift door cycles.
    const durationMs=kind==='lift'?4000+Math.ceil(distanceM/2*1000):Math.ceil(distanceM/1.4*1000);
    stages.push({kind,points,fromM,toM,durationMs,distanceM});
  }
  add('lobby',[...site.approach,site.cabin],a);
  add('lift',[site.cabin,site.cabin],a,b);
  add('roof',[site.cabin,...site.ramp],b);
  if(!reverse)return stages;
  return stages.reverse().map(s=>({...s,fromM:s.toM,toM:s.fromM,points:s.points.slice().reverse()}));
}
export const duration=stages=>stages.reduce((n,s)=>n+s.durationMs,0);
export function walkAt(stages,elapsedMs){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0||!stages.length)throw Error('invalid crossing time');
  let t=elapsedMs;
  for(const s of stages){
    if(t>=s.durationMs&&s!==stages.at(-1)){t-=s.durationMs;continue}
    const step=s.fromM===s.toM?t/s.durationMs:(t-2000)/(s.durationMs-4000);
    const f=Math.min(1,Math.max(0,step));
    return {...along(s.points,s.distanceM*f),phase:s.kind,
      elevationM:s.fromM+(s.toM-s.fromM)*f,remainingMs:Math.max(0,duration(stages)-elapsedMs)};
  }
}
