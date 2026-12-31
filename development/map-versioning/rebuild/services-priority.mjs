// CITY_NATIONAL=1 node development/map-versioning/rebuild/services-priority.mjs BUNDLE REACH.jsonl REQUESTS.jsonl MEMBERS.jsonl [PROPOSED-ROADS.json] [EARLIER-MEMBERS.jsonl]
// Build shortlists from the remaining homes only. A planned station is
// never credited as coverage. Keep nearby proposals separate for rechecking.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {metre,national} from '../../../site/city2d-grid.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {districtIndex,hydrography,verifyWalkLimit} from './settlement-audit.mjs';
import {groupLocal} from './services-local.mjs';

const read=path=>readFileSync(path,'utf8').trim().split('\n').map(s=>JSON.parse(s));
const write=(path,rows)=>writeFileSync(path,rows.map(r=>JSON.stringify(r)+'\n').join(''),{flag:'wx',mode:0o600});
const cmp=(a,b)=>a.sourceDoor<b.sourceDoor?-1:a.sourceDoor>b.sourceDoor?1:0;
const distance=(a,b)=>Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])/metre;

export function priorityRequests(root,report,output,members,proposal=null,previous=null){
  assert.ok(national&&metre===24);
  const artifact=readArtifact(root),{pin}=artifact,water=hydrography();
  const rows=read(report),header=rows.shift(),footer=rows.pop().stats;
  assert.deepEqual(header.pin,pin);
  const design=proposal&&JSON.parse(readFileSync(proposal,'utf8'));
  if(design)assert.deepEqual(header.scenario,{status:'proposed-roads',revision:design.revision,digest:design.digest});
  else assert.equal(header.scenario.status,'bundle');
  const projected=new Map((design?.districts??[]).map(d=>[d.district,d.footways]));
  const earlier=previous?read(previous).slice(1,-1):[];
  const planned=Map.groupBy(earlier,r=>r.district);
  const todo=Map.groupBy(rows.filter(r=>r.unmatched.length),r=>r.district);
  const deferred=[],requests=[],seen=new Set();
  for(const [district,items] of todo){
    const input=artifact.district(district),footways=projected.get(district);
    const transfers=new Set((footways?.transfers??[]).filter(t=>t.reason==='no-safe-street').map(t=>t.settlement));
    const targets=[];
    for(const row of items){
      for(const [id] of row.unmatched){assert.ok(!seen.has(id));seen.add(id)}
      if(transfers.has(row.place))deferred.push({district,settlement:row.place,reason:'planned-passage',
        members:row.unmatched.map(q=>[q[0]])});
      else targets.push(row);
    }
    if(!targets.length)continue;
    const {view,places}=districtIndex(footways?{...input,footways}:input,water),ground=streetGround(view);
    const byId=new Map(),retail=[];
    for(const p of places)for(const d of p.doors){
      byId.set(d.id,d);
      if(!d.home&&d.retail)retail.push(d);
    }
    const reserved=(planned.get(district)??[]).map(r=>{
      const d=byId.get(r.sourceDoor);
      assert.ok(d?.home);return d;
    });
    for(const row of targets){
      const p=places.find(t=>t.id===row.place),homeSet=new Map(p.doors.map(d=>[d.id,d]));
      const homes=row.unmatched.map(([id,x,y,units,nearest,lowerM])=>{
        const d=homeSet.get(id);
        assert.ok(d?.home&&d.units===units&&d.point[0]===x&&d.point[1]===y);
        assert.ok(byId.get(nearest)?.retailZone&&Math.abs(distance(d,byId.get(nearest))-lowerM)<.001);
        return {...d,priorityM:lowerM};
      });
      const reached=reserved.length?verifyWalkLimit(ground,homes,reserved,{water,radius:500}).recovered:[];
      const used=new Set(reached.map(q=>q[0]));
      for(const [sourceDoor,group] of Map.groupBy(reached,q=>q[4])){
        deferred.push({district,settlement:row.place,reason:'near-planned-station',sourceDoor,
          members:group.map(q=>[q[0],q[5]])});
      }
      const active=homes.filter(h=>!used.has(h.id));
      for(const {sourceDoor,goals,maxWalkM,members} of groupLocal(ground,water,active,retail)){
        const source=byId.get(sourceDoor),units=members.reduce((n,[id])=>n+byId.get(id).units,0);
        const local=p.doors.filter(d=>d.retail&&!d.home).sort((a,b)=>distance(source,a)-distance(source,b));
        const alternatives=[...new Set([goals[0],local[0]?.id,...goals].filter(Boolean))].slice(0,16);
        requests.push({kind:'local',district,sourceDoor,goals:alternatives,settlement:p.id,
          cohort:row.kind,maxWalkM,members,units});
      }
    }
  }
  requests.sort((a,b)=>b.units-a.units||b.members.length-a.members.length||cmp(a,b));
  const sum=arr=>arr.reduce((n,r)=>n+r.members.length,0);
  const stats={pending:seen.size,groups:requests.length,places:new Set(requests.map(r=>r.settlement)).size,
    homes:sum(requests),units:requests.reduce((n,r)=>n+r.units,0),
    maxWalkM:requests.reduce((n,r)=>Math.max(n,r.maxWalkM),0),
    deferredPassages:sum(deferred.filter(r=>r.reason==='planned-passage')),
    deferredStations:sum(deferred.filter(r=>r.reason==='near-planned-station'))};
  assert.equal(seen.size,stats.homes+stats.deferredPassages+stats.deferredStations);
  assert.equal(seen.size,Object.values(footer).reduce((n,r)=>n+r.pending,0));
  readArtifact(root,pin);
  if(output)write(output,requests.map(({kind,district,sourceDoor,goals})=>({kind,district,sourceDoor,goals})));
  if(members)write(members,[header,...requests,...deferred,{stats}]);
  return {pin,stats};
}

if(import.meta.main)console.log(JSON.stringify(priorityRequests(...process.argv.slice(2)),null,2));
