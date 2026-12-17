import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {roads,seats} from '../../site/city2d-nation-data.js';
import {silverBusStops} from '../../site/city2d-traffic-clock.js';

const source=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
export const auditedRevision='df9fb01ae40acce68be6414ce5dddc98b3c9458d';

// Offline inventory. Neither a fare table nor a registry of scheduled vehicles.
export function auditBusTopology(transit=source('site/city2d-transit.js')){
 const declared=[...transit.matchAll(/^\s*\['(公交|大巴|城际)','([^']+)','[^']+',\d+,'([^']+)'\]/gm)]
  .map(([,mode,name,stops])=>({mode,name,stopNames:stops.split(' ')}));
 const silver=declared.find(x=>x.name==='银杏 1 路');
 if(!silver||silverBusStops.some((stop,i)=>silver.stopNames[i]!==stop)){
  throw Error('Physical silver route and declared topology diverge: reaudit');
 }
 const roadTopology=roads.map(([a,b,km,id])=>({
  id,cityA:seats[a].id,cityB:seats[b].id,distanceKm:km,state:'topology-only',
 }));
 const roadPairs=new Set(roadTopology.map(({cityA,cityB})=>[cityA,cityB].sort().join('/')));
 return {
  auditedRevision,
  activeMapServices:[{vehicleKey:'silver-bus:01',displayLine:silver.name,
    state:'physical-client-adapter',stopNames:[...silverBusStops],directions:'both',
    source:'site/city2d-traffic-clock.js#L39-L55'}],
  declarations:declared.map(({mode,name,stopNames})=>({mode,name,stopNames,
    state:name===silver.name?'partially-active':'topology-only'})),
  inactiveSilverStops:silver.stopNames.slice(silverBusStops.length),
  derivedTopologies:[
   {kind:'community-rural-neighbourhood',source:'site/city2d-transit.js#L37-L58',state:'topology-only'},
   {kind:'rail-feeders',source:'site/city2d-hubs.js#L59-L62',state:'topology-only'},
   {kind:'intercity-roads',source:'site/city2d-hubs.js#L76-L78',state:'topology-only'},
  ],
  intercity:{roads:roadTopology.length,unorderedCityPairs:roadPairs.size,roadTopology},
  visualTraffic:{state:'rendering-only',source:'site/city2d-traffic.js#L16-L52'},
 };
}

if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(auditBusTopology(),null,2));
