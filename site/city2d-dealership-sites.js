import {national} from './city2d-grid.js';
import {dealershipSites,mapDealershipPlots} from './city2d-jobs.js?v=w63owner2-r149-pr71-dealerGeometryV3';
export {dealershipSites,mapDealershipPlots};
import {originY,width} from './city2d-region.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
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
