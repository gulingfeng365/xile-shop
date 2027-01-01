// Derive conservative terrain cells for air routes only. These are not a
// replacement for the surveyed district geometry or a new ground height map.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {metre,pixelsPerKm,national} from '../../../../site/city2d-grid.js';
import {storeyMetres} from '../../../../site/city2d-towers.js';
import {airPin,helicopterSites} from '../../../../site/city2d-rebuild-air-sites.js';
import {readArtifact} from '../artifact.mjs';

const file=name=>new URL(name,import.meta.url);
const dataFile=file('../../../../site/city2d-rebuild-air-grid.js');
const load=name=>JSON.parse(readFileSync(file(name)));
const terrain='../../../../design/world/terrain.json';

export function deriveGrid(){
  assert.ok(national&&metre===24&&pixelsPerKm===24000,'CITY_NATIONAL=1 required');
  const map=readArtifact(fileURLToPath(file('../rail-map')),airPin);
  const rows=load(terrain);
  const max=key=>Math.max(...rows.map(t=>t[key]));
  const cellKm=4,cols=Math.floor(max('x')/cellKm)+1,lines=Math.floor(max('y')/cellKm)+1;
  const heights=Buffer.alloc(cols*lines);
  const stepM=16;
  for(const {x,y,elevationM} of rows){
    assert.ok(x%cellKm===2&&y%cellKm===2&&elevationM>0);
    const at=Math.floor(y/cellKm)*cols+Math.floor(x/cellKm),q=Math.ceil(elevationM/stepM);
    assert.ok(q<256&&heights[at]===0);
    heights[at]=q;
  }
  // Include the retained world tower ceiling and a margin for rooftop plant.
  let highest=36*storeyMetres({use:'office'});
  for(const d of map.manifest.districts){
    const shard=map.district(d.id);
    for(const spec of shard.specs)highest=Math.max(highest,spec.levels*storeyMetres(spec));
  }
  assert.ok(helicopterSites.every(site=>site.deckM<highest));
  const skylineM=Math.ceil((highest+12)/10)*10;
  const grid={cellKm,cols,lines,stepM,skylineM};
  const code=['// Derived by air/terrain.mjs. Nonzero cells round heights UP.',
    'export const airGrid=Object.freeze('+JSON.stringify(grid)+');',
    'export const airHeights=atob(',
    heights.toString('base64').match(/.{1,116}/g).map(q=>JSON.stringify(q)).join('+\n'),
    ');',''].join('\n');
  return {code,stats:{...grid,measuredCells:rows.length,highest,highestGround:max('elevationM')}};
}

if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  const write=process.argv[2]==='--write';
  assert.ok(write||process.argv.length===2,'expected --write or no argument');
  const {code,stats}=deriveGrid();
  if(write)writeFileSync(dataFile,code);
  else assert.equal(readFileSync(dataFile,'utf8'),code,'air terrain grid differs');
  console.log(JSON.stringify(stats));
}
