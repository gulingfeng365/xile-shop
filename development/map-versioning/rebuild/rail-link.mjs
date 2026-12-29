// Public transfer survey. One record is a bidirectional connection between
// two actual station platforms, never a second entrance or an inferred fare.
// All geometry stays in the national 24-unit grid until a distance operation.
import assert from 'node:assert/strict';
import {metre as m} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {planFootway} from '../../../site/city2d-rebuild-itinerary.js';
import {parentPin} from './station-scan.mjs';
import {surface} from './land.mjs';
import {near,clash,rings} from './regional-clearance.mjs';
import {adjacentTracks,routeGallery} from './rail-link-ground.mjs';

const viaM=12,verticalMarginM=6,limitM=300,budgetM=800;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const order=(a,b)=>compare(a.a,b.a)||compare(a.b,b.b);
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/m;
const equal=(a,b)=>gap(a,b)<1e-7;
const walkMs=d=>Math.ceil(d/1.4*1000);
const liftMs=d=>d===0?0:4000+Math.ceil(d/2*1000);
const point=p=>p?.length===2&&p.every(Number.isFinite);
const pair=(a,b)=>JSON.stringify(a<b?[a,b]:[b,a]);
const axis=(a,b)=>[b[0]-a[0],b[1]-a[1]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function path(g){
  assert.ok(point(g.point)&&point(g.shaft)&&point(g.platform)&&g.access?.length>=2&&
    g.access.every(point)&&equal(g.access[0],g.point)&&
    equal(g.access.at(-1),g.platform),'missing surveyed access '+g.id);
  const start=g.access.findIndex(p=>equal(p,g.shaft));
  assert.ok(start>=0&&Number.isSafeInteger(g.depthM)&&g.depthM>=viaM+verticalMarginM,'invalid station shaft '+g.id);
  const depth=g.galleryDepthM??g.depthM;
  assert.ok(Number.isSafeInteger(depth)&&depth>=viaM&&depth<=g.depthM,'invalid gallery level '+g.id);
  if(g.galleryDepthM!=null)assert.ok(depth<g.depthM&&start>=1&&start<g.access.length-2,
    'missing second lift '+g.id);
  let horizontal=0,ms=0,surfaceMs=0;
  for(let i=1;i<g.access.length;i++){
    const d=gap(g.access[i-1],g.access[i]);
    if(i<=start)surfaceMs+=walkMs(d);
    else{horizontal+=d;ms+=walkMs(d)}
  }
  return {start,depth,metres:horizontal+g.depthM-viaM,
    transferMs:ms+liftMs(depth-viaM)+liftMs(g.depthM-depth),
    streetMs:surfaceMs+ms+liftMs(depth)+liftMs(g.depthM-depth)};
}

function reservations(shard,boundary,water){
  const area=surface(boundary),walls=[],shafts=[],tunnels=[];
  for(const points of rings(boundary))for(let i=1;i<points.length;i++)
    walls.push([points[i-1],points[i]]);
  // There is a 6 m vertical separation to the shallowest trains (-18)
  // and pedestrian subways (-6). Any tube, rail or access lane inside
  // this vertical band is a hard obstacle. Shafts need their own margin.
  function reserve(points,z,pad){
    assert.ok(Number.isFinite(z));
    if(Math.abs(z-viaM)>=verticalMarginM)return;
    for(let i=1;i<points.length;i++)tunnels.push([points[i-1],points[i],pad]);
  }
  for(const l of shard.metro.lines){
    for(const running of [l.track,l.returnTrack])if(running)reserve(running,l.depthM,8);
    for(const s of l.stations)for(const g of [s,...s.exits??[]]){
      const {start,depth}=path(g);
      shafts.push({point:g.shaft,station:s});
      if(g.galleryDepthM!=null){
        const end=g.access.at(-2);
        reserve(g.access.slice(start,-1),depth,8);
        // An inner city lift starts at its gallery, not at street level.
        // Keep the existing shaft buffer for all surface lifts, passage
        // shafts and secondary entrances reaching the 12 m concourse.
        if(depth-viaM<verticalMarginM)shafts.push({point:end,station:s});
        reserve([end,g.platform],g.depthM,8);
      }else reserve(g.access.slice(start),g.depthM,8);
    }
  }
  for(const tube of shard.passages??[]){
    for(const g of tube.ends){
      assert.ok(point(g.shaft),'invalid passage shaft '+g.id);
      shafts.push({point:g.shaft});
    }
    reserve(tube.path.slice(1,-1),tube.depthM,8);
  }
  return (first,last,a=first.shaft,b=last.shaft)=>{
    const width=7*m;
    for(const [x,y] of [a,b])if(!area.contains([x-width,y-width,2*width,2*width]))return false;
    if(walls.some(([p,q])=>clash(a,b,p,q,width)))return false;
    if(shafts.some(({point:p,station:s})=>{
      const own=t=>s&&(s===t||t.hub&&t.hub===s.hub)&&equal(t.shaft,p);
      return !own(first)&&!own(last)&&near(p,a,b,7*m);
    }))return false;
    if(tunnels.some(([p,q,pad])=>clash(a,b,p,q,pad*m)))return false;
    const d=gap(a,b)*m;
    if(!d)return !water(a,b);
    const [dx,dy]=axis(a,b).map(x=>x/d*width);
    const at=(p,sign)=>[p[0]-dy*sign,p[1]+dx*sign];
    for(const sign of [-1,0,1])if(water(at(a,sign),at(b,sign)))return false;
    if(water(at(a,-1),at(a,1))||water(at(b,-1),at(b,1)))return false;
    return true;
  };
}

// The service test includes the old ticket hall, every walking and lift
// segment, the actual train run and a uniform arrival over its headway.
// No census or observed ridership is inferred from a station's name.
function market(stations,view){
  const routes=new Map(),arms=new Map();
  const accessCosts=new Map();
  let ground;
  // A faster trunk can hide a pointless feeder. If a passenger can
  // reach the other platform faster on foot both ways, that end pair
  // cannot by itself justify a new interchange. Never infer a walk from
  // proximity alone. Check both streets, passage lifts and the platform.
  function redundantArm(x,b,time){
    const a=x.far,limit=budgetM-b.access.metres-viaM-gap(b.stop.point,b.stop.shaft);
    const fastest=Math.min(x.inward,x.outward)+time;
    const direct=gap(a.stop.point,b.stop.point);
    if(direct>limit||walkMs(direct)+b.access.streetMs>fastest)return false;
    const key=a.id+' '+b.id;
    if(!accessCosts.has(key)){
      ground??=streetGround(view());
      let worst=0;
      for(const [from,to] of [[a.stop,b.stop],[b.stop,a.stop]]){
        const walk=planFootway({pin:parentPin,from,to,ground,walkLimitM:limit});
        if(!walk){worst=Infinity;break}
        worst=Math.max(worst,walk.durationMs+b.access.streetMs);
      }
      accessCosts.set(key,worst);
    }
    return accessCosts.get(key)<=fastest;
  }
  function ride(a,b){
    const raw=stations.get(a).line;
    if(!routes.has(raw.id))routes.set(raw.id,compileMetroLine(raw));
    const line=routes.get(raw.id),t=nextMetroDeparture(line,a,b,0);
    assert.ok(t,'missing public departure '+line.id);
    return line.headwayMs/2+(t.departMs-t.closeMs)+t.rideMs+(t.alightMs-t.arriveMs);
  }
  function ends(s){
    if(arms.has(s.id))return arms.get(s.id);
    const raw=s.line,list=[];
    for(const v of raw.stations){
      if(v.id===s.id)continue;
      const far=stations.get(v.id);
      const leg=(a,b)=>far.access.streetMs+ride(a,b);
      const vector=axis(s.track,far.track);
      list.push({far,vector,length:Math.hypot(...vector),inward:leg(v.id,s.id),outward:leg(s.id,v.id)});
    }
    arms.set(s.id,list);
    return list;
  }
  function benefit(a,b,time){
    let value=0;
    for(const x of ends(a))for(const y of ends(b)){
      // Two branches pointing back into the same narrow corridor do not
      // connect two catchments. A through pair or a crossing does.
      const cosine=dot(x.vector,y.vector)/(x.length*y.length);
      if(!Number.isFinite(cosine)||cosine>.75)continue;
      const d=gap(x.far.stop.point,y.far.stop.point);
      if(d<=budgetM)continue;
      const elapsed=time+Math.max(x.inward+y.outward,y.inward+x.outward);
      const gain=1-elapsed/walkMs(d);
      if(gain>0&&!redundantArm(x,b,time)&&!redundantArm(y,a,time))
        value=Math.max(value,gain*(1+(1-cosine)/4));
    }
    return value;
  }
  return {benefit,ride};
}

function inventory(shard){
  const stations=new Map(),ids=new Set(),gates=new Set();
  for(const line of shard.metro.lines){
    assert.ok(line.id&&!ids.has(line.id)&&line.district===shard.district&&line.mode==='地铁'&&line.stations.length>=2,
      'unknown rail service '+line.id);
    ids.add(line.id);
    for(const stop of line.stations){
      const {id,shaft}=stop,track=line.track[stop.trackIndex];
      assert.ok(point(track)&&stop.depthM===line.depthM,'invalid station '+id);
      for(const g of [stop,...stop.exits??[]]){
        assert.ok(g.id&&!gates.has(g.id)&&g.depthM===stop.depthM&&
          point(g.platform)&&equal(g.platform,stop.platform)&&
          (!g.district||g.district===shard.district),'duplicate or invalid entrance '+g.id);
        gates.add(g.id);
      }
      stations.set(id,{id,line,stop,shaft,track,access:path(stop)});
    }
  }
  return stations;
}

// The initial hubs are the same physical lift at the intersection of
// two established city lines. Their platform IDs remain independent.
function candidates(shard,context,stations){
  const clear=reservations(shard,context.boundary,context.water);
  const {benefit,ride}=market(stations,()=>view??=openDistrict(shard));
  const tracks=adjacentTracks(shard.metro.lines);
  let view;
  const sorted=[...stations.values()].sort((a,b)=>compare(a.id,b.id));
  const mandatory=[],options=[];
  for(const [i,a] of sorted.entries())for(let k=i+1;k<sorted.length;k++){
    const b=sorted[k];
    if(a.line.id===b.line.id)continue;
    const direct=gap(a.shaft,b.shaft);
    const shared=a.stop.hub!=null&&a.stop.hub===b.stop.hub;
    if(shared)assert.ok(equal(a.shaft,b.shaft),'inconsistent city hub '+a.stop.hub);
    if(!shared&&(direct<8||direct>limitM))continue;
    const budget=Math.min(limitM,budgetM-a.access.metres-b.access.metres);
    const safe=(p,q)=>clear(a.stop,b.stop,p,q);
    const ends=[a.shaft,b.shaft],lines=[a.line.id,b.line.id];
    const base={a:a.id,b:b.id,shared,lines,ends};
    const liftTime=a.access.transferMs+b.access.transferMs;
    if(shared){
      assert.ok(budget>=0&&safe(...ends),'unreachable shared hub '+a.stop.hub);
      mandatory.push({...base,segments:[],d:0,time:liftTime,metres:a.access.metres+b.access.metres});
      continue;
    }
    if(direct>budget||!safe(...ends))continue;
    const path=routeGallery(view??=openDistrict(shard),...ends,tracks,...lines,safe,budget);
    if(!path)continue;
    const segments=path.slice(1).map((q,i)=>[path[i],q]);
    const d=segments.reduce((total,[p,q])=>total+gap(p,q),0);
    const time=segments.reduce((ms,[p,q])=>ms+walkMs(gap(p,q)),liftTime);
    const metres=d+a.access.metres+b.access.metres;
    const gain=benefit(a,b,time);
    const headway=Math.min(a.line.headwayMs??180000,b.line.headwayMs??180000);
    if(gain>0)options.push({...base,d,time,metres,segments,score:gain/(1+time/headway)});
  }
  return {mandatory,options,stations,ride};
}

function choose({mandatory,options,stations,ride}){
  const selected=[],corridors=[],used=new Set(),joined=new Set(),targets=new Map(),walks=new Map();
  function attach(line,station,other,time){
    if(!targets.has(line))targets.set(line,new Set());
    targets.get(line).add(station);
    if(!walks.has(station))walks.set(station,new Map());
    walks.get(station).set(other,time);
  }
  function select(row){
    const [u,v]=row.lines,[a,b]=row.ends;
    joined.add(pair(u,v));
    attach(u,row.a,row.b,row.time);attach(v,row.b,row.a,row.time);
    selected.push(row);
    if(!row.shared){
      used.add(a.join(','));used.add(b.join(','));
      corridors.push(row);
    }
  }
  // Joining a second line in the same network is useful if reaching that
  // platform would still take longer by the existing train connections.
  function redundant({a,b,time,lines:[u,v]}){
    if(!targets.has(u)||!targets.has(v))return false;
    const queue=[a],times=new Map([[a,0]]);
    function relax(key,cost){
      if(cost>time||cost>=(times.get(key)??Infinity))return;
      times.set(key,cost);queue.push(key);
    }
    while(queue.length){
      const current=queue.pop(),line=stations.get(current).line.id,t=times.get(current);
      if(current===b)return true;
      for(const [id,ms] of walks.get(current)??[])relax(id,t+ms);
      for(const id of targets.get(line)??[])if(id!==current)relax(id,t+ride(current,id));
      if(line===v)relax(b,t+ride(current,b));
    }
    return false;
  }
  // Distinct stops open onward destinations. Weight the marginal benefit
  // by the square root of the number of available boarding locations so a
  // dense trunk does not crowd out a useful link between two small lines.
  function priority({score,lines}){
    return score*Math.sqrt(1+(targets.get(lines[0])?.size??0)+(targets.get(lines[1])?.size??0));
  }
  for(const row of mandatory)select(row);
  // A single gallery per public shaft and line pair. Leave at least one
  // ordinary 35 m block between junction centres, and 8 m clear between
  // their actual tubes. Existing common shafts need no horizontal tunnel.
  const midpoint=({ends:[p,q]})=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
  options.sort((a,b)=>a.d-b.d||order(a,b));
  while(options.length){
    let index=0,value=priority(options[0]);
    for(let i=1;i<options.length;i++){
      const next=priority(options[i]);
      if(next>value){index=i;value=next}
    }
    const [row]=options.splice(index,1),[a,b]=row.ends;
    if(used.has(a.join(','))||used.has(b.join(','))||joined.has(pair(...row.lines)))continue;
    if(corridors.some(other=>other.segments.some(([p,q])=>
        row.segments.some(([u,v])=>clash(u,v,p,q,8*m)))))continue;
    if(selected.some(other=>gap(midpoint(row),midpoint(other))<35)||redundant(row))continue;
    select(row);
  }
  const stats={links:selected.length,hubs:mandatory.length,corridors:corridors.length,
    metres:0,maxCorridorM:0,maxTransferM:0,maxTransferMs:0,stations:0,lines:targets.size,multiStationLines:0};
  for(const rows of targets.values()){
    stats.stations+=rows.size;
    if(rows.size>1)stats.multiStationLines++;
  }
  for(const r of selected){
    stats.metres+=r.d;
    stats.maxCorridorM=Math.max(stats.maxCorridorM,r.d);
    stats.maxTransferM=Math.max(stats.maxTransferM,r.metres);
    stats.maxTransferMs=Math.max(stats.maxTransferMs,r.time);
  }
  for(const k of ['metres','maxCorridorM','maxTransferM'])stats[k]=Math.round(stats[k]*1000)/1000;
  const links=selected.sort(order).map(({a,b,segments})=>segments.length>1?
    {a,b,viaM,via:segments.slice(1).map(([p])=>p)}:{a,b,viaM});
  return {links,stats};
}

export function planRailLinks(shard,{boundary,water}){
  assert.ok(m===24&&typeof water==='function'&&boundary,'district geometry required');
  return choose(candidates(shard,{boundary,water},inventory(shard)));
}

export function auditRailLinks(shard,{boundary,water},links){
  const expected=planRailLinks(shard,{boundary,water});
  assert.deepEqual(links,expected.links,'unverified railway transfer '+shard.district);
  return expected.stats;
}
