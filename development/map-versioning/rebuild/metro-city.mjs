// Main-city rail. The settlement programme supplies the number of physical
// stations, the measured neighbourhood supplies street axes, real public
// lobbies and walkable demand. No building, private access or bay is changed.
import {isDeepStrictEqual as same} from 'node:util';
import {metre as m,pixelsPerKm} from '../../../site/city2d-grid.js';
import {buildingPrefix,routeMetres} from '../../../site/city2d-map-contract.js';
import {streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {createStreetNetwork} from '../../../site/city2d-rebuild-streets.js';
import {cityLobby,cityPlatform} from '../../../site/city2d-rebuild-metro-city.js';
import {surface} from './land.mjs';
import {settlementComponents} from './settlement-components.mjs';

const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const sum=(rows,f)=>rows.reduce((n,q)=>n+f(q),0);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const compare=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const bin=160*m;
const bucket=(x,y)=>x*8192+y;
const cellAt=([x,y])=>[Math.floor(x/bin),Math.floor(y/bin)];
const frame=(axis,along,cross)=>axis?[cross,along]:[along,cross];
const proposal=input=>input.settlements.filter(s=>s.facilities.metro>0);
const under=(p,r)=>[p[0]-r*m,p[1]-r*m,2*r*m,2*r*m];
const lineDepth=[30,42],spacing=5.6;
const gapTo=(p,a,b)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const k=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
  return gap(p,[a[0]+dx*k,a[1]+dy*k]);
};

function sample(shard,source){
  const place=shard.places.find(p=>p.id===source.id),centre=source.center.map(n=>n*pixelsPerKm);
  check(place,'missing main-city settlement');
  const cells=new Map(),frontages=[new Map(),new Map()],candidates=[];
  const components=settlementComponents(shard,place),populations=new Map();
  function road(axis,v,length){
    const map=frontages[axis];
    map.set(v,(map.get(v)??0)+length);
  }
  for(const [blockIndex,record] of place.blocks.entries()){
    const block=readBlock(shard,place,record);
    if(block.extension)continue;
    const {i,j,nx,ny}=block,component=components[blockIndex];
    for(const y of [j,j+ny])road(0,streetY(y),840*nx);
    for(const x of [i,i+nx])road(1,streetX(x),streetY(j+ny)-streetY(j));
    for(const lot of block.lots){
      const {id,spec,point}=lot,[x,y]=cellAt(point),key=bucket(x,y);
      if(!cells.has(key))cells.set(key,{x,y,point:[(x+.5)*bin,(y+.5)*bin],masses:[0,0,0],reps:[],nearest:1400});
      const row=cells.get(key);
      // Resident and workstation places are design capacities. Public
      // destination weights use the measured seats, beds and service places;
      // these figures are never treated as recorded passenger journeys.
      const civic=spec.kind==='service'&&!['office','manufacturing-workshop'].includes(spec.type);
      const demand=[spec.people??0,spec.workstations??0,civic?spec.capacity.amount:0];
      populations.set(component,(populations.get(component)??0)+demand[0]);
      for(let k=0;k<3;k++){
        const n=demand[k];
        row.masses[k]+=n;
        if(n>(row.reps[k]?.n??0))row.reps[k]={point,id,n,component};
      }
      const lobby=cityLobby(lot);
      if(lobby)candidates.push({id,point,shaft:lobby.shaft,insideM:routeMetres(lobby.path),
        component,public:civic});
    }
  }
  const rows=[...cells.values()];
  const masses=[0,1,2].map(k=>sum(rows,r=>r.masses[k]));
  check(masses.every(n=>n>0),'missing city demand');
  // Give residential access, work trips and shared services independent
  // influence so that a vast single industrial floor cannot absorb a city.
  for(const r of rows){
    const share=sum([0,1,2],k=>[.45,.30,.25][k]*r.masses[k]/masses[k]);
    r.weight=share*(1+.5*Math.min(1,gap(centre,r.point)/3000));
  }
  function near(p,count){
    const [x,y]=cellAt(p),out=[];
    for(let u=x-count;u<=x+count;u++)for(let v=y-count;v<=y+count;v++){
      const q=cells.get(bucket(u,v));if(q)out.push(q);
    }
    return out;
  }
  const streets=frontages.map(map=>[...map].map(([offset,length])=>({offset,length})));
  return {source,centre,rows,candidates,streets,near,masses,populations};
}

