import {writeFileSync} from 'node:fs';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {dealershipSites,dealershipSiteAt} from '../site/city2d-dealership-sites.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {blocker} from '../site/city2d-geometry.js';
// With the temporary survey rows in the map module, choose the first proven
// actual frontage per city. Run final test again after retaining selected rows.
const world=expand(region(simulate(0)),0,()=>{}),rows=[];
for(let city=0;city<63;city++){
 let selected=null;
 for(const q of dealershipSites.filter(q=>q.city===city)){
  const v=dealershipSiteAt(world,q);if(!v)continue;
  const tile=world.at(v.x,v.y),stop=tile.stops['stop'+tile.key];
  if(!stop)continue;
  const walkable=(x,y)=>!blocker('street',x,y,world,true);
  if(!walkable(stop[0],stop[1]))continue;
  const route=walkingConnectionDistance({x:stop[0],y:stop[1]},v,{width:world.w,walkable});
  if(!Number.isFinite(route)||route<=0)continue;
  selected=v;break;
 }
 if(!selected)throw Error('No verified dealer entrance in city '+city);
 rows.push([city,selected.i,selected.j,selected.slot,selected.id]);
}
writeFileSync(process.argv[2],JSON.stringify(rows));
