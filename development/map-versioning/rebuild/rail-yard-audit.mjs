// Independent geometric replay of the stored records. The planner's score
// and choice of terminal are deliberately not used as evidence of access.
import assert from 'node:assert/strict';
import {metre as m} from '../../../site/city2d-grid.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {compileMetroLine,metroTrainAt,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {railYardGeometry,yardBody,yardMove} from '../../../site/city2d-rebuild-yard.js';
import {inside,closeTo,yardSite,workroomVolumes} from './rail-yard-site.mjs';
import {touches} from './land.mjs';
const gap=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const same=(p,q)=>gap(p,q)<1e-5;
const dx=yardBody.length/2,dy=yardBody.width/2;
const corners=[[-dx,-dy],[dx,-dy],[dx,dy],[-dx,dy]];
function occupied(pose){
  const [x,y]=pose.carCenter,c=Math.cos(pose.angle),s=Math.sin(pose.angle);
  return corners.map(([u,v])=>[x+u*c-v*s,y+u*s+v*c]);
}
function angleBetween(a,b){return Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))}
function paths(part,common,approach){
  const s=part.staff;
  return [approach,s.walk,s.spine,...s.aisles,...(common?[[s.service,part.inner,part.rear,common.center]]:[])];
}
function pathSafe(pose,walks){
  const [x,y]=pose.carCenter,c=Math.cos(pose.angle),s=Math.sin(pose.angle);
  const local=([u,v])=>[(u-x)*c+(v-y)*s,(v-y)*c-(u-x)*s];
  for(const path of walks){
    let previous=local(path[0]);
    for(let k=1;k<path.length;k++){
      const p=local(path[k]);
      // Radius eight is the existing avatar clearance, retained even at
      // the end of a train projecting beyond the stopping anchor.
      if(touches(previous,p,-dx-8,-dy-8,dx+8,dy+8))return false;
      previous=p;
    }
  }
  return true;
}
function within(part,p){
  if(inside(part.polygon,p))return true;
  // On departure the back of a train still rests on the running track.
  // Use the metro's existing 0.25 m swept allowance: the nose may already
  // have started rotating at the first switch before the tail passes zero.
  const x=p[0]-part.origin[0],y=p[1]-part.origin[1],c=Math.cos(part.outward),s=Math.sin(part.outward);
  const along=x*c+y*s;
  return along<=1e-5&&along>=-dx-Math.abs(yardBody.doorU)-1e-5&&Math.abs(y*c-x*s)<=dy+.25*m;
}

// A train leaves only its own route empty. Adjacent sidings may remain
// occupied, including while a vehicle is rotating through the last switch.
// Add half a metre on each side of both bodies and check all four axes.
export function trainClearance(a,b){
  const x=b.carCenter[0]-a.carCenter[0],y=b.carCenter[1]-a.carCenter[1];
  const u=dx+.5*m,v=dy+.5*m;
  if(x*x+y*y>4*(u*u+v*v))return true;
  const c=Math.abs(Math.cos(a.angle-b.angle)),s=Math.abs(Math.sin(a.angle-b.angle));
  function apart(theta){
    const i=Math.cos(theta),j=Math.sin(theta);
    return Math.abs(x*i+y*j)>=u*(1+c)+v*s||Math.abs(y*i-x*j)>=v*(1+c)+u*s;
  }
  return apart(a.angle)||apart(b.angle);
}

