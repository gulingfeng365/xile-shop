// Underground terminal sidings. Metres describe the civil design, all
// returned points are in the same world frame as the signed running track.
// No boarding gate, service run, vehicle or temporary position is created.
import {metre as m} from './city2d-grid.js';
import {transitSize,nearestTransitDoorSlot} from './city2d-vehicles.js';
import {requireId,routeMetres} from './city2d-map-contract.js';

const [length,width,height]=transitSize['地铁'];
const doorU=nearestTransitDoorSlot('地铁',0).u;
export const yardBody=Object.freeze({length,width,height,doorU});
const pitch=6.4,radius=65,halfWidth=3.3,walkM=2.5,slotM=18;
const ok=(b,s)=>{if(!b)throw Error(s)};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const copy=p=>[...p];
const add=(p,theta,x,y=0)=>[p[0]+(x*Math.cos(theta)-y*Math.sin(theta))*m,
  p[1]+(x*Math.sin(theta)+y*Math.cos(theta))*m];
const azimuth=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
const positive=n=>Number.isSafeInteger(n)&&n>0;
function area(polygon){
  const [x,y]=polygon[0];
  let sum=0;
  for(let i=2;i<polygon.length;i++){
    const [a,b]=polygon[i-1],[c,d]=polygon[i];
    sum+=(a-x)*(d-y)-(b-y)*(c-x);
  }
  return Math.abs(sum)/(2*m*m);
}

// A short shed uses one tandem storage road and a separate rear service
// position. A depot uses a binary ladder, with tangent cosine transitions.
// Pitch and curvature leave room for both the 344-unit vehicle sweep and
// a protected walkway. All diverging points require the same route lock.
function fan(lanes){
  const paths=Array.from({length:lanes},()=>[[0,0]]);
  let at=0;
  for(let block=lanes;block>1;block/=2){
    const dy=pitch*block/4,d=Math.ceil(Math.sqrt(5*dy*radius));
    const steps=Math.ceil(d/2);
    for(const [i,path] of paths.entries()){
      const y=path.at(-1)[1],offset=i%block<block/2?-dy:dy;
      for(let k=1;k<=steps;k++){
        const t=k/steps;
        path.push([at+d*t,y+offset*(1-Math.cos(Math.PI*t))/2]);
      }
    }
    at+=d;
  }
  return {paths,at};
}
function incoming(line,stop,leadM,bend,inbound){
  const gate=line.stations[stop],origin=line.track[gate.trackIndex];
  const neighbor=line.track[gate.trackIndex+(stop===0?1:-1)];
  const outward=inbound?azimuth(origin,neighbor):azimuth(neighbor,origin);
  const normal=(gate.platform[1]-origin[1])*Math.cos(outward)-(gate.platform[0]-origin[0])*Math.sin(outward);
  ok(Math.abs(normal)>width/2+8,'boarding edge inside the train');
  const side=Math.sign(normal),joint=add(origin,outward,leadM);
  // An approach pocket uses the actual shared straight at the end of
  // both running tracks. The lock includes that throat. The emerging
  // road turns toward the staff side and clears the rails before they split.
  if(inbound){
    ok(leadM<=24&&Math.abs(bend)>=30&&Math.abs(bend)<=90&&Math.sign(bend)===side,
      'turnout crosses its staff access');
    for(const path of [line.track,line.returnTrack])if(path){
      const q=path[stop?path.length-2:1];
      ok(dist(q,origin)>=leadM+34&&dist(add(origin,outward,dist(q,origin)),q)<1e-6,
        'turnout outside common approach');
    }
  }
  const arc=bend*Math.PI/180,turn=Math.sign(arc),steps=Math.ceil(Math.abs(arc)*radius/2);
  const stem=[[copy(origin),outward],[joint,outward]];
  for(let k=1;k<=steps;k++){
    const t=arc*k/steps;
    const p=add(joint,outward,radius*turn*Math.sin(t),radius*turn*(1-Math.cos(t)));
    stem.push([p,outward+t]);
  }
  return {stem,gate,side,origin,outward};
}

