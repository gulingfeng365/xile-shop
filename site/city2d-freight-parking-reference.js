import {activeDepotTitle} from './city2d-depot-title.js';
import {chooseRegisteredDepotBay,freightPickupCounter} from './city2d-depot-bays.js';
import {parseFleetPlate} from './city2d-fleet.js';

// Read-only map reference; callers must already have the authenticated
// private role projection. No visibility, title or coordinate is a grant.
export function xileFreightParkingReference(world,snapshot,mayDrive,{snapshotScope,currentScope}={}){
 if(typeof currentScope!=='string'||!/^[a-f0-9]{64}$/.test(currentScope)||snapshotScope!==currentScope)return null;
 const title=activeDepotTitle(snapshot,mayDrive);
 if(!title||title.city!==0||parseFleetPlate(title.plate)?.city!==0)return null;
 const counter=freightPickupCounter(world,'district-0-8');
 if(!counter)return null;
 const {pickup:p}=chooseRegisteredDepotBay(world,title);
 if(p?.key!=='depot:0:freight-apron'||p.source!=='freight-apron'||
    p.x!==counter.apron.x||p.y!==counter.apron.y||p.heading!==counter.apron.heading||
    p.access.x!==counter.apron.access.x||p.access.y!==counter.apron.access.y)return null;
 return {counterId:counter.id,bayId:p.key,source:'surveyed-map-geometry',occupancy:'unknown',canReserve:false,
  center:{x:p.x,y:p.y,heading:p.heading},approach:{...p.access},walkDoor:{x:p.door.x,y:p.door.y}};
}