function inspectTrack(geometry,part,track,start,stats,sweep,approach){
  const points=track.points,bays=part.bays.filter(b=>b.trackId===track.id);
  assert.ok(bays.length&&same(points[0],start.point)&&track.lengthM===routeMetres(points));
  const walks=paths(part,geometry.common,approach),ahead=[],distances=[0];
  const adjacent=part.bays.filter(b=>b.trackId!==track.id);
  for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k],d=gap(a,b);
    assert.ok(d>0,'zero length turnout');
    distances.push(distances.at(-1)+d/m);
    if(k<2)continue;
    const p=points[k-2],det=Math.abs((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]));
    if(det>1e-4){
      const r=gap(p,a)*d*gap(p,b)/(2*det*m);
      assert.ok(r>=55,'unsafe siding radius '+r+' '+track.id);
      stats.minRadiusM=Math.min(stats.minRadiusM,r);
    }
  }
  for(const bay of bays){
    assert.deepEqual(bay.clearFirst,ahead,'tandem order');ahead.push(bay.id);
    const pose=yardMove(geometry,bay.id,bay.distanceM);
    assert.ok(pose&&same(pose.point,bay.point)&&same(pose.carCenter,bay.carCenter)&&
      angleBetween(pose.angle,bay.angle)<1e-6&&pose.remainingM===0,'wrong bay position '+bay.id);
    assert.ok(occupied(pose).every(p=>inside(bay.polygon,p)),'body outside berth '+bay.id);
    assert.ok(part.staff.aisles.some(([a,b])=>closeTo(bay.staffPoint,a,b,1e-5)),'unreachable work position');
    assert.ok(pathSafe(pose,walks),'parked train blocks staff '+bay.id);
    if(bay.kind==='inspection')assert.ok(bay.pit.every(p=>inside(bay.polygon,p))&&gap(...bay.pit)>=12*m);
    stats.bays++;
  }
  const dest=bays.at(-1);
  // The longest movement on each storage road contains every shorter one.
  const entrance=yardMove(geometry,dest.id,0);
  assert.ok(same(entrance.point,start.point)&&same(entrance.carCenter,start.carCenter)&&
    angleBetween(entrance.angle,start.angle)<1e-6,'car would jump at '+track.id);
  if(!sweep)return;
  const distancesM=new Set([...distances.filter(v=>v<=dest.distanceM),...bays.map(b=>b.distanceM)]);
  for(let v=0;v<dest.distanceM;v++)distancesM.add(v);
  for(const v of distancesM){
    const pose=yardMove(geometry,dest.id,v);
    assert.ok(occupied(pose).every(p=>within(part,p)),'sweep beyond reserved area '+track.id+' '+v);
    for(const other of adjacent)assert.ok(trainClearance(pose,other),'fouls occupied berth '+other.id);
    assert.ok(pathSafe(pose,walks),'staff conflict '+track.id+' '+v);
    stats.poses++;
  }
}

// Rebuild a binary fan by shared prefixes, independently of the planner's
// directed-segment accounting. A return onto a used branch would now count
// twice and disagree with the claimed net addition.
function measureFan(part,stats){
  const previous=[],switches=[];
  for(const {points} of part.tracks){
    let fork=0;
    for(const path of previous){
      let j=1;
      while(j<path.length&&j<points.length&&same(points[j],path[j]))j++;
      assert.ok(j<path.length&&j<points.length,'shared terminal siding');
      fork=Math.max(fork,j-1);
    }
    if(previous.length){
      assert.ok(fork>0&&!switches.some(p=>same(p,points[fork])),'invalid binary switch');
      switches.push(points[fork]);
    }
    previous.push(points);
    stats.trackM+=routeMetres(points.slice(Math.max(fork,Number(part.inbound))));
  }
  stats.switches+=switches.length+Number(part.inbound);
}

// Visit one complete departure sequence. Even trains using the same
// station and track carry different clock offsets and berth assignments.
function terminalRoster(geometry,parked,line,from,to){
  const awaiting=new Map(parked.map(b=>[b.vehicleId,b]));
  let time=line.cycleMs,start;
  for(let i=0;i<line.vehicles.length;i++){
    const dep=nextMetroDeparture(line,from,to,time);
    assert.ok(dep&&awaiting.has(dep.vehicleId),'missing or repeated siding duty '+line.id);
    const slot=awaiting.get(dep.vehicleId);
    awaiting.delete(dep.vehicleId);
    const prev=metroTrainAt(line,dep.dueMs-1,dep.vehicleId);
    const docked=metroTrainAt(line,dep.dueMs,dep.vehicleId);
    const entrance=yardMove(geometry,slot.id,0);
    assert.ok(docked.docked&&docked.atStop===from&&docked.doors===0&&docked.speedKmh===0,
      'entry requires a stopped and closed train '+slot.id);
    assert.ok(gap(prev.carCenter,docked.carCenter)<.001&&entrance?.vehicleId===dep.vehicleId&&
      same(entrance.point,docked.point)&&same(entrance.carCenter,docked.carCenter)&&
      angleBetween(entrance.angle,docked.angle)<1e-6,'discontinuous terminal approach '+slot.id);
    start??=docked;
    time=dep.closeMs+1;
  }
  assert.equal(awaiting.size,0,'assigned train does not serve the terminal');
  return start;
}