function quantile(rows,k,fraction){
  const ordered=rows.slice().sort((a,b)=>a.point[k]-b.point[k]);
  let rest=sum(rows,r=>r.weight)*fraction;
  for(const row of ordered)if((rest-=row.weight)<=0)return row.point[k];
  return ordered.at(-1).point[k];
}

function corridors(model,n,axis){
  const {rows,streets}=model;
  const best=Math.max(...streets[axis].map(q=>q.length));
  return Array.from({length:n},(_,i)=>{
    const target=quantile(rows,1-axis,(i+.5)/n);
    const value=q=>Math.abs(q.offset-target)/m-240*q.length/best;
    const {offset}=streets[axis].reduce((a,b)=>value(b)<value(a)?b:a);
    return {axis,offset,depthM:lineDepth[axis],stops:[]};
  });
}

function trunk(model){
  const {rows,source}=model,planned=source.facilities.metro;
  const n=Math.max(4,Math.round(Math.sqrt(planned*.72)));
  let best=Infinity,selected;
  // Choose the orientation split on actual demand and measured street
  // frontages. The resulting number, spacing and lengths differ by city.
  for(let h=2;h<=n-2;h++){
    if(Math.abs(h-(n-h))>2)continue;
    const horizontal=corridors(model,h,0),vertical=corridors(model,n-h,1);
    const lines=[...horizontal,...vertical];
    const cost=sum(rows,row=>{
      const distance=lines.map(l=>Math.abs(l.offset-row.point[1-l.axis])/m);
      return row.weight*(Math.min(...distance)**1.25+.12*(Math.min(...distance.slice(0,h))+
        Math.min(...distance.slice(h))));
    });
    if(cost<best){selected={horizontal,vertical,lines};best=cost}
  }
  const prefix='xlu-'+buildingPrefix(source.id).slice(4,-1);
  for(const [i,line] of selected.lines.entries()){
    line.id=prefix+'-l'+(i+1);
    line.name=source.name+'通勤'+(i+1)+'号线';
  }
  return {...selected,prefix};
}

