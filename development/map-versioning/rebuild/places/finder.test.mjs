// Exercise the real neighbourhood, native collision projection and pedestrian
// graph. No credentials, preview, server, running clock or saved actor.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createNationalMap} from '../../../../site/city2d-map-reader.js';
import {createRebuildWorld} from '../../../../site/city2d-rebuild-world.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {streetX,streetY} from '../../../../site/city2d-rebuild-block.js';
import {coreI,coreJ} from '../../../../site/city2d-grid.js';
import {onRoad,pedestrianRoadPlace} from '../../../../site/city2d-streets.js';
import {streetFinder} from '../../../../site/city2d-rebuild-place-finder.js';
import {addressOf,roadAt} from '../../../../site/city2d-rebuild-place-roads.js';

const root=process.env.PLACES_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url));
const pin=JSON.parse(readFileSync(process.env.PLACES_PIN??new URL('../review/stations/evidence/pin.json',import.meta.url)));

test('finds real accessible sidewalks on both street systems and revalidates on selection',async()=>{
  const map=await createNationalMap({pin,acceptCandidate:true,read:path=>readFileSync(join(root,path))});
  const world=createRebuildWorld(map);
  world.install(expand(region(simulate(0)),0,()=>{}),()=>{});
  const home=await map.view().locate('home');
  const cases=[
    ['银杏路',[streetX(coreI)+156,streetY(coreJ)+248]],
    ['大学路',[streetX(coreI+1)+200,streetY(coreJ)+156]],
    ['联邦大道',[streetX(coreI+55)+200,streetY(coreJ-5)+156]],
    ['学林路',[streetX(9405)+156,streetY(11602)-216]],
    ['杏林大道',[streetX(9406)-258,streetY(11596)-156]],
    [addressOf(home).street,home.point]
  ];
  for(const [name,p] of cases){
    assert(await world.ensure(...p));
    let current=p,revision=pin;
    const view={...world,pin:()=>revision};
    const rows=streetFinder(view,name,p,()=>current);
    assert.equal(rows.length,1,name);
    const [row]=rows;
    assert(row.roadSide);
    assert(row.key.startsWith('way:street/'));
    assert.deepEqual(row.near,row.point());
    const target=row.near.slice(0,2),tile=world.at(...target);
    assert.equal(roadAt(world,target).street,name);
    assert(!onRoad(tile,...target));
    assert(!pedestrianRoadPlace(tile,...target));
    assert(world.walk(p,target).points.every((q,k,path)=>!k||world.ground().clear(path[k-1],q)));
    current=null;assert.equal(row.point(),null);
    current=[1,1];assert.equal(row.point(),null);
    current=p;revision={...pin,manifestDigest:'0'.repeat(64)};
    assert.equal(row.point(),null);
    assert.deepEqual(streetFinder(world,name+'101号',p),[]);
    assert.deepEqual(streetFinder(world,'北辰市'+name,p),[]);
  }
  const wrong={...world,walk:()=>null};
  assert.deepEqual(streetFinder(wrong,addressOf(home).street,home.point),[]);
  const unready={...world,ready:()=>false};
  assert.deepEqual(streetFinder(unready,addressOf(home).street,home.point),[]);
});
