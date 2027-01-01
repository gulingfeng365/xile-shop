// Derive terminal parking and inspection roads only from the measured
// operating inventory. The returned records do not mutate the candidate.
import {isDeepStrictEqual as same} from 'node:util';
import {metre as m} from '../../../site/city2d-grid.js';
import {compileMetroLine} from '../../../site/city2d-rebuild-metro.js';
import {railYardGeometry,yardWorkroom} from '../../../site/city2d-rebuild-yard.js';
import {yardSite,workroomVolumes} from './rail-yard-site.mjs';

const compare=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const kind=count=>count>=4?'depot':'workshop';
function tracksFor(capacity){
  const target=capacity>=4?Math.max(2,Math.ceil(capacity/5)):1;
  return 2**Math.ceil(Math.log2(target));
}
function design(line,index,first,count,layout){
  return {id:'xly-'+line.id+'-'+first,type:kind(count),depthM:line.depthM,
    capacity:count,inspection:Math.ceil(count/6),feeds:[[line.id,index,first,count]],layout:[layout]};
}

function pair(a,b,room){
  const capacity=a.capacity+b.capacity;
  return {id:a.id,type:kind(capacity),depthM:Math.min(a.depthM,b.depthM),
    capacity,inspection:a.inspection+b.inspection,feeds:[...a.feeds,...b.feeds],
    layout:[...a.layout,...b.layout],room};
}
function closestRoom(site,open,part){
  let best;
  for(const old of open){
    if(old.lineId===part.lineId||Math.abs(old.depthM-part.depthM)>12||
      Math.hypot(old.rear[0]-part.rear[0],old.rear[1]-part.rear[1])>32*m)continue;
    for(let room=0;room<7;room++){
      const common=yardWorkroom(old,part,room);
      if(!common||best&&best.common.distanceM<=common.distanceM)continue;
      const tests=workroomVolumes(common).map(g=>site.check(g,[old.id]));
      if(tests.some(q=>q.reason))continue;
      best={old,common,room,projected:tests.flatMap(t=>t.projected)};
    }
  }
  return best;
}
function pocket(line,index){
  const s=line.stations[index],a=line.track[s.trackIndex],b=line.track[s.trackIndex+(index?-1:1)];
  const side=Math.sign((b[0]-a[0])*(s.platform[1]-a[1])-(b[1]-a[1])*(s.platform[0]-a[0]));
  const straight=[line.track,line.returnTrack].every(t=>{
    if(!t)return true;
    const q=t[index?t.length-2:1];
    return Math.hypot(q[0]-a[0],q[1]-a[1])>=46*m&&
      Math.abs((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))<1e-3;
  });
  return straight?side:0;
}

// Count a common throat once, not once per destination bay. The first
// 12 m of a turnout on the approach are existing main-line track.
function addedRail(part){
  const seen=new Set();
  let result=0;
  for(const {points} of part.tracks)for(let j=part.inbound?2:1;j<points.length;j++){
    const a=points[j-1],b=points[j],key=a.join('/')+'/'+b.join('/');
    if(seen.has(key))continue;
    seen.add(key);
    result+=Math.hypot(a[0]-b[0],a[1]-b[1])/m;
  }
  return result;
}

export function planRailYards(shard,options){
  const site=yardSite(shard,options),lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
  const duties=shard.metro.lines.map(line=>({line,id:line.id,count:compileMetroLine(line).vehicles.length}))
    .sort((a,b)=>b.count-a.count||compare(a,b));
  if(lines.size!==duties.length)throw Error('duplicate operating line');
  const yards=[],open=new Map(),contacts=new Set();
  const stats={railYards:0,railDepots:0,railWorkshops:0,yardShared:0,yardLines:0,yardStorage:0,
    yardInspection:0,yardTracks:0,yardSwitches:0,yardApproaches:0,yardTrackM:0,yardAreaM2:0,
    yardSurfaceM2:0,yardProjectedBuildings:0,yardFoundationIntrusions:0};
  for(const {line,count} of duties){
    const lanes=tracksFor(count),ends=[0,line.stations.length-1];
    let best=null;
    const rejected=new Set();
    const entrances=ends.filter(index=>site.access(line.stations[index]));
    if(!entrances.length)throw Error('no physical staff entrance '+line.id);
    function tryEnd(index,layout){
      const yard=design(line,index,0,count,layout),part=railYardGeometry(yard,lines).feeds[0];
      const test=site.check(part);
      if(test.reason){rejected.add(test.reason);return}
      const join=closestRoom(site,open.keys(),part);
      // Prefer short straight roads, fewer projected parcels and sharing
      // a staff room over independent staffing at an equivalent endpoint.
      const score=(test.projected.length+(join?.projected.length??0))*30+
        part.areaM2/30+(join?join.common.distanceM-80:0);
      if(!best||score<best.score)best={yard,part,test,score,join};
    }
    for(const angle of [0,30,60,90]){
      for(const index of entrances){
        tryEnd(index,[12,angle,lanes]);
        if(angle)tryEnd(index,[12,-angle,lanes]);
      }
      if(best)break;
    }
    if(!best)for(const angle of [30,45,60,90]){
      for(const index of entrances){
        const side=pocket(line,index);
        if(side)tryEnd(index,[12,angle*side,lanes,1]);
      }
      if(best)break;
    }
    if(!best)throw Error('no safe rail yard '+shard.district+' '+line.id+': '+[...rejected].join(', '));
    const {yard,part,test,join}=best;
    if(join){
      const index=open.get(join.old);
      yards[index]=pair(yards[index],yard,join.room);
      open.delete(join.old);
      for(const g of workroomVolumes(join.common)){
        site.occupy({...g,id:yard.id+'/room'});
        stats.yardAreaM2+=g.areaM2;
      }
      for(const id of join.projected)contacts.add(id);
      stats.yardShared++;
    }else{
      open.set(part,yards.length);
      yards.push(yard);
    }
    site.occupy(part);
    for(const id of test.projected)contacts.add(id);
    stats.yardLines++;stats.yardStorage+=yard.capacity;stats.yardInspection+=yard.inspection;
    stats.yardAreaM2+=part.areaM2;stats.yardTrackM+=addedRail(part);
    stats.yardTracks+=part.tracks.length;stats.yardApproaches+=Number(part.inbound);
    stats.yardSwitches+=part.tracks.length-1+Number(part.inbound);
  }
  stats.railYards=yards.length;
  stats.railDepots=yards.filter(q=>q.type==='depot').length;
  stats.railWorkshops=stats.railYards-stats.railDepots;
  stats.yardProjectedBuildings=contacts.size;
  for(const k of ['yardTrackM','yardAreaM2'])stats[k]=Math.round(stats[k]*100)/100;
  return {yards,stats};
}

export function auditRailYards(shard,options,streets=null){
  const {yards,stats}=planRailYards(shard,options);
  if(!same(yards,shard.metro.yards))throw Error('rail yard survey mismatch '+shard.district);
  if(streets)for(const [key,value] of Object.entries(stats))if(streets[key]!==value)
    throw Error('rail yard total mismatch '+shard.district+' '+key);
  return stats;
}
