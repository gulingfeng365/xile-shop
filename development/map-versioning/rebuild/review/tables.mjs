// Public design tables only. Never join addresses to people, income records or rights.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {national,metre} from '../../../../site/city2d-grid.js';
import {territories} from '../../../../site/city2d-territories.js';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {readIncomeAggregate} from '../../../society/world63-c38-income-read-runtime.mjs';
import {GROUPS} from '../../../society/world63-c38-income-distribution.mjs';
import {readArtifact,hash} from '../artifact.mjs';
import {housingDemand} from '../housing-quotas.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const [root,pinFile,output]=process.argv.slice(2);
assert.ok(national&&metre===24&&root&&pinFile&&output,'CITY_NATIONAL=1 node review/tables.mjs MAP PIN NEW_JSON');
const {pin,manifest,district}=readArtifact(root,JSON.parse(readFileSync(pinFile)));
const geo=JSON.parse(read('../../../../design/world/regions.json'));
const areas=new Map(geo.filter(g=>g.tier==='district').map(g=>[g.id,g]));
const places=Object.groupBy(JSON.parse(read('../../../../design/world/settlements.json')),s=>s.districtId);
const source=await readIncomeAggregate(read('../../../society/world63-c38-income-projection.json.gz.b64'));
const names=new Map(territories.map(q=>[q.id,q.name]));
function label(id){
  assert.ok(names.has(id));
  return names.get(id);
}
const districts=[],cohorts=[],lines=[],entrances=[],designs=new Map();
const stations=new Set(),gates=new Set(),lineIds=new Set();
let vehicles=0;
const sum=a=>a.reduce((n,x)=>n+x,0);
const service=id=>id.startsWith('xlr-local-')?'区内接驳':({
  xlu:'城市通勤',xlm:'外扩街区',xlt:'客运枢纽',xlr:'城乡接驳'
})[id.slice(0,3)];
for(const ref of manifest.districts){
  const {id,summary}=ref,shard=district(id),h=summary.housing,s=summary.services,r=summary.streets;
  const area=[label(ref.state),label(ref.city),label(id),id];
  const income=source.districts.find(q=>q.district===id);
  const mix=housingDemand({district:areas.get(id),income,settlements:places[id]});
  let households=0,people=0;
  for(const kind of ['urban','rural'])for(const [grade,counts] of mix[kind].entries()){
    const residents=sum(counts.map((n,i)=>n*(i+1)));
    cohorts.push([...area,kind==='urban'?'城镇':'乡村',GROUPS[grade],...counts,sum(counts),residents]);
    households+=sum(counts);people+=residents;
  }
  assert.equal(households,h.households);assert.equal(people,h.people);
  // Block codes refer to a public design, directly or via the original address.
  const counts=shard.specs.map(()=>0);
  for(const p of shard.places)for(const record of p.blocks)
    for(const side of [record[5],record[6]])for(const n of side)counts[n<0?shard.legacy[-n-1][1]:n]++;
  assert.equal(sum(counts),r.buildings);
  for(const [i,count] of counts.entries())if(count){
    const spec=shard.specs[i],key=hash(spec);
    if(!designs.has(key))designs.set(key,{spec,buildings:0,districts:0});
    const q=designs.get(key);
    q.buildings+=count;q.districts++;
  }
  const localHubs=new Set();
  let trains=0,rail=0;
  for(const src of shard.metro.lines){
    const line=compileMetroLine(src),stops=src.stations;
    const kind=shard.metro.crossTown?.includes(src.id)?'市内联络':src.id.startsWith('xlr-through-')?'贯通线':service(src.id);
    assert.ok(!lineIds.has(line.id)&&ref.lines.includes(line.id)&&kind&&line.district===id);
    lineIds.add(line.id);
    const lengthM=line.lengthM+(line.returnTrack?line.returnLengthM:0);
    const rideSeconds=(from,to)=>{
      const departure=nextMetroDeparture(line,from.id,to.id,0);
      assert.ok(departure?.rideMs>0);
      return departure.rideMs/1000;
    };
    rail+=lengthM;trains+=line.vehicles.length;
    lines.push([...area,kind,line.name,line.id,stops[0].name,stops.at(-1).name,stops.length,
      line.lengthM/1000,line.returnLengthM/1000,lengthM/1000,line.vehicles.length,line.headwayMs/1000,
      line.cycleMs/1000,src.depthM,line.returnTrack?'分轨':'共轨',src.undersea?'海底':'',
      rideSeconds(stops[0],stops.at(-1)),rideSeconds(stops.at(-1),stops[0])]);
    for(const [order,station] of stops.entries()){
      const hub=station.hub??station.id;
      localHubs.add(hub);stations.add(hub);
      for(const gate of [station,...station.exits??[]]){
        const primary=gate===station,gateKey=primary?hub:gate.id;
        gates.add(gateKey);
        entrances.push([...area,line.id,line.name,order+1,station.name,hub,station.id,primary?'主口':'附加口',
          gateKey,gate.plotId,...gate.point,...station.platform,station.depthM,gate.name,gate.id]);
      }
    }
  }
  assert.equal(shard.metro.lines.length,r.metroLines);
  assert.ok(Math.abs(rail-r.railLengthM)<1e-5);
  vehicles+=trains;
  districts.push({area,settlements:ref.settlements,h,s,r,physicalStations:localHubs.size,trains});
}
const {housing:h,services:s,streets:r}=manifest.summary;
assert.equal(districts.length,296);
assert.equal(lines.length,r.metroLines);
assert.equal(entrances.length,r.stationLifts);
const templates=[...designs.values()];
assert.equal(sum(templates.map(q=>q.buildings)),h.buildings+s.buildings);
assert.equal(sum(templates.map(q=>(q.spec.units??0)*q.buildings)),h.units);
const summary={districts:districts.length,buildings:r.buildings,designs:templates.length,
  lines:lines.length,vehicles,stations:stations.size,gates:gates.size,entrances:entrances.length};
writeFileSync(output,JSON.stringify({pin,summary,grades:GROUPS,districts,cohorts,templates,lines,entrances})+'\n',{flag:'wx',mode:0o600});
console.log(JSON.stringify(summary));
