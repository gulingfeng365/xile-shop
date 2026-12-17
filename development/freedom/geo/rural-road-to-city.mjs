import {readFileSync} from 'node:fs';
import * as space from '../../world/space.mjs';
import {reviewRuralCrop} from './rural-field-review.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url),'utf8'));
const network=read('transport-network.json'),{version,frame}=space.metadata;
if(network.status!=='candidate'||network.frame!==frame||network.version!==version||network.feederFile!=='rural-links.json')
 throw new TypeError('Candidate road network does not match Space');

const settlements=new Map(read('settlements.json').map(q=>[q.id,q]));
const cities=new Map(read('city-layout.json').map(q=>[q.id,q]));
const road=new Set(['乡村道路','城乡客运','普通公路','国家高速公路','市际公路','州内公路']);
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a[0]===b[0]&&a[1]===b[1];
const alias=new Map([...cities].map(([id,city])=>{
 const hub=settlements.get(id+'/main/0001');
 if(!hub||hub.kind!=='main'||hub.cityId!==id||!same(city.center,hub.center))
  throw new TypeError('City road endpoint is not its labelled main hub: '+id);
 return [id,hub.id];
}));
const canonical=id=>alias.get(id)??id;

function edge(r,from){
 const a=canonical(r.origin),b=canonical(r.destination);
 if((from!==a&&from!==b)||!road.has(r.mode)||!Number.isFinite(r.km)||r.km<=0||
    !Array.isArray(r.path)||r.path.length<2||!same(r.path[0],settlements.get(a)?.center)||
    !same(r.path.at(-1),settlements.get(b)?.center))return null;
 return {routeId:r.id,mode:r.mode,from,to:from===a?b:a,distanceKm:r.km};
}
// Only seed center-to-center roads. Urban polylines lack stable endpoint
// identifiers; proximity to one never creates a connection.
const adjacent=new Map();
for(const route of network.routes){
 for(const start of [canonical(route.origin),canonical(route.destination)]){
  const e=edge(route,start);
  if(!e||e.from===e.to)continue;
  const rows=adjacent.get(e.from)??[];
  rows.push(e);adjacent.set(e.from,rows);
 }
}
for(const edges of adjacent.values())edges.sort((a,b)=>a.routeId.localeCompare(b.routeId));

function toHub(from,target){
 if(from===target)return [];
 const best=new Map([[from,0]]),prev=new Map(),frontier=new Set([from]);
 while(frontier.size){
  const u=[...frontier].sort((a,b)=>best.get(a)-best.get(b)||a.localeCompare(b))[0];
  frontier.delete(u);
  if(u===target){
   const edges=[];
   for(let v=target;v!==from;){const e=prev.get(v);edges.push(e);v=e.from;}
   return edges.reverse();
  }
  for(const e of adjacent.get(u)??[]){
   const distance=best.get(u)+e.distanceKm;
   if(distance>=(best.get(e.to)??Infinity))continue;
   best.set(e.to,distance);prev.set(e.to,e);frontier.add(e.to);
  }
 }
 return null;
}

export function traceRuralRoadToCity(settlementId,cityId,context){
 const source=reviewRuralCrop(settlementId,context),target=alias.get(cityId)??null;
 const result={status:'candidate',scope:'geometry-only',productionApproved:false,settlementId,cityId,
  targetSettlementId:target,geoVersion:version,sourceRevision:space.metadata.sourceRevision,frame,
  eventId:source.eventId??null,worldMs:source.worldMs??null,
  districtCrop:source.ecology?.crop??null,terrainCrop:source.terrainSample?.crop??null,
  roadDistanceKm:null,segments:[],marketDoor:null,carrier:null,delivery:null,price:null};
 const stop=(reason,blockedAt=null)=>({...result,reason,blockedAt});
 if(!source.district)return stop('unresolved-origin');
 if(!target)return stop('unknown-target-city');
 const known=new Set(), feeder=[];
 let at=settlementId;
 for(;;){
  if(known.has(at))return stop('feeder-cycle',at);
  known.add(at);
  const route=space.getRoute('F/'+at,context)?.route;
  if(!route)break;
  if(route.mode==='渡轮')return stop('ferry-required',at);
  const step=edge(route,at);
  if(!step||route.origin!==at)return stop('unverified-feeder',at);
  feeder.push(step);at=step.to;
 }
 const onward=toHub(at,target);
 if(!onward)return stop('no-verified-road-connection',at);
 const segments=[...feeder,...onward];
 return {...result,reason:null,blockedAt:null,segments,
  roadDistanceKm:Number(segments.reduce((sum,e)=>sum+e.distanceKm,0).toFixed(6))};
}
