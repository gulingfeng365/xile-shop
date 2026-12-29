// Offline registry reconciliation. Identical street tiles and interchange
// names do not convey an operating right, a free fare or a settled ticket.
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {legacyLeg} from './legacy-step.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';
import {apricotLines} from '../../../../site/city2d-apricot-lines.js';
import {metro2Name,metro2Stops,metro2Gate} from '../../../../site/city2d-corridors.js';
import {nearbyInterchange} from '../../../../site/city2d-rebuild-link-guide.js';
import {metresBetween} from '../../../../site/city2d-rebuild-link-motion.js';

const tile=t=>t.i+'/'+t.j;
const pair=(r,fn)=>r.stops.map(fn).sort().join('|');
const order=(a,b)=>a<b?-1:a>b?1:0;
const name=s=>s.name;
export function reviewOriginalOwners(){
  const previous=apricotLines.flatMap(l=>l.runs),keys=new Set(previous.flatMap(r=>[r.key,r.reverseKey]));
  const stations=new Map(),byTile=new Map(),byName=new Map();
  for(const r of previous){
    const p=pair(r,tile),n=pair(r,name);
    byTile.set(p,[...byTile.get(p)??[],r.key]);
    byName.set(n,[...byName.get(n)??[],r.key]);
    for(const s of r.stops)stations.set(tile(s),s.name);
  }
  const groups=[silverRightBus,...releasedRegionalGroups()],routes=groups.flatMap(g=>g.runs??[g]);
  const services=new Set(routes.map(r=>r.key)),names=new Set(apricotLines.map(l=>l.name));
  assert.equal(services.size,routes.length);
  const overlap=[],tiles=new Map(),owners=[];
  for(const r of routes){
    const a=byTile.get(pair(r,tile)),b=byName.get(pair(r,name));
    if(a||b||keys.has(r.key)||names.has(r.name))overlap.push({service:r.key,name:r.name,
      routeKey:keys.has(r.key),lineName:names.has(r.name),stopTiles:a??[],stopNames:b??[]});
    const financial=Object.keys(r).filter(k=>/price|cost|pay|fare|operator|grant|person|firm|owner|trial/i.test(k));
    if(financial.length)owners.push({service:r.key,financial});
    for(const s of r.stops)if(stations.has(tile(s))){
      const k=tile(s),item=tiles.get(k)??{tile:k,original:stations.get(k),alias:s.name,services:[]};
      item.services.push(r.key);tiles.set(k,item);
    }
  }
  return {groups:groups.length,sections:services.size,paidLines:apricotLines.length,
    paidRouteKeys:keys.size,overlap,owners,sharedTiles:[...tiles.values()].sort((a,b)=>order(a.tile,b.tile))};
}
export async function reviewMetro2(fixture){
  const {view,pin}=fixture,groundAt=linkGround(fixture);
  const [from,to]=metro2Stops;
  const old=await legacyLeg(fixture,{groundAt},{kind:'metro',service:metro2Name,from,to});
  assert.ok(old);
  const stops=[];
  for(const s of [old.origin,old.destination]){
    const point=s.street,area=view.districtAt(...point),district=await view.district(area,pin);
    const gates=new Map();
    for(const line of district.metro.lines)for(const station of line.stations)
      for(const entry of [station,...station.exits??[]])gates.set(entry.id,{station,line,entry,exitId:entry.id});
    const ground=await groundAt(point);
    assert.ok(ground.clear(point));
    const world={ground:()=>ground,area:()=>({metro:{gates}})};
    const q=nearbyInterchange({pin,world,locked:()=>false,street:()=>point,scene:()=>'street'},point);
    const same=[...gates.values()].filter(g=>g.line.name===old.service||g.entry.name===s.name||
      g.entry.id===s.siteId||metresBetween(g.entry.point,point)<.001);
    const nearest=[...gates.values()].sort((a,b)=>metresBetween(a.entry.point,point)-metresBetween(b.entry.point,point))[0];
    const nearestEntrance=nearest?{id:nearest.exitId,line:nearest.line.id,name:nearest.entry.name,
      lowerM:metresBetween(nearest.entry.point,point)}:null;
    const references=same.map(g=>({id:g.exitId,line:g.line.id,name:g.entry.name,point:g.entry.point}));
    const interchange=q?{entryId:q.leg.id,lineId:gates.get(q.leg.id).line.id,line:q.line,station:q.station,
      point:q.leg.points.at(-1),walkM:q.walkM,totalM:q.distanceM}:null;
    stops.push({name:s.name,area,id:s.siteId,room:s.room,street:s.street,platform:s.platform,
      accessM:s.access.distanceM,nearestEntrance,references,interchange});
  }
  return {service:old.service,gate:metro2Gate,stops};
}
if(import.meta.main){
  const fixture=await linksFixture();
  console.log(JSON.stringify({pin:fixture.pin,bus:reviewOriginalOwners(),metro:await reviewMetro2(fixture)}));
}