export function verifyYardGeometry(shard,options,{sweep=true}={}){
  const site=yardSite(shard,options),lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
  const services=new Map(shard.metro.lines.map(l=>[l.id,compileMetroLine(l)]));
  const remaining=new Set([...services.values()].flatMap(s=>s.vehicles.map(v=>v.id)));
  const names=new Set(),stats={lines:services.size,trains:remaining.size,bays:0,poses:0,tracks:0,
    trackM:0,switches:0,minRadiusM:Infinity,staffEntrances:0,shared:0,areaM2:0};
  function reserve(part,adjoining){
    const check=site.check(part,adjoining);
    assert.ok(!check.reason,'yard overlaps '+check.reason+' '+part.id);
    site.occupy(part);
  }
  for(const yard of shard.metro.yards){
    assert.ok(!names.has(yard.id),'duplicate facility');names.add(yard.id);
    const g=railYardGeometry(yard,lines);
    stats.areaM2+=g.areaM2;
    for(const part of g.feeds){
      reserve(part);
      const line=services.get(part.lineId),station=line.stations[part.stationIndex];
      const other=line.stations[part.stationIndex?0:line.stations.length-1];
      assert.ok(site.access(lines.get(part.lineId).stations[part.stationIndex]),'missing public entrance '+station.id);
      assert.deepEqual(part.staff.access,station.access);
      assert.ok(same(part.staff.walk[0],station.platform)&&same(part.staff.access[0],station.point)&&
        part.staff.access.some(p=>same(p,station.shaft)),'unverified employee access');
      stats.staffEntrances++;
      const parked=part.bays.filter(b=>b.kind==='storage');
      const expected=line.vehicles.slice(part.first,part.first+part.count);
      assert.deepEqual(parked.map(b=>b.vehicleId),expected.map(v=>v.id),'different assigned consist');
      assert.ok(part.bays.some(b=>b.kind==='inspection'&&!b.vehicleId));
      for(const slot of parked)assert.ok(remaining.delete(slot.vehicleId),'double booking '+slot.id);
      for(const [i,bay] of part.bays.entries())for(const b of part.bays.slice(0,i))
        assert.ok(trainClearance(bay,b),'insufficient clearance between bays');
      const start=terminalRoster(g,parked,line,station.id,other.id);
      // Only the final lift-to-platform leg shares the train level in
      // stations with an intermediate mezzanine.
      const access=station.access;
      const approach=station.galleryDepthM!=null?access.slice(-2):
        access.slice(access.findIndex(p=>same(p,station.shaft)));
      for(const track of part.tracks)inspectTrack(g,part,track,start,stats,sweep,approach);
      measureFan(part,stats);
      stats.tracks+=part.tracks.length;
    }
    if(g.common){
      const owners=g.feeds.map(f=>f.id),volumes=workroomVolumes(g.common);
      if(g.common.lift){
        const lift=volumes.at(-1);
        for(const floor of g.common.galleries)assert.ok(lift.polygon.every(p=>inside(floor.polygon,p)),
          'shared staff lift outside landing '+yard.id);
      }
      for(const zone of volumes){
        assert.ok(inside(zone.polygon,g.common.center));
        const id=yard.id+'/room';
        // The lift may only intersect its two reserved landing rooms.
        reserve({...zone,id},zone.topM==null?owners:[...owners,id]);
      }
      stats.shared++;
    }
  }
  assert.equal(remaining.size,0,'unassigned train');
  assert.equal(stats.staffEntrances,lines.size,'disconnected or duplicated line feed');
  if(!Number.isFinite(stats.minRadiusM))stats.minRadiusM=null;
  return stats;
}
