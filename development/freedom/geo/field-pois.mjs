import {districts} from '../../../site/city2d-roam.js';
import {national} from '../../../site/city2d-grid.js';
import {width,originY} from '../../../site/city2d-region.js';
import {nearestSeat} from '../../../site/city2d-nation.js';
import {mapCities} from '../../../site/city2d-cities.js';

const namedFields=districts.filter(([, , ,zone])=>zone==='field');
function waypoint(tile,id){
 const s=tile.stops[id];
 if(!s||!Number.isFinite(s[0])||!Number.isFinite(s[1])||typeof s[2]!=='string')return null;
 return {id,x:s[0],y:s[1],label:s[2]};
}

// Reuse exactly the map's existing outdoor stops and named blocks. This
// never changes plots, creates a rural village, or attaches a market stock.
export function discoverNamedFields(world,{name}={}){
 if(typeof world?.at!=='function')throw new TypeError('Expected the existing playable world');
 return namedFields.flatMap(([site,i,j,,sight])=>{
  if(name!==undefined&&name!==site)return [];
  const tile=world.at(i*width,originY(j));
  if(!tile?.key||!tile.center||tile.zone!=='field'||!tile.stops)return [];
  const approach=waypoint(tile,'stop'+tile.key);
  if(!approach)return [];
  const venue=label=>{
   const lot=tile.lots.find(p=>p.name===label);
   return lot?waypoint(tile,lot.plotId):null;
  };
  return [{
   name:site,mode:national?'national':'legacy',block:[i,j],blockKey:tile.key,
   nearestCityId:mapCities[nearestSeat(approach.x,approach.y)]?.id??null,
   approach,landmark:venue(sight),namedMarket:venue(site+'集市'),lodging:venue(site+'民宿'),
   geoSettlementId:null,marketStock:null,walkRoute:null
  }];
 });
}