function expand(row,layout,line,id){
  const [lineId,stationIndex,first,count]=row,[leadM,bend,lanes,inbound=0]=layout;
  ok((layout.length===3||layout.length===4&&inbound===1)&&line?.id===lineId&&[0,line.stations.length-1].includes(stationIndex)&&
    Number.isSafeInteger(first)&&first>=0&&positive(count)&&positive(lanes)&&lanes<=16&&
    !(lanes&(lanes-1))&&lanes<=count+Math.ceil(count/6)&&
    Number.isFinite(leadM)&&leadM>=10&&leadM<=240&&Number.isFinite(bend)&&Math.abs(bend)<=90,
    'invalid depot feed');
  const {stem,gate,side,origin,outward}=incoming(line,stationIndex,leadM,bend,inbound);
  const depthM=line.depthM;
  ok(depthM===gate.depthM&&Number.isFinite(depthM)&&depthM>=18,'invalid yard level');
  const [head,heading]=stem.at(-1),{paths,at}=fan(lanes);
  const frame=(x,y)=>add(head,heading,x,y);
  const inspection=Math.ceil(count/6),rows=Math.ceil((count+inspection)/lanes);
  const nose=at+2,buffer=nose+slotM*rows+1.5,end=buffer+2.5;
  const outer=(sign,offset)=>{
    const path=paths[sign>0?lanes-1:0];
    // The first twelve metres widen from the existing 2.1 m platform
    // edge, leaving every corner of its elevator enclosure untouched.
    const edge=stem.map(([p,a],i)=>add(p,a,0,sign*(i?offset:offset===walkM?2.1:2.8)));
    for(const [x,y] of path.slice(1))edge.push(frame(x,y+sign*offset));
    edge.push(frame(end,path.at(-1)[1]+sign*offset));
    return edge;
  };
  const polygon=[...outer(-1,halfWidth),...outer(1,halfWidth).reverse()];
  const tracks=[],bays=[],aisles=[],lock=id+'/points';
  const orientation=(stationIndex===0?-1:1)*(inbound?-1:1);
  const angle=Math.atan2(orientation*Math.sin(heading),orientation*Math.cos(heading));
  let vehicle=first,work=0;
  for(const [index,path] of paths.entries()){
    const y=path.at(-1)[1],base=frame(nose,y);
    const axis=[...stem.map(([p])=>copy(p)),...path.slice(1).map(([x,v])=>frame(x,v)),base];
    const before=routeMetres(axis);
    axis.push(frame(buffer,y));
    const track={id:id+'/track/'+index,points:axis,lengthM:routeMetres(axis),
      depthM,lineId,stationId:gate.id,stationIndex,orientation,lock};
    tracks.push(track);
    const prior=[];
    for(let k=0;k<rows;k++){
      const ordinal=k*lanes+index;
      if(ordinal>=count+inspection)continue;
      const kind=ordinal<count?'storage':'inspection';
      const x=nose+k*slotM,bayId=id+'/bay/'+index+'/'+k;
      const centre=x+slotM/2,axle=centre+orientation*doorU/m;
      const polygon=[[x,y-1.8],[x+slotM,y-1.8],[x+slotM,y+1.8],[x,y+1.8]].map(p=>frame(...p));
      const bay={id:bayId,kind,lineId,trackId:track.id,depthM,polygon,angle,point:frame(axle,y),
        lengthM:slotM,widthM:3.6,
        carCenter:frame(centre,y),distanceM:before+axle-nose,clearFirst:[...prior],
        staffPoint:frame(centre,y+side*walkM)};
      if(kind==='storage')bay.vehicleId=lineId+'/train/'+(++vehicle);
      else{
        work++;
        bay.pit=[frame(centre-6.5,y),frame(centre+6.5,y)];
        bay.pitWidthM=.9;bay.pitDepthM=1.2;
      }
      bays.push(bay);prior.push(bayId);
    }
    aisles.push([frame(buffer+1.5,y+side*walkM),frame(nose,y+side*walkM)]);
  }
  ok(vehicle===first+count&&work===inspection,'insufficient storage');
  // The cross passage runs behind the buffers. Nobody walks across a live
  // turnout or occupies a platform door to reach the workshop.
  const path=outer(side,walkM);
  const arrival=side>0?aisles.at(-1)[0]:aisles[0][0];
  path[path.length-1]=arrival;
  const spine=[arrival,side>0?aisles[0][0]:aisles.at(-1)[0]];
  const access=gate.access.map(copy);
  ok(dist(access[0],gate.point)<1e-6&&dist(access.at(-1),gate.platform)<1e-6,'missing staff access');
  const staff={lineId,stationId:gate.id,plotId:gate.plotId,point:copy(gate.point),shaft:copy(gate.shaft),
    platform:copy(gate.platform),depthM,path:[...access,...path],access,walk:[copy(gate.platform),...path],
    spine,aisles,service:arrival,distanceM:routeMetres([...access,...path])+depthM};
  return {id,lineId,stationId:gate.id,stationIndex,first,count,inspection,origin:copy(origin),
    rear:frame(end,0),inner:frame(end-1,0),outward,side,inbound:!!inbound,leadM,depthM,heading,polygon,areaM2:area(polygon),tracks,bays,staff};
}

