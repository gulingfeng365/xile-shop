// Last-mile design for EVERY allocation on extension land. Walk the actual
// grid when close enough. Longer trips get a dedicated two-track branch with
// elevators, retained parking ordinals and a walkable access to every door.
import {metre,pixelsPerKm} from '../../../site/city2d-grid.js';
import {buildingPrefix,routeMetres} from '../../../site/city2d-map-contract.js';
import {streetRect,verge,overlaps} from '../../../site/city2d-rebuild-block.js';
import {createStreetNetwork,streetId} from '../../../site/city2d-rebuild-streets.js';
import {openDistrict,readBlock,stationLift} from '../../../site/city2d-rebuild-district.js';
import {surface} from './land.mjs';
import {auditRegional} from './regional.mjs';
import {auditCityMetro} from './metro-city.mjs';
import {auditTerminals} from './transit-terminal.mjs';

export const walkLimitM=800;
const length=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const shift=(p,n,d)=>p.map((t,k)=>t+d*metre*n[k]);
const carLengthM=60;
const depthM=18;
const separationM=4.5;
const approachM=150;

export function metroLine(id,name,district,lifts,{depthM=18,headwayMs=180000,shortShuttle=false}={}) {
  const [a,b]=lifts.map(s=>s.shaft),distance=length(a,b)/metre;
  const single=distance<=2*approachM+carLengthM*2;
  if(distance<carLengthM*2||single&&!shortShuttle)throw Error('insufficient turnout length');
  const along=a.map((p,k)=>(b[k]-p)/(distance*metre)),normal=[-along[1],along[0]];
  const stations=lifts.map(lift=>{
    const platform=shift(lift.shaft,normal,4);
    return {...lift,platform,depthM,access:[lift.point,lift.shaft,platform]};
  });
  // A platform lies 2.1 m from the centreline. Keep a train-length throat
  // at each end. A smooth divergence joins the separated running tracks.
  const track=[],returnTrack=[];
  const start=shift(a,normal,6.1);
  if(single){
    // Too short for two turnouts. Only one reversible train may use this
    // physical track. The timetable holds it at both ends between journeys.
    const track=[start,shift(start,along,distance)];
    stations[0].trackIndex=0;stations[1].trackIndex=1;
    return {id,name,mode:'地铁',district,stations,track,returnTrack:null,depthM,separationM:0,
      headwayMs,lengthM:routeMetres(track),returnLengthM:0,status:'candidate'};
  }
  function node(d,fraction){
    const q=shift(start,along,d);
    track.push(q);returnTrack.push(shift(q,normal,separationM*fraction));
  }
  node(0,0);
  const smooth=t=>t*t*(3-2*t);
  for(let k=0;k<=12;k++)node(carLengthM+approachM*k/12,smooth(k/12));
  for(let k=12;k>=0;k--)node(distance-carLengthM-approachM*k/12,smooth(k/12));
  node(distance,0);
  stations[0].trackIndex=0;stations[1].trackIndex=track.length-1;
  return {id,name,mode:'地铁',district,stations,track,returnTrack,depthM,separationM,
    headwayMs,lengthM:routeMetres(track),returnLengthM:routeMetres(returnTrack),
    status:'candidate'};
}