function solve(shard,input,constraints,model){
  const {candidates,near,source,centre}=model,{lines,horizontal,vertical,prefix}=trunk(model);
  const district=surface(input.boundary),view=openDistrict(shard);
  const network=createStreetNetwork(view),used=new Set(),served=new Set(),all=[];
  const existing=(shard.metro?.lines??[]).filter(l=>!l.id.startsWith('xlu-')&&!l.id.startsWith('xlr-'));
  function clearShaft(p){
    for(const l of lines)if(Math.abs(p[1-l.axis]-l.offset)<10*m)return false;
    for(const l of existing){
      for(const s of l.stations)for(const e of [s,...s.exits??[]])if(gap(p,e.shaft)<12)return false;
      for(const path of [l.track,l.returnTrack??[]])for(let i=1;i<path.length;i++)
        if(gapTo(p,path[i-1],path[i])<8)return false;
    }
    return true;
  }
  function option(c,l){
    const {axis,offset,depthM}=l,along=c.shaft[axis],project=frame(axis,along,offset);
    const back=frame(axis,along+14*m,offset);
    // Both wells, the platform and the unobstructed turnout throat are on
    // dry, reserved land. Only sealed, grade-separated running tunnels can
    // pass below the river or another alignment.
    const box=axis?[offset-10*m,along-65*m,20*m,130*m]:[along-65*m,offset-10*m,130*m,20*m];
    const accessM=c.insideM+gap(c.shaft,back)+14+depthM;
    if(accessM>410||!district.contains(box)||!constraints.terrainClear(box,true))return null;
    return {line:l,accessM,along,project};
  }
  const pool=[];
  for(const c of candidates){
    if(!clearShaft(c.shaft)||!constraints.terrainClear(under(c.shaft,3),true))continue;
    const approaches=lines.map(l=>option(c,l)).filter(Boolean);
    if(!approaches.length)continue;
    const neighbours=near(c.point,7).map(r=>({r,d:gap(c.point,r.point)})).filter(q=>q.d<1100);
    pool.push({...c,approaches,neighbours});
  }
  // Denser cities require shorter interstation runs. Use projected, dry
  // platform extents to estimate available line length. Even the closest
  // stops leave more than the full 240 m needed by the terminal turnout.
  const span=sum(lines,line=>{
    const positions=pool.flatMap(c=>c.approaches.filter(a=>a.line===line).map(a=>a.along));
    return (Math.max(...positions)-Math.min(...positions))/m;
  });
  const intervals=source.facilities.metro+horizontal.length*vertical.length-lines.length;
  const minimum=clamp(.52*span/intervals,325,500);
  // Each selected entrance has to be physically reachable from a measured
  // residential door. A demand cell or straight distance is never a path.
  function proof(c,budget){
    const cap=800-budget;
    const homes=c.neighbours.map(q=>q.r.reps[0]).filter(q=>q?.component===c.component)
      .map(home=>({...home,d:gap(home.point,c.point)})).filter(h=>h.d<cap)
      .sort((a,b)=>a.d-b.d||compare(a,b));
    for(const h of homes.slice(0,16)){
      const walk=network.walk(h.point,c.point,{limit:1600});
      if(!walk||walk.distanceM>cap)continue;
      const back=network.walk(c.point,h.point,{limit:1600});
      if(!back||back.distanceM>cap)continue;
      return {door:h.id,walkM:Math.max(walk.distanceM,back.distanceM)};
    }
    return null;
  }
  function room(c,options){
    return !used.has(c.id)&&options.every(a=>a.line.stops.every(s=>Math.abs(s.along-a.along)>=minimum*m))&&
      all.every(t=>gap(c.point,t.point)>=275);
  }
  function add(rows){
    rows.sort((a,b)=>b.value-a.value||compare(a.c,b.c));
    for(const {c,options} of rows){
      const accessM=Math.max(...options.map(o=>o.accessM));
      const home=proof(c,accessM);
      if(!home)continue;
      const n=all.length+1,id=prefix+'-s'+n,point=c.point;
      const east=point[0]-centre[0],south=point[1]-centre[1];
      const zone=gap(point,centre)<500?'中心':Math.abs(east)>Math.abs(south)?(east>0?'东':'西'):(south>0?'南':'北');
      const name=source.name.replace(/[市城]$/,'')+zone+String(n).padStart(2,'0')+'站';
      const hub={id,name,point,plotId:c.id,lines:options.map(a=>a.line.id),home};
      all.push(hub);used.add(c.id);served.add(c.component);
      for(const a of options)a.line.stops.push({hub,along:a.along});
      for(const {r,d} of c.neighbours)r.nearest=Math.min(r.nearest,d+accessM);
      return true;
    }
    return false;
  }
  for(const first of horizontal)for(const second of vertical){
    const best=[];
    for(const c of pool){
      const a=c.approaches.find(q=>q.line===first),b=c.approaches.find(q=>q.line===second);
      if(!a||!b||!room(c,[a,b])||a.accessM+b.accessM>735)continue;
      best.push({c,options:[a,b],value:-(a.accessM+b.accessM)+(c.public?40:0)});
    }
    check(add(best),'no physical interchange '+source.name+' '+first.id+' '+second.id);
  }
  while(all.length<source.facilities.metro){
    const best=[];
    const short=lines.find(l=>l.stops.length<3);
    for(const c of pool)for(const a of c.approaches){
      if(short&&a.line!==short||!room(c,[a]))continue;
      let gain=0;
      for(const {r,d} of c.neighbours){
        const served=d+a.accessM;
        if(served<r.nearest)gain+=r.weight*(r.nearest-served);
      }
      const fragment=served.has(c.component)?0:Math.min(1,model.populations.get(c.component)/2500);
      const value=gain*(c.public?1.15:1)*(1+fragment)/(1+a.accessM/500);
      best.push({c,options:[a],value});
    }
    check(add(best),'no viable station '+source.name+' '+all.length);
  }
  return {stations:all,lines};
}

