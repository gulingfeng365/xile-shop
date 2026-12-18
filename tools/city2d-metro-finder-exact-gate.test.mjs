import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {expand} from '../site/city2d-roam.js';
import {stops as transportStops} from '../site/city2d-transit.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {metro2Stops,installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {searchDestinations,destinationAccess} from '../site/city2d-destination-search.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
test('both metro aliases select their one physical E entrance, never a point beyond the interaction radius',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
 const walkable=(u,v)=>!blocker('street',u,v,world,true);
 assert.ok(installSilverMetro2Entrance(world,transportStops.get('银杏路'),walkable));
 const tileAt=(i,j)=>world.at(i*width,originY(j));
 const platform=q=>{const tile=tileAt(q.i,q.j),p=tile.stops['metro-'+tile.key];return p&&{x:p[0],y:p[1]}};
 const emit=Function('column','row','nearestSeat','cityNames','destinationTile','metro2Stops','transportStops',
  section('function tileDestinationEntries(tile){','function destinationEntries(){')+';return tileDestinationEntries')(
  column,row,()=>0,['喜乐城'],tileAt,metro2Stops,transportStops);
 const rows=[];
 Function('rows','metro2Stops','transportStops','width','originY','transitPlatformPoint',section(' const existingRailStops=',' if(coastScope()&&society?.live()'))(
  rows,metro2Stops,transportStops,width,originY,platform);
 const action=section(' const select=entry=>{',' let shownMatches=');
 for(const id of metro2Stops){
  const q=transportStops.get(id),tile=tileAt(q.i,q.j),gate='metro-'+tile.key,[x,y]=tile.stops[gate];
  const matches=searchDestinations([...rows,...emit(tile)],id+'地铁站',[x,y]);
  assert.equal(matches.length,1);assert.equal(matches[0].key,'station:地铁:'+id);
  assert.deepEqual(matches[0].point(),[x,y]);
  assert.equal(Object.entries(tile.stops).find(([,p])=>Math.hypot(p[0]-x,p[1]-y)<29)[0],gate);
  function choose(pass,entry=matches[0]){
   const count={},selections=[];
   const resolve=(name,point,opts)=>{const p=destinationAccess(point,pass,opts);return p&&{name,point:p.point}};
   Function('resolveMapAccess','$','count','nearestSeat','selectFormalDestination','x','y','beginRoad',action+';return select')(
    resolve,()=>({checked:false}),count,()=>0,(name,p)=>selections.push(p),x,y,()=>{})(entry);
   return {count,selections};
  }
  const blocked=(u,v)=>walkable(u,v)&&Math.hypot(u-x,v-y)>=36;
  assert.deepEqual(choose(walkable).selections,[[x,y]]);
  assert.deepEqual(choose(blocked).selections,[]);
  assert.match(choose(blocked).count.textContent,/地铁入口目前无法步行到达/);
  assert.equal(choose(blocked,{...matches[0],key:'door:regular'}).selections.length,1);
  assert.equal(choose(blocked,{...matches[0],key:'station:高铁:fixture'}).selections.length,1);
 }
});
