import {railwayPassage,transitCabinLocation} from '../../site/city2d-rail-resume.js';

const endpoints=Object.freeze(['喜乐西站','云埠东站']);
const rect=box=>Array.isArray(box)&&box.length===4&&box.every(Number.isFinite)&&box[2]>0&&box[3]>0;
const copy=box=>Object.freeze(box.slice());
const copyAll=boxes=>Object.freeze(boxes.map(copy));
const inside=(x,y,[u,v,w,h],margin=0)=>x>=u-margin&&x<=u+w+margin&&y>=v-margin&&y<=v+h+margin;

// Development-only presentation contract. The caller would supply a journey
// from the existing verified rail flow and a measured/supplied cabin layout.
// This neither issues rail authority nor assigns a real coach or ticket seat.
export function g101CabinPresentation({leg,room,verifiedJourney,generation,layout}={}){
 const {line,from,to}=leg??{};
 if(line?.mode!=='高铁'||line.name!=='G101'||line.path?.length!==2||
    !endpoints.every(name=>line.path.includes(name))||
    from===to||!endpoints.includes(from)||!endpoints.includes(to)||
    room!==transitCabinLocation(line.mode,line.name,from,to)+':1')return null;
 const journey=railwayPassage(verifiedJourney,line,generation);
 if(!journey||journey.from!==from||journey.to!==to)return null;
 const {floor,aisle,seats,racks,glass}=layout??{};
 if(!rect(floor)||!rect(aisle)||![seats,racks,glass].every(list=>Array.isArray(list)&&list.every(rect)))return null;
 const drawing=Object.freeze({floor:copy(floor),aisle:copy(aisle),seats:copyAll(seats),racks:copyAll(racks),glass:copyAll(glass)});
 const solids=[...drawing.seats,...drawing.racks];
 return Object.freeze({room,journeyId:journey.id,drawing,blockingAt(x,y,walking=false){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!inside(x,y,drawing.floor,walking?-9:0))return 'stone';
  return solids.some(box=>inside(x,y,box,walking?7:0))?'metal':undefined;
 }});
}
