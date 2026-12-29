// CITY_NATIONAL=1 node development/map-versioning/rebuild/services-local.mjs BUNDLE 800.jsonl COVERAGE.jsonl REQUESTS.jsonl MEMBERS.jsonl
// Only verified >800 m residential doors with a known longer shop route.
// Other districts' retail venues, unknown connectivity and actual occupants
// cannot produce a station here. Every source is a physical dwelling door.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {metre,national} from '../../../site/city2d-grid.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {districtIndex,hydrography,verifyWalkLimit} from './settlement-audit.mjs';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const cmp=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const readLines=path=>readFileSync(path,'utf8').trim().split('\n').map(line=>JSON.parse(line));
const save=(path,rows)=>writeFileSync(path,rows.map(row=>JSON.stringify(row)+'\n').join(''),{flag:'wx',mode:0o600});
const radius=500;

// Pick provisional medoids on actual residential doors. This affects only
// where a search starts. Membership requires a measured walk in both directions.
function centres(remaining){
  const grouped=[];
  for(const d of remaining){
    let near=285,pool=null;
    for(const r of grouped){
      const m=distance(r.first.point,d.point);
      if(m<near){near=m;pool=r}
    }
    if(pool)pool.doors.push(d);else grouped.push({first:d,doors:[d]});
  }
  return grouped.map(({doors})=>{
    const centre=[0,1].map(k=>doors.reduce((n,d)=>n+d.point[k],0)/doors.length);
    const score=d=>distance(d.point,centre)+(d.block.stations?.length?60:0)+(d.id.startsWith('xlb-')?0:15);
    return doors.reduce((a,b)=>score(b)<score(a)?b:a);
  });
}

export function groupLocal(ground,water,homes,retail){
  const clusters=[];
  let remaining=homes.toSorted((a,b)=>(b.priorityM??b.upperM)-(a.priorityM??a.upperM)||cmp(a,b));
  while(remaining.length){
    const sources=centres(remaining);
    const groups=new Map(sources.map(d=>[d.id,{door:d,members:[]}]));
    const paths=verifyWalkLimit(ground,remaining,sources,{water,radius});
    const walks=new Map(paths.recovered.map(([id,,,,source,m])=>[id,{source,m}]));
    const pending=[];
    for(const h of remaining){
      const route=groups.has(h.id)?{source:h.id,m:0}:walks.get(h.id);
      if(!route)pending.push(h);
      else groups.get(route.source).members.push([h.id,route.m]);
    }
    assert.ok(pending.length<remaining.length);
    for(const {door,members} of groups.values()){
      const sorted=retail.map(s=>({id:s.id,d:distance(s.point,door.point)})).sort((a,b)=>a.d-b.d||cmp(a,b));
      const goals=[...new Set([sorted[0].id,door.witness,...sorted.map(s=>s.id)].filter(Boolean))].slice(0,16);
      const maxWalkM=members.reduce((n,r)=>Math.max(n,r[1]),0);
      assert.ok(members.length&&maxWalkM<=radius);
      clusters.push({sourceDoor:door.id,goals,maxWalkM,members});
    }
    remaining=pending;
  }
  return clusters;
}

export function localRequests(root,cases,coverage,output,members){
  assert.ok(national&&metre===24);
  const artifact=readArtifact(root),{pin}=artifact;
  const rows=readLines(cases).filter(r=>r.retail?.over.length);
  const analysis=readLines(coverage),header=analysis.shift(),footer=analysis.pop();
  assert.deepEqual(header.pin,pin);
  assert.equal(header.scope,'retail-over');
  assert.equal(rows.length,footer.stats.places);assert.equal(rows.length,analysis.length);
  const proven=new Map(analysis.map(q=>[q.place,q]));
  const water=hydrography(),requests=[],groups=[],seen=new Set();
  let skipped=0,units=0,walkM=0;
  for(const [district,entries] of Map.groupBy(rows,r=>r.district)){
    const {view,places}=districtIndex(artifact.district(district),water);
    // Only the built settlement network. A future link to a retained road
    // or another catchment cannot be used to justify this group today.
    const ground=streetGround(view);
    for(const {id,retail} of entries){
      const p=places.find(s=>s.id===id),proof=proven.get(id);
      assert.ok(p&&proof?.district===district&&proof.homes===retail.over.length);
      const used=new Set([...proof.direct,...proof.rail].map(q=>q.id));
      const lots=new Map(p.doors.map(d=>[d.id,d])),shops=p.doors.filter(d=>d.retail&&!d.home);
      const homes=[];
      for(const [key,x,y,n,witness,upperM] of retail.over){
        const door=lots.get(key);
        assert.ok(door?.home&&door.point[0]===x&&door.point[1]===y&&door.units===n&&lots.get(witness)?.retailZone&&upperM>=800);
        if(used.delete(key)){skipped++;continue}
        homes.push({...door,witness:lots.get(witness).retail?witness:null,upperM});units+=n;
      }
      assert.equal(used.size,0);
      for(const {sourceDoor,goals,maxWalkM,members} of groupLocal(ground,water,homes,shops)){
        for(const [door] of members){assert.ok(!seen.has(door));seen.add(door)}
        requests.push({kind:'local',district,sourceDoor,goals});
        groups.push({district,settlement:p.id,sourceDoor,maxWalkM,members});
        walkM=Math.max(walkM,maxWalkM);
      }
    }
  }
  assert.equal(seen.size+skipped,footer.stats.homes);
  assert.equal(seen.size,footer.stats.unconfirmed);
  readArtifact(root,pin);
  const stats={groups:groups.length,homes:seen.size,units,skipped,maxWalkM:walkM,
    largestGroup:groups.reduce((n,r)=>Math.max(n,r.members.length),0)};
  if(output)save(output,requests);
  if(members)save(members,[{pin,radius},...groups,{stats}]);
  return {pin,stats};
}

if(import.meta.main)console.log(JSON.stringify(localRequests(...process.argv.slice(2)),null,2));
