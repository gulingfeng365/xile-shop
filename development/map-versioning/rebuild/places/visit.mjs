// Exercise authenticated-map interfaces without an actor or a running game.
// Uses the retained terrain, measured footways and real indoor collision mesh.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {metre} from '../../../../site/city2d-grid.js';
import {cities,address,industries} from '../../../../site/city2d-jobs.js';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {createFloorVisit} from '../../../../site/city2d-rebuild-floor.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {describePlace,searchPlaces} from '../../../../site/city2d-rebuild-place-directory.js';
import {businessCentres,businessAt} from '../../../../site/city2d-rebuild-place-centres.js';
import {civicEntrances} from '../../../../site/city2d-rebuild-place-civic.js';

const root=process.env.PLACES_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url));
const pin=JSON.parse(readFileSync(process.env.PLACES_PIN??new URL('../review/stations/evidence/pin.json',import.meta.url)));
const view=await openMapSnapshot({pin,acceptCandidate:true,read:path=>readFileSync(join(root,path)),limit:3});
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const offices=civicEntrances(pin),centres=businessCentres(pin);
const counts={districts:0,cities:0,entrances:0,municipal:0,reception:0,business:0,
  electionSearches:0,jobSites:0,streetWalks:0,indoorVisits:0,nearby:0,nearbyWalks:0};
const start=Date.now(),issues=[];
const same=(p,q)=>p[0]===q[0]&&p[1]===q[1];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function follow(ground,path,a,b){
  if(!path?.points.length||!same(path.points[0],a)||!same(path.points.at(-1),b))return false;
  return path.mode==='walk'&&path.points.every((p,k)=>ground.clear(k?path.points[k-1]:p,p));
}
function visit(lot,ground,kind){
  for(const from of [lot.sidewalk,lot.corner]){
    const path=ground.walk(from,lot.point,{limit:512});
    assert(follow(ground,path,from,lot.point),lot.id+' approach');
    counts.streetWalks++;
  }
  const inside=createFloorVisit({lot}),pose=inside.pose();
  const room=pose.plan.rooms.find(q=>kind==='business'?['reception','counter'].includes(q.kind):q.kind==='counter');
  assert(room,lot.id+' room');
  for(const to of [room.point,pose.plan.entry]){
    const route=inside.planTo(...to);
    assert(route,lot.id+' interior');
    for(const p of route.slice(1)){
      const {x,y}=inside.pose();
      inside.move(p[0]-x,p[1]-y);
      const after=inside.pose();
      assert(dist([after.x,after.y],p)<1e-6,lot.id+' wall');
    }
  }
  assert.equal(inside.near()?.kind,'exit',lot.id);
  counts.indoorVisits++;
}
for(const ref of view.manifest.districts){
  const area=await view.district(ref.id,pin),ground=streetGround(area,original);
  const sites=offices.filter(r=>r.district===ref.id);
  const municipal=offices.filter(r=>r.city===ref.city&&r.kind==='municipal');
  assert(sites.some(s=>s.kind==='reception'));
  assert.equal(municipal.length,1);
  const rows=await searchPlaces(view,'选举服务',{point:sites[0].point});
  assert.equal(rows.length,1);
  assert.equal(rows[0].id,municipal[0].id);counts.electionSearches++;
  const center=centres.find(r=>r.district===ref.id);
  if(center){
    sites.push(center);
    counts.cities++;
    const city=cities.findIndex(c=>c.id===ref.city);
    const roles=[];
    for(const [sector,industry] of industries.entries()){
      const office=area.locate(address(city,sector).id);
      assert.equal(office.source.sector,sector);
      if(dist(office.point,center.point)<=center.radiusM*metre)roles.push(industry.name);
    }
    assert.equal(roles.join('、'),center.stats.jobSectors);
    assert.equal(roles.length,center.stats.workplaces);
    counts.jobSites+=roles.length;
    const around=await searchPlaces(view,'CBD',{point:sites[0].point});
    assert.deepEqual(around.map(r=>r.id),[center.id,...center.nearby]);
    for(const q of around.slice(1)){
      assert.equal(businessAt(pin,q.point),center);
      assert.equal(q.kind,'service');
      const path=ground.walk(center.point,q.point,{limit:15000});
      if(follow(ground,path,center.point,q.point))counts.nearbyWalks++;
      else issues.push({city:ref.city,id:q.id,center:center.id,distanceM:dist(center.point,q.point)/metre});
      counts.nearby++;
    }
  }
  for(const site of sites){
    const lot=await view.locate(site.id,pin);
    assert.equal(lot.district,ref.id);
    assert.deepEqual(lot.point,site.point);
    const tag=describePlace(lot,pin);
    const exact=await searchPlaces(view,tag.fullAddress,{point:site.point});
    assert.deepEqual(exact.map(q=>q.id),[site.id]);
    assert.equal(tag.kind,site.kind);
    if(site.kind!=='business'){
      const matches=await searchPlaces(view,'政务服务',{point:site.point});
      assert.equal(matches[0].id,site.id);
      assert(matches.every((r,k)=>r.district===ref.id&&(!k||dist(matches[k-1].point,site.point)<=dist(r.point,site.point))));
      assert.deepEqual(tag.links.map(q=>q.href),['/elections','/city-hall']);
    }
    visit(lot,ground,site.kind);
    counts[site.kind]++;
    counts.entrances++;
  }
  counts.districts++;
  if(counts.districts%32===0)console.error(counts.districts,counts.entrances,issues.length);
}
assert.equal(counts.districts,296);assert.equal(counts.cities,63);assert.equal(counts.municipal,63);
console.log(JSON.stringify({pin,counts,issues,seconds:(Date.now()-start)/1000},null,2));
if(issues.length)process.exitCode=1;