function liftSite(rows,near,id,name) {
  let best=Infinity,site;
  for(const {block,record} of rows)for(const [index,lot] of block.lots.entries()){
    const lift=stationLift(lot,id,name);
    const d=length(lift.point,near);
    if(d<best){
      const obstacles=[...block.walks,...block.roads,...block.crossings,...block.aprons,
        ...block.lots.flatMap(l=>[l.rect,l.approach])];
      if(obstacles.some(box=>overlaps(box,lift.rect)))throw Error('station encroachment');
      site={record,index,lift};best=d;
    }
  }
  if(!site)throw Error('station has no valid frontage');
  return site;
}
function reserve(site) {
  const {record,index,lift}=site;
  if(record[9])throw Error('two lifts on the same site');
  record[8]??=0;
  record[9]=[index,lift.id,lift.name];
}
function addEntrance(station,site){
  const entry=site.lift;
  // The connecting gallery runs on a mezzanine six metres above the
  // platform. Its far lift uses the very same platform and boarding point.
  // It can cross a waterway without inventing a dry surface crossing.
  const [x,y]=entry.shaft,[u,v]=station.shaft;
  station.exits??=[];
  station.exits.push({...entry,platform:station.platform,depthM,galleryDepthM:depthM-6,
    access:[entry.point,[x,y],[u,y],[u,v],station.platform]});
  reserve(site);
}
function connections(shard,view,boundary,constraints) {
  const district=surface(boundary),available=new Map();
  function external(i,j,axis) {
    const [x,y,w,h]=streetRect(i,j,1-axis,axis);
    const envelope=[x-verge,y-verge,w+2*verge,h+2*verge];
    if(!district.contains([x-420,y-440,w+840,h+880])||
       !constraints.clear(i,j,1-axis,axis,envelope,true))return false;
    const id=streetId(i,j,axis);
    available.set(id,[i,j,axis]);
    return true;
  }
  const network=createStreetNetwork({...view,external});
  function keep(path){
    if(!path)throw Error('no legal last-mile route '+shard.district);
    for(const id of path.streets){
      const edge=available.get(id);
      if(edge&&!shard.metro.links.some(e=>e.every((v,k)=>v===edge[k])))shard.metro.links.push(edge);
    }
  }
  return {network,keep};
}
function footWalk(proof,from,to) {
  if(length(from,to)>walkLimitM*metre)return null;
  const route=proof.network.walk(from,to,{limit:6000});
  return route&&route.distanceM<=walkLimitM?route:null;
}

export function planMetro({shard,summary},{boundary,settlements},constraints) {
  const stats=summary.streets;
  if(!stats.extraBlocks)return;
  if(shard.metro)throw Error('duplicate metro reservation');
  const source=new Map(settlements.map(s=>[s.id,s]));
  const metro=shard.metro={lines:[],links:[],access:[]};
  const proof=connections(shard,openDistrict(shard),boundary,constraints);
  for(const place of shard.places){
    if(!place.blocks.some(r=>r[8]===1))continue;
    const home=[],outer=[];
    for(const record of place.blocks){
      const block=readBlock(shard,place,record);
      (block.extension?outer:home).push({block,record});
    }
    const centre=source.get(place.id).center.map(n=>n*pixelsPerKm);
    const doors=outer.flatMap(({block})=>block.lots);
    const origin=home.flatMap(({block})=>block.lots).sort((a,b)=>length(a.point,centre)-length(b.point,centre))[0];
    if(!origin)throw Error('unserved source settlement');
    const direct=doors.map(l=>footWalk(proof,l.point,origin.point));
    if(direct.every(Boolean)){
      direct.forEach(proof.keep);
      metro.access.push({settlement:place.id,mode:'walk',destination:origin.id});
      continue;
    }
    const mean=[0,1].map(k=>doors.reduce((s,l)=>s+l.point[k],0)/doors.length);
    const id='xlm-'+buildingPrefix(place.id).slice(4,-1);
    const sites=[liftSite(home,centre,id+'-centre',place.name+'站'),
      liftSite(outer,mean,id+'-extension',place.name+'新站')];
    for(const s of sites)reserve(s);
    const line=metroLine(id,place.name+'接驳线',shard.district,sites.map(s=>s.lift));
    metro.lines.push(line);
    stats.parking-=sites.length;
    const [from,to]=line.stations;
    const entries=[to];
    for(const l of doors){
      let path=entries.map(s=>footWalk(proof,l.point,s.point)).find(Boolean);
      if(!path){
        const n=entries.length+1;
        const site=liftSite(outer.filter(r=>!r.record[9]),l.point,to.id+'-'+n,to.name+n+'号口');
        addEntrance(to,site);
        entries.push(site.lift);
        stats.parking--;
        path=footWalk(proof,l.point,site.lift.point);
      }
      proof.keep(path);
    }
    proof.keep(footWalk(proof,origin.point,from.point));
    metro.access.push({settlement:place.id,mode:'metro',destination:origin.id,line:id});
  }
  const audit=auditExtensions(shard);
  stats.metroLines=audit.lines;stats.stationLifts=audit.lifts;
  stats.railLengthM=audit.trackM;stats.feederLinks=metro.links.length;
  stats.metroDoors=audit.metroDoors;stats.walkDoors=audit.walkDoors;
}

