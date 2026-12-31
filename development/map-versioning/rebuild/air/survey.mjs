// Offline, deterministic selection of public heliports against the sealed
// map. The candidate city, street, property and rail records remain intact.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {national,metre,pixelsPerKm} from '../../../../site/city2d-grid.js';
import {openDistrict,readBlock} from '../../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {blockClear} from '../../../../site/city2d-rebuild-physics.js';
import {airGap,expandRoof,walkStages,duration} from '../../../../site/city2d-rebuild-air-geometry.js';
import {readArtifact} from '../artifact.mjs';
import {surface} from '../land.mjs';
import {hydrography,retainedWorld,surveyTiles} from '../settlement-audit.mjs';
import {publicFacility,padRecord} from './pad.mjs';

const file=name=>new URL(name,import.meta.url);
const read=name=>JSON.parse(readFileSync(file(name),'utf8'));
const geography=name=>read('../../../../design/world/'+name);
const dataFile=file('../../../../site/city2d-rebuild-air-catalog.js');
const statsFile=file('sites.json');
const order=(a,b)=>a<b?-1:a>b?1:0;
export function openSurvey(){
  assert.ok(national&&metre===24,'CITY_NATIONAL=1 required');
  const root=fileURLToPath(file('../rail-map'));
  const pin=read('../review/stations/evidence/pin.json');
  const artifact=readArtifact(root,pin);
  const boundaries=new Map(geography('administrative-boundaries.geojson').features.map(f=>[f.id,f]));
  const cities=new Map(geography('city-layout.json').map(c=>[c.id,c]));
  const terrain=new Map();
  for(const row of geography('terrain.json')){
    if(!terrain.has(row.districtId))terrain.set(row.districtId,[]);
    terrain.get(row.districtId).push(row);
  }
  return {pin,artifact,terrain,boundaries,cities,water:hydrography(),
    original:surveyTiles(retainedWorld(artifact))};
}

function roofCandidates(shard,city){
  const codes=new Set(shard.specs.flatMap((spec,i)=>publicFacility(spec)?[i]:[]));
  const stations=shard.metro.lines.flatMap(l=>l.stations.flatMap(s=>[s,...s.exits??[]]));
  const rows=[];
  for(const place of shard.places)for(const raw of place.blocks){
    if(!raw[5].some(n=>codes.has(n))&&!raw[6].some(n=>codes.has(n)))continue;
    const block=readBlock(shard,place,raw);
    for(const lot of block.lots){
      if(!publicFacility(lot.spec)||lot.source||!lot.id.startsWith('xlb-'))continue;
      const point=city.center.map(k=>k*pixelsPerKm);
      const rail=stations.map(g=>({id:g.id,point:g.point,metres:airGap(lot.point,g.point)}))
        .sort((a,b)=>a.metres-b.metres||order(a.id,b.id));
      const metro=Math.min(rail[0]?.metres??Infinity,5000);
      rows.push({lot,block,rail,medical:lot.spec.type!=='culture',
        score:metro+airGap(lot.point,point)*.015});
    }
  }
  return rows.sort((a,b)=>Number(a.medical)-Number(b.medical)||a.score-b.score||order(a.lot.id,b.lot.id));
}
function surveyRoof(lot,block,{ground,terrain,land,water,districtName}){
  const [x,y,w,h]=lot.rect,u=x+w,v=y+h;
  if(!land.contains(lot.rect)||!blockClear(block,lot.point,lot.sidewalk))return null;
  const edges=[[x,y],[x,v],[u,v],[u,y],[x,y]];
  for(let i=1;i<edges.length;i++)if(water(edges[i-1],edges[i]))return null;
  // An unconnected span of visually clear pavement is not an entrance.
  const route=ground.anchors(lot.point).find(a=>!ground.neighbours(a.node).next().done&&
    a.path.every((p,k)=>!k||ground.clear(a.path[k-1],p,8)&&ground.clear(p,a.path[k-1],8)&&!water(a.path[k-1],p)));
  if(!route)return null;
  // The national elevation layer is sampled every 4 km. Retain the nearest
  // sample from this district. The roof, not the slope sample, is the deck.
  const gap=t=>Math.hypot(lot.point[0]/pixelsPerKm-t.x,lot.point[1]/pixelsPerKm-t.y);
  const sample=terrain.reduce((a,b)=>gap(a)<=gap(b)?a:b);
  const row=padRecord(lot,districtName,sample.elevationM);
  const site=expandRoof(row);
  assert.ok(land.contains([site.point[0]-1,site.point[1]-1,2,2]));
  return {row,site};
}

export function surveySites(options=openSurvey()){
  const {pin,artifact,terrain,boundaries,cities,water,original}=options;
  const rows=[],stats={districts:0,publicDecks:0,culture:0,hospital:0,rescueReserves:0,
    alignedElevators:0,streetAccess:0,metroWithin800M:0,maxAccessMs:0,maxLevels:0};
  for(const {id} of artifact.manifest.districts){
    const boundary=boundaries.get(id),shard=artifact.district(id),city=cities.get(shard.city);
    assert.ok(boundary?.properties.parentId===city.id&&terrain.get(id)?.length&&shard.district===id);
    const plan=geography('cities/'+city.id+'.json');
    assert.equal(plan.city.name,city.name);
    const district=openDistrict(shard),ground=streetGround(district,original);
    const source={ground,terrain:terrain.get(id),land:surface(boundary.geometry),water,districtName:boundary.properties.name};
    let best;
    for(const candidate of roofCandidates(shard,city)){
      const {lot,block,rail,medical}=candidate;
      if(best&&!best.medical&&medical)break;
      const roof=surveyRoof(lot,block,source);
      if(!roof)continue;
      const near=rail.slice(0,4).some(q=>{
        if(q.metres>800)return false;
        const walk=ground.walk(lot.point,q.point,{limit:1200});
        return walk?.distanceM<=800&&walk.points.every((p,k)=>!k||!water(walk.points[k-1],p));
      });
      if(!best||near)best={...roof,near,medical};
      if(near)break;
    }
    assert.ok(best,'missing physical landing site '+id);
    const {site,row,medical,near}=best;
    stats.districts++;stats.publicDecks++;stats.alignedElevators++;stats.streetAccess++;
    stats.metroWithin800M+=Number(near);
    stats.maxAccessMs=Math.max(stats.maxAccessMs,duration(walkStages(site)));
    stats.maxLevels=Math.max(stats.maxLevels,site.levels);
    if(medical){stats.hospital++;stats.rescueReserves++}
    else stats.culture++;
    rows.push(row);
  }
  assert.equal(rows.length,296);
  assert.equal(new Set(rows.map(r=>r[2])).size,296);
  return {pin,stats,rows};
}
export function renderSites({pin,rows}){
  return '// Derived with air/survey.mjs from the verified national rail map.\n'+
    'export const airPin=Object.freeze('+JSON.stringify(pin)+');\n'+
    'export const deckRecords=Object.freeze([\n'+rows.map(row=>JSON.stringify(row)).join(',\n')+
    '\n].map(row=>Object.freeze(row)));\n';
}

if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  const write=process.argv[2]==='--write';
  assert.ok(write||process.argv.length===2,'expected --write or no argument');
  const result=surveySites();
  const code=renderSites(result),report=JSON.stringify({pin:result.pin,...result.stats},null,2)+'\n';
  if(write){writeFileSync(dataFile,code);writeFileSync(statsFile,report)}
  else{
    assert.equal(readFileSync(dataFile,'utf8'),code,'landing sites differ');
    assert.equal(readFileSync(statsFile,'utf8'),report,'landing site stats differ');
  }
  console.log(report);
}
