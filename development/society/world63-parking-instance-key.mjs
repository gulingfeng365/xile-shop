import {parseFleetPlate} from '../../site/city2d-fleet.js';
// Fixture-only durable key. A formal display title is not a vehicle identity.
// Store the extra identity in the existing fixture table, not another ledger.
export function isolatedParkingInstanceKey(me,title){
 const instance=me?.caravan?.vehicleInstanceId;
 if(!title||typeof me.cid!=='string'||!me.cid||me.cid.trim()!==me.cid||me.cid.length>128||typeof instance!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(instance)||
    parseFleetPlate(me.caravan.plate)?.city!==title.city||!title.plate||me.caravan.rentedUntil!==undefined)return null;
 return JSON.stringify([title.key,instance,me.cid]);
}
