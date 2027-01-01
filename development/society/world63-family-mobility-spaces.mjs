// Original street markings only. A geometric match is not a reservation,
// an occupancy certificate, an address or permission to park.
import {width,originY} from '../../site/city2d-region.js';
import {parkingBays} from '../../site/city2d-streets.js';
import {towns} from '../../site/city2d-jobs.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';

// Server-side tile coordinates from a verified activity or housing provider.
// Lazy rings let a bounded batch stop as soon as it has enough candidates.
export function* familyStreetSpaces(world,{city,model,i,j,rings=3}={}){
 if(!world?.at||!privatePassenger(model)||!Number.isInteger(city)||city<0||city>=towns.length||
    ![i,j,rings].every(Number.isSafeInteger)||rings<0||rings>12||
    !Number.isSafeInteger(i*width)||!Number.isSafeInteger(originY(j))||
    !world.at(i*width,originY(j)))return;
 const seen=new Set(),car={city,model};
 for(let r=0;r<=rings;r++)for(let di=-r;di<=r;di++)for(let dj=-r;dj<=r;dj++){
  if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;
  const tile=world.at((i+di)*width,originY(j+dj));
  if(!tile||tile.network?.tunnel)continue;
  for(const b of parkingBays(tile)){
   // Odd-length markings have a fractional midpoint. Recheck the actual
   // rounded server pose, hull and door, not just the unrounded centre.
   const pose={x:Math.round(tile.x+b.x),y:Math.round(tile.y+b.y),angle:b.dir===1?0:Math.PI};
   const bay=legalRegisteredPark(world,car,pose);
   if(bay?.kind!=='marked-street'||seen.has(bay.key))continue;
   seen.add(bay.key);
   yield {city,model,key:bay.key,pose,verified:false};
  }
 }
}
