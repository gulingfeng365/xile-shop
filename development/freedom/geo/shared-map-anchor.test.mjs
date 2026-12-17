import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {legacyMap,mapSharedAnchor,nationalMap,sharedMapAnchorIds} from './shared-map-anchor.mjs';

const cwd=fileURLToPath(new URL('../../../',import.meta.url));
function readBuiltMap(enabled){
 const script=`
  import {national} from './site/city2d-grid.js';
  import {address} from './site/city2d-jobs.js';
  import {streetStops} from './site/city2d-geometry.js';
  import {originY,region,simulate,width} from './site/city2d-region.js';
  import {expand} from './site/city2d-roam.js';
  const world=expand(region(simulate(0)),0,()=>{});
  const farm=address(0,10),tile=world.at(farm.i*width,originY(farm.j));
  const door=tile.stops[farm.id],venue=world.venues.get(farm.id);
  if(!door||!venue||venue.plotId!==farm.id||venue.name!==farm.name||venue.site||venue.closed)
   throw Error('Missing built farm venue');
  const pts=Object.fromEntries([['home',streetStops.home],['shop',streetStops.shop],[farm.id,door]]
   .map(([id,[x,y]])=>[id,{anchorId:id,room:'street',x,y}]));
  console.log(JSON.stringify({national,pts}));
 `;
 const parsed=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',script],{
  cwd, env:{...process.env,CITY_NATIONAL:enabled?'1':'0'},encoding:'utf8'
 }));
 assert.equal(parsed.national,enabled);
 return parsed.pts
}
const home={room:'street',x:160,y:200};
test('both directions match the actual shared doors in the constructed worlds',()=>{
 const a=readBuiltMap(false),b=readBuiltMap(true);
 assert.deepEqual(sharedMapAnchorIds,Object.keys(a));
 assert.deepEqual(Object.keys(a),Object.keys(b));
 for(const id of sharedMapAnchorIds){
  assert.deepEqual(mapSharedAnchor(legacyMap,nationalMap,a[id]),b[id]);
  assert.deepEqual(mapSharedAnchor(nationalMap,legacyMap,b[id]),a[id])
 }
 assert.notEqual(b.home.x-a.home.x,b['district-0-10'].x-a['district-0-10'].x)
});
test('reject raw legacy coordinates entered as national, misspelled rooms and unknown modes',()=>{
 assert.equal(mapSharedAnchor(nationalMap,legacyMap,home),null);
 assert.equal(mapSharedAnchor(legacyMap,legacyMap,home),null);
 assert.equal(mapSharedAnchor('toString',nationalMap,home),null);
 assert.equal(mapSharedAnchor(legacyMap,'national',home),null);
 for(const location of [undefined,null,{...home,room:'home:1'},{...home,room:'district-0-10:1'},
  {...home,x:159},{...home,x:161},{...home,y:201},{...home,x:'160'},{...home,x:NaN},
  {...home,anchorId:'shop'},{room:'street',x:7893290,y:8350986}])
  assert.equal(mapSharedAnchor(legacyMap,nationalMap,location),null)
});
test('result exposes only the matched anchor and canonical coordinate, not submitted metadata',()=>{
 const location={...home,nickname:'not a subject',balance:100,anchorId:'home'};
 const given=mapSharedAnchor(legacyMap,nationalMap,location);
 assert.deepEqual(Object.keys(given),['anchorId','room','x','y']);
 assert.ok(Object.isFrozen(given));
 assert.deepEqual(location,{...home,nickname:'not a subject',balance:100,anchorId:'home'})
});
