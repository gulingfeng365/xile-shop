// Survey records are public map geometry. Their route names describe
// physical gates only. They are never authority to sell a scheduled seat.
import {terminalRecords,airwayRecords} from './city2d-rebuild-air-docks.js';
import {expandAirport} from './city2d-rebuild-air-airfield.js';
import {airGap,immutable} from './city2d-rebuild-air-geometry.js';

const fields=new Map(),roads=new Map(),shafts=new Map();
for(const [service,a,b] of airwayRecords){
  if(roads.has(service)||a===b)throw Error('duplicate flight route');
  roads.set(service,immutable({service,a,b}));
}
export const airways=Object.freeze([...roads.values()]);
for(const row of terminalRecords){
  const services=airways.filter(l=>l.a===row[0]||l.b===row[0]).map(l=>l.service);
  const port=expandAirport(row,services),dock=port.dock,key=dock.i+','+dock.j;
  if(fields.has(port.id)||shafts.has(key))throw Error('duplicate airport');
  fields.set(port.id,port);
  shafts.set(key,dock);
}
for(const {a,b} of airways)if(!fields.has(a)||!fields.has(b))throw Error('missing airline terminal');
export const airports=Object.freeze([...fields.values()]);
export const airAirport=id=>fields.get(id)??null;

// Carrier lookup for a server-owned visit. The departure employer remains
// responsible through the last receipt, including at another airport.
// The actual door, clock and trip lock must still pass airStep.
export function airOperatorSite(trip,ground){
  if(trip!=null)return trip.kind==='air'?airAirport(trip.from):null;
  const p=ground?.point;
  if(ground?.scene!=='street'||!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))return null;
  return airports.find(s=>s.district===ground.district&&airGap(s.point,p)<=1.5)??null;
}
export const airRoute=id=>roads.get(id)??null;
export const airGate=(id,service)=>airAirport(id)?.doors.find(d=>d.service===service)??null;
export function airDestination(service,from){
  const line=airRoute(service);
  if(!line)return null;
  return line.a===from?line.b:line.b===from?line.a:null;
}
export function nearestAirports(point,max=3){
  if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||
    !Number.isInteger(max)||max<1)return [];
  return airports.map(site=>({site,distanceM:airGap(point,site.point)}))
    .sort((a,b)=>a.distanceM-b.distanceM).slice(0,max);
}

export function airfieldShaft(i,j){
  return Number.isInteger(i)&&Number.isInteger(j)?shafts.get(i+','+j)??null:null;
}

// The sealed riser continues from underground to the elevated concourse.
// There is deliberately no public door, pedestrian stop or boarding
// interaction on this part of the retained street. Draw in world units.
export function drawAirShaft(c,shaft){
  if(!shaft||airfieldShaft(shaft.i,shaft.j)?.id!==shaft.id)return false;
  const [x,y,w,h]=airfieldShaft(shaft.i,shaft.j).rect;
  c.save();
  c.translate(x,y);
  const box=(color,a,b,u,v)=>{c.fillStyle=color;c.fillRect(a,b,u,v)};
  box('#253a445e',4,5,w,h);
  box('#243d4a',0,0,w,h);
  box('#a3b7ad',2,2,w-4,h-4);
  box('#506668',5,5,w-10,h-10);
  box('#223d4b',7,7,w-14,17);
  for(let k=8;k<=44;k+=6)box('#739194',k,9,3,12);
  box('#1e555d',7,26,w-14,20);
  for(let k=0;k<7;k++)box(k%2?'#f7cd5e':'#33424b',8+6*k,49,6,4);
  c.font='bold 11px "Noto Sans CJK SC",sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff7db';
  c.fillText('捷运井',w/2,36,w-18);
  c.restore();return true;
}
