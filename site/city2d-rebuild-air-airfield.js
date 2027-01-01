// Airfield survey and replay share this compact frame. Distances in this
// file are metres unless the variable is a point or a world rectangle.
import {metre as m} from './city2d-grid.js';
import {airGap,immutable} from './city2d-rebuild-air-geometry.js';

const check=(ok,message)=>{if(!ok)throw Error(message)};
export const liftRadius=29;
export const runway=Object.freeze({
  widthM:24,stopwayM:36,entryM:32,taxiM:22,bayM:40,gateM:49,
  pitchM:34,deckNorthM:-20,deckSouthM:59,rotateM:417,touchM:82
});
export const airportLiftRect=([x,y])=>[x-liftRadius,y-liftRadius,2*liftRadius,2*liftRadius];
export const airfieldPoint=({center:[x,y],sign,side},u,v)=>[x+sign*m*u,y+side*m*v];
export const airfieldFrame=({center:[x,y],sign,side},[px,py])=>[sign*(px-x)/m,side*(py-y)/m];
export function deckRect(frame){
  const w=frame.lengthM/2+runway.stopwayM;
  const a=airfieldPoint(frame,-w,runway.deckNorthM),b=airfieldPoint(frame,w,runway.deckSouthM);
  return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
}
export function runwayEnds(frame){
  const x=frame.lengthM/2;
  return {
    start:-x+runway.entryM,rotate:-x+runway.entryM+runway.rotateM,
    touch:-x+runway.touchM,end:x-runway.entryM
  };
}
export function expandAirport(row,services){
  const [id,city,name,district,point,rect,shaft,fieldDistrict,center,lengthM,sign,side,fieldShaft,
    i,j,key,terminalM,fieldM,deckM,undergroundA,undergroundB,grade]=row;
  const terminalRoom=id+':1',gatePoint=[point[0],point[1]-279];
  const access=[point,[point[0],point[1]-29],gatePoint];
  const concourse=[gatePoint,[gatePoint[0],shaft[1]],shaft];
  const dock={id:'xla-'+city,name:name+'机坪捷运井',district:fieldDistrict,point:fieldShaft,
    rect:airportLiftRect(fieldShaft),i,j,key};
  const frame={center,lengthM,sign,side},pt=(u,v)=>airfieldPoint(frame,u,v);
  const [liftX,liftY]=airfieldFrame(frame,fieldShaft);
  const hallM=liftY<53.5?55:51;
  const doors=services.map((service,k)=>{
    const x=(k-(services.length-1)/2)*runway.pitchM;
    const stand=pt(x,runway.bayM),gate=pt(x-54/m,runway.gateM);
    const walk=[fieldShaft,pt(liftX,hallM),pt(x-54/m,hallM),gate];
    const code=String(k+1).padStart(2,'0');
    return {service,code,x,stand,heading:sign>0?Math.PI:0,gate,walk};
  });
  const tunnel={from:shaft,to:fieldShaft,startM:undergroundA,endM:undergroundB};
  const level=undergroundB-undergroundA;
  const distanceM=airGap(shaft,fieldShaft);
  check(row.length===22&&[.085,.10,.12].includes(grade)&&Number.isInteger(city)&&city>=0&&city<63&&/^metro-[1-9]\d*$/.test(id)&&
    services.length>=1&&new Set(services).size===services.length&&sign*sign===1&&side*side===1&&
    Number.isFinite(lengthM)&&lengthM>=900&&lengthM<=1200&&liftY>=49.5&&liftY<=57.75&&
    Math.abs(liftX)<=lengthM/2-50&&Math.abs(doors[0].x)<=lengthM/2-80&&
    Number.isFinite(distanceM)&&distanceM>0&&Math.abs(level)/distanceM<=.035&&
    terminalM-undergroundA>=114&&fieldM-undergroundB>=114&&deckM-fieldM>=16,
    'invalid airfield survey row '+id);
  return immutable({
    id,city,name,district,point,rect,terminalRoom,shaft,access,gatePoint,concourse,
    terminalM,tunnel:{...tunnel,distanceM,slope:level/distanceM},
    fieldDistrict,dock,fieldM,deckM,doors,hallM,grade,...frame,deck:deckRect(frame),
    axis:[pt(-lengthM/2,0),pt(lengthM/2,0)],designator:sign>0?'09':'27'
  });
}
