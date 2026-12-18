import {coreX,coreY} from './city2d-grid.js';
import {southFronts,streetStops} from './city2d-geometry.js';

// Pilot only: these two fixed national core doors are explicitly in the
// Finder's source catalogue. No name search, generated tile keys or map marks.
const allowed=new Map(southFronts
 .filter(site=>site.plotId==='bank'||site.plotId==='school')
 .map(site=>['door:'+site.plotId,Object.freeze({plotId:site.plotId,buildingId:site.id,name:site.name})]));

export function resolveFixedBusApproachDestination(id,{readTile,walkable,allowExterior}={}){
 const entry=allowed.get(id);
 if(!entry||typeof readTile!=='function'||typeof walkable!=='function'||typeof allowExterior!=='function')return null;
 const {plotId,buildingId,name}=entry;
 if(allowExterior({plotId,buildingId})!==true)return null;
 const live=readTile(coreX,coreY)?.stops;
 const p=live&&Object.hasOwn(live,plotId)?live[plotId]:null;
 const expected=streetStops[plotId];
 if(!p||!expected||![p[0],p[1]].every(Number.isFinite)||p[0]!==expected[0]||p[1]!==expected[1]||
    walkable(p[0],p[1])!==true)return null;
 return {id,name,point:[p[0],p[1]]};
}
