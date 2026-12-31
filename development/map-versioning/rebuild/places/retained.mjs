// Distinct from the rebuilt block inventory. Check the original sign on
// every cell of every named arterial and collector in the mounted world.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createNationalMap} from '../../../../site/city2d-map-reader.js';
import {createRebuildWorld} from '../../../../site/city2d-rebuild-world.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {streetX,streetY} from '../../../../site/city2d-rebuild-block.js';
import {streetId} from '../../../../site/city2d-rebuild-streets.js';
import {roadSection,roadAt} from '../../../../site/city2d-rebuild-place-roads.js';
import {avenues,section} from '../../../../site/city2d-corridors.js';
import {spines} from '../../../../site/city2d-network.js';
import {roadCenter} from '../../../../site/city2d-streets.js';

const root=process.env.PLACES_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url));
const pin=JSON.parse(readFileSync(process.env.PLACES_PIN??new URL('../review/stations/evidence/pin.json',import.meta.url)));
const map=await createNationalMap({pin,acceptCandidate:true,read:path=>readFileSync(join(root,path))});
const world=createRebuildWorld(map);
world.install(expand(region(simulate(0)),0,()=>{}),()=>{});
const cities=new Set(avenues.map(q=>q.city));
const checked={cities:cities.size,avenues:avenues.length,collectors:spines.length,streetCells:0};
async function verify(i,j,axis,name){
  const point=[streetX(i)+(axis?0:220),streetY(j)+(axis?200:0)];
  assert(await world.ensure(...point));
  const tile=world.at(...point);
  assert(!tile.rebuild);
  assert.equal(axis?tile.network?.spine?.name:tile.avenue?.road,name);
  if(axis)point[0]=tile.x+roadCenter(tile,point[1]-tile.y);
  else point[1]=tile.y+section(tile.avenue,point[0]-tile.x).mid;
  const road=roadAt(world,point),segment=roadSection(streetId(i,j,axis));
  assert.equal(road.street,name);
  assert.equal(road.axis,axis);
  assert.equal(segment.street,name);
  assert.equal(road.roadId,segment.roadId);
  checked.streetCells++;
}
for(const city of cities){
  for(const q of avenues.filter(r=>r.city===city))for(let i=q.left;i<q.left+72;i++)
    await verify(i,q.j,0,q.road);
  for(const q of spines.filter(r=>r.city===city))for(let j=q.top;j<q.top+60;j++)
    await verify(q.i,j,1,q.name);
}
assert.equal(checked.cities,63);
assert.equal(checked.streetCells,avenues.length*72+spines.length*60);
console.log(JSON.stringify({pin,checked}));