function alignment(l,view,district,area){
  const {axis,offset,depthM,id,name}=l;
  const ordered=l.stops.slice().sort((a,b)=>a.along-b.along);
  const start=ordered[0].along,end=ordered.at(-1).along;
  const back=offset-spacing*m/2;
  check(end-start>=(2*240)*m,'short city turnout');
  const track=[],returnTrack=[],stations=[];
  function node(at,fraction){
    track.push(frame(axis,at,back));
    returnTrack.push(frame(axis,at,back+spacing*m*fraction));
  }
  // The original car has a 2.25 m body. An intermediate island therefore
  // has 3.35 m clear width, and its waiting point is within 44 units of
  // either real door. Smooth 180 m transitions join shared turnbacks.
  const ease=t=>t*t*(3-2*t);
  for(const [i,{hub,along}] of ordered.entries()){
    if(i===1)for(let k=0;k<=18;k++)node(start+(60+k*10)*m,ease(k/18));
    if(i===ordered.length-1)for(let k=18;k>=0;k--)node(end-(60+k*10)*m,ease(k/18));
    const gate=cityPlatform(view.locate(hub.plotId),axis,offset,depthM);
    check(gate,'missing public elevator');
    const station={...gate,id:id+'-s'+(i+1),hub:hub.id,name:hub.name,trackIndex:track.length};
    stations.push(station);
    node(along,i===0||i===ordered.length-1?0:1);
  }
  const envelope=axis?[offset-10*m,start-60*m,20*m,end-start+120*m]:[start-60*m,offset-10*m,end-start+120*m,20*m];
  check(area.contains(envelope),'city railway crosses boundary');
  return {id,name,mode:'地铁',district,axis,offset,depthM,stations,track,returnTrack,
    separationM:spacing,headwayMs:180000,lengthM:routeMetres(track),returnLengthM:routeMetres(returnTrack),
    status:'candidate'};
}

function compile(shard,input,constraints){
  const proposals=proposal(input);
  if(!proposals.length)return null;
  const [source]=proposals;
  check(proposals.length===1&&source.kind==='main'&&source.districtId===shard.district,'ambiguous city programme');
  const model=sample(shard,source),area=surface(input.boundary);
  const network=solve(shard,input,constraints,model);
  const city={settlement:source.id,planned:source.facilities.metro,stations:network.stations};
  const view=openDistrict(shard),lines=network.lines.map(l=>alignment(l,view,shard.district,area));
  return {city,lines};
}
function totals(data){
  if(!data)return {lines:0,lifts:0,trackM:0,stations:0,transfers:0,planned:0};
  const {city,lines}=data;
  return {lines:lines.length,lifts:sum(lines,l=>l.stations.length),
    trackM:sum(lines,l=>l.lengthM+l.returnLengthM),stations:city.stations.length,
    transfers:city.stations.filter(s=>s.lines.length>1).length,planned:city.planned};
}

export function planCityMetro({shard,summary},input,constraints){
  const data=compile(shard,input,constraints);
  if(!data)return;
  const m=shard.metro??={lines:[],links:[],access:[]};
  check(!m.city&&!m.lines.some(l=>l.id.startsWith('xlu-')),'duplicate city network');
  m.city=data.city;m.lines.push(...data.lines);
  const t=totals(data),s=summary.streets;
  s.metroLines=(s.metroLines??0)+t.lines;s.stationLifts=(s.stationLifts??0)+t.lifts;
  s.railLengthM=(s.railLengthM??0)+t.trackM;
  s.feederLinks=m.links.length;s.metroDoors??=0;s.walkDoors??=0;
  s.cityMetroStations=t.stations;s.cityMetroTransfers=t.transfers;s.cityMetroPlanned=t.planned;
  return t;
}

export function auditCityMetro(shard,input,constraints){
  const data=compile(shard,input,constraints),lines=shard.metro?.lines.filter(l=>l.id.startsWith('xlu-'))??[];
  check(same(data?.city,shard.metro?.city)&&same(data?.lines??[],lines),'urban station survey mismatch '+shard.district);
  return totals(data);
}
