// Offline only. Freeze the source with the external review pin. Process a
// district at a time, without a nationwide list of occupants or doors.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readArtifact} from '../artifact.mjs';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {streetId} from '../../../../site/city2d-rebuild-streets.js';
import {walkLine} from '../../../../site/city2d-rebuild-block.js';
import {addressOf,roadSection,streetIntervals} from '../../../../site/city2d-rebuild-place-roads.js';

const root=process.env.PLACES_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url));
const pin=JSON.parse(readFileSync(process.env.PLACES_PIN??new URL('../review/stations/evidence/pin.json',import.meta.url)));
const map=readArtifact(root,pin),total={districts:0,blocks:0,doors:0,legacy:0,
  roadSections:0,withFrontage:0,connectors:0,bridges:0,roads:0,retainedRoadOverlaps:0};
const issues={},examples=[],start=Date.now();
function note(type,info){
  issues[type]=(issues[type]??0)+1;
  if(issues[type]<4)examples.push({type,info});
}
function scan(ref){
  const {id}=ref;
  const shard=map.district(id),area=openDistrict(shard,{cacheLimit:4});
  const doorAddresses=new Set(),segments=new Map(),roads=new Map();
  function inspect(i,j,axis){
    const key=streetId(i,j,axis);
    if(segments.has(key))return;
    const q=roadSection(key);
    if(!q?.street||!q?.roadId||q.segmentId!==key||q.axis!==axis)note('unknown street',key);
    if(!roads.has(q.roadId))roads.set(q.roadId,q.street);
    if(roads.get(q.roadId)!==q.street)note('inconsistent street',key);
    segments.set(key,q.label);
  }
  for(const [i,j,axis] of [...(area.footways?.roads??[]),...(area.metro?.links??[])]){
    inspect(i,j,axis);
    total.connectors++;
  }
  for(const {edge} of area.footways?.bridges??[]){
    if(!segments.has(streetId(...edge)))note('unnamed bridge',edge);
    total.bridges++;
  }
  let blocks=0,doors=0;
  const used=new Set();
  for(const b of area.blocks()){
    blocks++;
    const {i,j,nx,ny}=b;
    for(let x=i;x<i+nx;x++){inspect(x,j,0);inspect(x,j+ny,0)}
    for(let y=j;y<j+ny;y++){inspect(i,y,1);inspect(i+nx,y,1)}
    for(const lot of b.lots){
      doors++;
      if(!lot.id.startsWith('xlb-'))total.legacy++;
      const q=addressOf(lot);
      if(!q||q.district!==id||q.city!==ref.city||!q.cityName||!q.districtName||!q.street||!(q.number>0)){
        note('unknown address',lot.id);continue;
      }
      if(doorAddresses.has(q.address))note('address collision',[id,q.address,lot.id]);
      doorAddresses.add(q.address);
      used.add(q.segmentId);
      if(segments.get(q.segmentId)!==q.label)note('mismatched frontage',[lot.id,q,segments.get(q.segmentId)]);
      if(!streetIntervals(id,q.address).some(r=>r.axis===q.axis&&r.number===q.number&&
        r.from<=lot.point[r.axis]&&r.to>lot.point[r.axis]&&Math.abs(lot.sidewalk[1-r.axis]-r.normal)===walkLine))
        note('not searchable',[lot.id,q]);
    }
  }
  if(doors!==ref.summary.streets.buildings||blocks!==ref.summary.streets.blocks)note('inventory discrepancy',id);
  total.districts++;
  total.doors+=doors;total.blocks+=blocks;total.roadSections+=segments.size;
  total.withFrontage+=used.size;total.roads+=roads.size;
  for(const k of roads.keys())if(k.startsWith('avenue/'))total.retainedRoadOverlaps++;
}
for(const ref of map.manifest.districts){
  scan(ref);
  if(total.districts%32===0)console.error(total.districts,total.doors,issues);
}
if(total.districts!==296||total.doors!==map.manifest.summary.streets.buildings)note('incomplete inventory',total);
console.log(JSON.stringify({pin,total,issues,examples,seconds:(Date.now()-start)/1000},null,2));
if(Object.keys(issues).length)process.exitCode=1;
