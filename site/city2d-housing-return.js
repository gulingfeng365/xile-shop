import {blockCoords,streetTop} from './city2d-grid.js';
import {residentialUnits} from './city2d-residential-units.js';

// Only ordinary residential corridors. Neither a train nor a private room
// can be restored from a browser-supplied place identifier.
export function restoreResidentialLot(world,pose){
 const m=/^road-(0|[1-9]\d*)$/.exec(pose?.locationId);
 if(!m||pose.scene!=='indoor'||!Number.isSafeInteger(pose.floor)||pose.floor<1)return null;
 const id=Number(m[1]);
 if(!Number.isSafeInteger(id))return null;
 const cell=blockCoords(Math.floor(id/4));
 if(!cell)return null;
 const tile=world.at(cell.i*840+420,streetTop(cell.j)+280);
 const lot=tile?.lots?.find(l=>l.plotId===pose.locationId);
 if(!lot||lot.closed||lot.site||lot.use!=='residential'||!tile.stops?.[pose.locationId])return null;
 if(world.venues.get(lot.plotId)!==lot)return null;
 const limit=lot.tower?.floors??lot.levels;
 return Number.isSafeInteger(limit)&&pose.floor<=limit?lot:null
}
export function corridorLabel(lot,floor){
 if(!lot||lot.use!=='residential')return '';
 const units=[...residentialUnits(lot)].filter(r=>r.floor===floor);
 if(!units.length)return '';
 return floor+'楼 · '+units.map(u=>u.room).join('、')+'室'
}
