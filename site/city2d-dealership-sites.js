import {national,blockKey} from './city2d-grid.js';
import {towns} from './city2d-jobs.js';
import {originY,width} from './city2d-region.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
// Source-only static storefronts on previously unbuilt non-residential road parcels.
// Existing plot IDs and freight handover anchors are unchanged; no property or dealer account is granted.
const rows=/*BEGIN DEALERSHIP SITES*/[[0,9394,11592,0,"road-965876648"],[1,10642,10683,1,"road-890147397"],[2,8322,10857,0,"road-904635100"],[3,7918,12693,0,"road-1057601660"],[4,9986,13133,0,"road-1094268972"],[5,11354,12497,1,"road-1041285469"],[6,8027,1488,1,"road-124046317"],[7,6565,1879,0,"road-156617024"],[8,9489,2637,0,"road-219782248"],[9,5738,3298,1,"road-274839121"],[10,7948,3419,0,"road-284929196"],[11,9214,3983,0,"road-331924484"],[12,4879,7677,1,"road-639676449"],[13,3439,6552,1,"road-545940189"],[14,6239,6821,1,"road-568363393"],[15,5843,8901,0,"road-741659088"],[16,3197,8615,1,"road-717820129"],[17,10288,6772,0,"road-564297104"],[18,8570,5769,0,"road-480724284"],[19,11828,5843,1,"road-486902701"],[20,11250,8265,0,"road-688691740"],[21,8712,7893,0,"road-657688036"],[22,14240,11910,1,"road-992390521"],[23,12951,11029,0,"road-918983968"],[24,15639,10931,1,"road-910829753"],[25,15394,13476,0,"road-1122867992"],[26,13265,13427,0,"road-1118776992"],[27,17273,16999,1,"road-1416397777"],[28,16213,15507,1,"road-1292086065"],[29,18571,15262,0,"road-1271683076"],[30,19309,16828,1,"road-1402158885"],[31,17387,18932,0,"road-1577448060"],[32,15864,18565,1,"road-1546864997"],[33,16752,7457,1,"road-621394421"],[34,15017,6772,0,"road-564316020"],[35,18342,6283,0,"road-523587796"],[36,17529,9096,1,"road-757952453"],[37,4340,12546,1,"road-1045339897"],[38,3029,11347,0,"road-945438768"],[39,5928,11616,0,"road-967862368"],[40,5388,14014,1,"road-1167651977"],[41,3344,13745,1,"road-1145231797"],[42,12052,17757,0,"road-1479530420"],[43,10948,15971,0,"road-1330723628"],[44,13243,16118,0,"road-1342980260"],[45,13667,19127,1,"road-1593679801"],[46,10319,18345,1,"road-1528513297"],[47,2464,4301,1,"road-358391973"],[48,3954,3690,0,"road-307491856"],[49,1531,5696,0,"road-474614060"],[50,1202,4252,0,"road-354304440"],[51,4162,2527,0,"road-210596180"],[52,14306,3127,0,"road-260626356"],[53,12739,2833,1,"road-236125185"],[54,15889,2711,0,"road-225973232"],[55,17344,3298,0,"road-274885544"],[56,15297,4595,0,"road-382938208"],[57,12890,4546,0,"road-378846096"],[58,7129,15996,1,"road-1332791253"],[59,5756,15604,1,"road-1300125889"],[60,8087,14773,1,"road-1230899617"],[61,8724,17218,0,"road-1434609784"],[62,6718,16753,1,"road-1395859821"]]/*END DEALERSHIP SITES*/;
export const dealershipSites=Object.freeze(rows.map(([city,i,j,slot,id])=>Object.freeze({city,i,j,slot,id,siteId:'vehicle-dealership-'+city,key:blockKey(i,j),name:towns[city]+'汽车销售服务中心'})));
const byBlock=new Map();
for(const q of dealershipSites){if(!byBlock.has(q.key))byBlock.set(q.key,[]);byBlock.get(q.key).push(q)}
export function mapDealershipPlots(key,plots,excluded){
 if(!national||excluded)return;
 for(const q of byBlock.get(key)??[]){
  const p=plots[q.slot];if(!p||p.b||p.plot.plotId!==q.id||p.plot.terrain!=='urban')continue;
  p.b={name:q.name,use:'retail',floors:1};
 }
}
export function dealershipSiteAt(map,q){
 if(!national||!q||typeof map?.at!=='function')return null;
 const tile=map.at(q.i*width,originY(q.j)+350);
 const lot=tile?.lots?.[q.slot],door=tile?.stops?.[q.id];
 if(!lot||lot.plotId!==q.id||lot.use!=='retail'||lot.name!==q.name||lot.city!==q.city||lot.firm!=null||lot.site||lot.rebuilt||lot.closed||!Array.isArray(door)||door[2]!==q.name||tile.key!==q.key||tile.water||tile.roadWorks||tile.terminal)return null;
 const facing=lot.facing,direction={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]}[facing];if(!direction)return null;
 const [dx,dy]=direction,point=door.slice(0,2);
 const face=[tile.x+lot.u+dx*lot.w/2,tile.y+lot.v+(dy-1)*lot.footprint/2];
 const clear=(x,y)=>map.at(x,y)?.key===q.key&&!blocker('street',x,y,map,true)&&pedestrianRoadPlace(tile,x,y)!=='road';
 if(!point.every(Number.isFinite)||Math.hypot(point[0]-face[0],point[1]-face[1])>36||!clear(...point))return null;
 for(const [a,b] of [[dx,dy],[dy,-dx],[-dy,dx]]){
  let length=0;while(length<24&&clear(point[0]+a*(length+1),point[1]+b*(length+1)))length++;
  if(length>=18)return Object.freeze({...q,x:point[0],y:point[1],facing,approach:Object.freeze([point[0]+a*length,point[1]+b*length]),formalProperty:false,freightId:'district-'+q.city+'-8'});
 }
 return null;
}
export const dealershipSite=(map,city)=>dealershipSiteAt(map,dealershipSites.find(q=>q.city===city));
export const dealershipSiteForDoor=(map,id)=>dealershipSiteAt(map,dealershipSites.find(q=>q.id===id));