// A shared staff and equipment room can serve adjacent sheds. Place each
// portal in the rear wall, safely beyond the buffer stops. At distinct
// levels a 2.4 m staff lift connects the two room centres. The running
// rails and storage locks of the two operators remain independent.
const offsets=[[0,0],[4,4],[6,6],[8,8],[10,10],[12,4],[4,12]];
const middle=(a,b)=>lerp(a,b,.5);
export function yardWorkroom(a,b,mode){
  const interval=Math.abs(a.depthM-b.depthM),delta=offsets[mode];
  if(!delta||interval>12||interval===0&&mode!==0||dist(a.rear,b.rear)>32)return null;
  const center=add(add(middle(a.rear,b.rear),a.heading,delta[0]),b.heading,delta[1]);
  const room=(p,sign)=>add(p.rear,p.heading,0,sign*1.2);
  const approach=(p)=>{
    const heading=azimuth(p.rear,center),length=dist(p.rear,center);
    if(length<8||length>20||Math.cos(p.heading-heading)<.65)return null;
    const side=(x,y)=>add(center,heading,x,y);
    return [room(p,-1),side(-3,-3),side(3,-3),side(3,3),side(-3,3),room(p,1)];
  };
  const one=approach(a),two=approach(b);
  if(!one||!two)return null;
  const section=(part,polygon)=>({depthM:part.depthM,polygon,areaM2:area(polygon)});
  const galleries=interval?[section(a,one),section(b,two)]:
    [section(a,[...one.slice(0,3),two[5],two[0],...one.slice(3)])];
  const path=[a.staff.service,a.inner,a.rear,center,b.rear,b.inner,b.staff.service];
  return {center,path,galleries,distanceM:routeMetres(path)+interval,
    lift:interval?{shaft:center,sizeM:2.4,fromM:a.depthM,toM:b.depthM}:null};
}

export function railYardGeometry(yard,lines){
  const {id,feeds,layout,capacity,inspection,type,depthM}=yard;
  requireId(id);
  ok((feeds.length===1||feeds.length===2)&&feeds.length===layout.length,'missing yard feeds');
  const load=lineId=>lines instanceof Map?lines.get(lineId):lines.find(l=>l.id===lineId);
  const parts=feeds.map((row,i)=>expand(row,layout[i],load(row[0]),id+'/'+i));
  const bays=parts.flatMap(p=>p.bays),tracks=parts.flatMap(p=>p.tracks),staff=parts.map(p=>p.staff);
  ok(capacity===parts.reduce((n,p)=>n+p.count,0)&&inspection===parts.reduce((n,p)=>n+p.inspection,0)&&
    depthM===Math.min(...parts.map(p=>p.depthM))&&type===(capacity>=4?'depot':'workshop'),
    'yard roster does not match its geometry');
  const common=parts.length===2?yardWorkroom(parts[0],parts[1],yard.room):null;
  ok(parts.length===1?yard.room==null:!!common,'invalid workshop connection');
  const zones=[...parts,...common?.galleries??[]];
  const station=load(feeds[0][0]).stations[feeds[0][1]];
  const name=station.name+(type==='depot'?'车辆段':'停车检修库');
  return {id,name,type,depthM,capacity,inspection,footprint:parts[0].polygon,
    common,polygons:zones.map(p=>p.polygon),areaM2:zones.reduce((n,p)=>n+p.areaM2,0),tracks,bays,staff,feeds:parts};
}

function locate(points,distanceM){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=dist(a,b);
    if(distanceM<=d||i===points.length-1)return lerp(a,b,distanceM/d);
    distanceM-=d;
  }
  throw Error('empty track');
}
// distanceM is measured from the terminal door reference along the
// turnout to a specific bay. Decreasing the distance reverses the train
// without swapping ends. The caller must hold the lock and clearFirst.
export function yardMove(geometry,bayId,distanceM){
  const bay=geometry.bays.find(b=>b.id===bayId);
  if(!bay||!Number.isFinite(distanceM)||distanceM<0||distanceM>bay.distanceM)return null;
  const track=geometry.tracks.find(t=>t.id===bay.trackId),path=track.points;
  const half=length/(2*m),point=locate(path,distanceM);
  const a=locate(path,distanceM-half),b=locate(path,distanceM+half);
  const angle=track.orientation===1?azimuth(a,b):azimuth(b,a);
  const carCenter=add(point,angle,-doorU/m);
  return {point,carCenter,angle,doorU,distanceM,lengthM:bay.distanceM,remainingM:bay.distanceM-distanceM,
    vehicleId:bay.vehicleId,lineId:bay.lineId,bayId,trackId:track.id,depthM:bay.depthM,lock:track.lock};
}
