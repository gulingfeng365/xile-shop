// Lines, stops and physical street mouths are separate counts. A platform
// with three ways to the street is still only one stop. A gallery shared
// with another line is a real transfer, not a new train or a second fare.
import {compileMetroLine,nextMetroDeparture} from './city2d-rebuild-metro.js';
import {metre} from './city2d-grid.js';
import {routeMetres} from './city2d-map-contract.js';

const stops=l=>l.stations;
const exits=s=>[s,...s.exits??[]];
const range=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const sum=(a,f)=>a.reduce((n,v)=>n+f(v),0);
const distanceTo=(s,p)=>Math.min(...exits(s).map(e=>range(e.point,p)));
const format=s=>String(s).normalize('NFKC').toLowerCase().replace(/[·\s号]+/g,'');

export function trackSections(line){
 const list=[];
 for(let i=1;i<line.stations.length;i++){
  const a=line.stations[i-1],b=line.stations[i];
  const measure=track=>routeMetres(track.slice(a.trackIndex,b.trackIndex+1));
  const outboundM=measure(line.track),returnM=line.returnTrack?measure(line.returnTrack):0;
  // Keep the survey id when the train is timetabled or renamed. A line
  // reversal does not turn an existing tunnel into a second asset.
  list.push({id:'bore/'+[a.id,b.id].sort().map(encodeURIComponent).join('/'),from:a.id,to:b.id,
    fromName:a.name,toName:b.name,outboundM,returnM,depthM:a.depthM});
 }
 return list;
}
export function metroBook(metro,point){
 const nearbyOrder=(a,b)=>a.distance-b.distance||b.stops-a.stops||a.id.localeCompare(b.id,'en');
 const roster=metro.lines.map(raw=>{
  const gates=stops(raw).flatMap(exits);
  const near=stops(raw).reduce((a,b)=>distanceTo(a,point)<=distanceTo(b,point)?a:b);
  const changes=stops(raw).filter(s=>s.transfers?.length);
  const text=[raw.name,...gates.map(g=>g.name)].map(format).join('/');
  return {id:raw.id,name:raw.name,raw,nearest:near.id,distance:distanceTo(near,point),
   stops:stops(raw).length,mouths:gates.length,changes:changes.length,text};
 }).sort(nearbyOrder);
 const find=(q,filter='near')=>{
  const term=format(q);
  const matches=roster.filter(r=>r.text.includes(term));
  const ranked=filter==='change'?matches.filter(r=>r.changes>0):
   filter==='trunk'?matches.filter(r=>r.stops>2).sort((a,b)=>b.stops-a.stops||a.distance-b.distance):matches;
  const rows=ranked.map(r=>{
   if(!term)return r;
   let station=null,distance=Infinity;
   for(const s of r.raw.stations){
    if(!exits(s).some(g=>format(g.name).includes(term)))continue;
    const d=distanceTo(s,point);
    if(!station||d<distance){station=s;distance=d}
    // Keep the existing line-order match in the other filters.
    if(filter!=='near')break;
   }
   return station?{...r,nearest:station.id,distance}:r;
  });
  // A searched station can be farther than the line's closest mouth.
  // Rank nearby results by the same station/distance actually displayed.
  return filter==='near'&&term?rows.sort(nearbyOrder):rows;
 };
 let cached;
 const lookup=(id,selected=null)=>{
  const row=roster.find(l=>l.id===id);
  if(!row)return null;
  const line=cached?.id===row.id?cached:(cached=compileMetroLine(row.raw));
  const index=line.stations.findIndex(s=>s.id===(selected??row.nearest));
  if(index<0)return null;
  const station=line.stations[index];
  const entrances=exits(station).map((g,i)=>({id:g.id,name:g.name,point:g.point,number:i+1,
    distance:range(point,g.point)})).sort((a,b)=>a.distance-b.distance);
  const positions=line.stations.map((s,i)=>{
   const run=i===index?null:nextMetroDeparture(line,station.id,s.id,0);
   return {id:s.id,name:s.name,point:s.point,index:i,mouths:exits(s).length,
    changes:s.transfers??[],alongM:s.atM,rideMs:run?.rideMs??0};
  });
  const yards=(metro.yards??[]).filter(y=>y.feeds.some(f=>f[0]===id));
  return {line,index,station,entrances,positions,yards,sections:trackSections(row.raw)};
 };
 const stations=roster.flatMap(r=>r.raw.stations);
 const hubs=new Set(stations.map(s=>s.hub??s.id));
 const streetGates=new Set(stations.flatMap(exits).map(e=>e.point.join(',')));
 return {find,lookup,total:roster.length,platforms:stations.length,stations:hubs.size,mouths:streetGates.size,
  through:roster.filter(r=>r.stops>2).length,changes:sum(roster,r=>sum(r.raw.stations,s=>s.transfers?.length??0))/2};
}
