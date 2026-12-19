// Read-only restore of the authenticated actor's last ordinary station hall.
// Presence remains a client visual sample; this projection never boards a
// carriage, sells a ticket, or trusts a cabin room.
import {isCabinRoom,validateOrdinaryIndoorSpot} from '../../site/city2d-indoor-return.js';

export async function readWorld63OrdinaryIndoorReturn(db,user){
 if(!db?.prepare||typeof user!=='string'||!user)return null;
 const row=await db.prepare('SELECT room,x,y,vehicle FROM society_presence WHERE actor=?').bind(user).first();
 if(!row||row.vehicle)return null;
 if(isCabinRoom(row.room))return null;
 return validateOrdinaryIndoorSpot(row);
}