function auditExtensions(shard) {
  const view=openDistrict(shard),{metro}=shard;
  const ids=new Set(metro.links.map(e=>streetId(...e)));
  const network=createStreetNetwork({...view,external:(...edge)=>ids.has(streetId(...edge))});
  const stats={lines:metro.lines.filter(l=>l.id.startsWith('xlm-')).length,lifts:0,trackM:0,walkDoors:0,metroDoors:0,maxWalkM:0};
  const sites=new Set();
  function verify(a,b){
    const path=network.walk(a,b,{limit:6000});
    if(!path||path.distanceM>walkLimitM||routeMetres(path.points)!==path.distanceM)
      throw Error('unverified access to '+shard.district+' '+(path?.distanceM??'no path'));
    stats.maxWalkM=Math.max(stats.maxWalkM,path.distanceM);
  }
  for(const access of metro.access){
    const place=shard.places.find(p=>p.id===access.settlement);
    const destination=view.locate(access.destination);
    const doors=place.blocks.filter(r=>r[8]===1).flatMap(r=>readBlock(shard,place,r).lots);
    if(access.mode==='walk'){
      for(const d of doors)verify(d.point,destination.point);
      stats.walkDoors+=doors.length;
    }else{
      const line=metro.lines.find(l=>l.id===access.line);
      stats.trackM+=routeMetres(line.track)+routeMetres(line.returnTrack);
      for(const station of line.stations.flatMap(s=>[s,...s.exits??[]])){
        const block=view.at(...station.point);
        if(sites.has(station.id)||!block?.stations?.some(s=>s.id===station.id)||
           !network.clear(station.point)||block.lots.some(l=>l.bays.some(b=>overlaps(b,station.rect))))
          throw Error('unverified station access');
        sites.add(station.id);stats.lifts++;
      }
      verify(destination.point,line.stations[0].point);
      const to=line.stations[1];
      for(const d of doors){
        const choices=[to,...to.exits??[]].map(entry=>({
          entry,path:footWalk({network},d.point,entry.point)
        })).filter(c=>c.path).sort((a,b)=>a.path.distanceM+routeMetres(a.entry.access)-
          b.path.distanceM-routeMetres(b.entry.access));
        if(!choices.length)throw Error('disconnected station');
        const {entry,path}=choices[0];
        verify(d.point,entry.point);
        const total=path.distanceM+routeMetres(entry.access)+entry.depthM;
        if(total>walkLimitM)throw Error('platform too far');
        stats.maxWalkM=Math.max(stats.maxWalkM,total);
      }
      stats.metroDoors+=doors.length;
    }
  }
  if(stats.lifts<2*stats.lines)throw Error('missing metro stations');
  return stats;
}

export function auditMetro(shard,input,constraints) {
  const stats=auditExtensions(shard),terminals=auditTerminals(shard,metroLine);
  stats.lines+=terminals.lines;stats.lifts+=terminals.lifts;stats.trackM+=terminals.trackM;
  const city=auditCityMetro(shard,input,constraints);
  stats.lines+=city.lines;stats.lifts+=city.lifts;stats.trackM+=city.trackM;
  stats.cityCounts=city.planned?{cityMetroStations:city.stations,
    cityMetroTransfers:city.transfers,cityMetroPlanned:city.planned}:{};
  const regional=auditRegional(shard,input,metroLine);
  stats.lines+=regional.lines;stats.lifts+=regional.lifts;stats.trackM+=regional.trackM;
  stats.regionalCounts=regional.counts;
  stats.terminalCounts=terminals.doors?{terminalDoors:terminals.doors,
    terminalMetroDoors:terminals.metroDoors,terminalWalkDoors:terminals.walkDoors}:{};
  return stats;
}
