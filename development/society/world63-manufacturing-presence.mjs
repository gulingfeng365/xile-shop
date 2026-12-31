// Official manufacturing only: preserve an already-fresh actual workplace
// sample across bounded server-side world processing, never across departure.
// Ordinary duties and every other action retain their original predicates.
export const formalManufacturingPresenceEntry=Symbol('formal-manufacturing-presence-entry');
const FIVE_SECONDS=5000,MAX_PROCESSING_MS=30000;
const dutyOps=new Set(['manufacturing-batch','manufacturing-inspect','manufacturing-release','manufacturing-freight-offer','manufacturing-freight-cancel']);
export function isFormalManufacturingCommand(command,formal){
 return formal===true&&!!command&&(command.type==='duty'&&dutyOps.has(command.op)||command.type==='deliver'&&command.op==='manufacturing-ship');
}
function valid(row,now){
 return !!row&&row.vehicle===0&&typeof row.room==='string'&&/^[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6])$/.test(row.room)&&
  Number.isSafeInteger(row.x)&&row.x>=0&&row.x<=839&&Number.isSafeInteger(row.y)&&row.y>=0&&row.y<=559&&
  Number.isSafeInteger(row.seen)&&row.seen>0&&row.seen<=now;
}
const read=(query,actor)=>query(`SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.onlineSince') AS onlineSince
 FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=?`,actor).first();
export async function captureManufacturingPresence(query,actor,command,formal,now=Date.now){
 if(!isFormalManufacturingCommand(command,formal))return null;
 const started=now(),row=await read(query,actor),observed=now();
 const first=valid(row,observed)&&row.seen>started-FIVE_SECONDS?row:null;
 return {started,first,actor,type:command.type,op:command.op,request:command.request};
}
export function matchingManufacturingEntry(snapshot,actor,command,formal){
 return isFormalManufacturingCommand(command,formal)&&snapshot?.actor===actor&&snapshot.type===command.type&&snapshot.op===command.op&&snapshot.request===command.request&&typeof command.request==='string'&&Number.isSafeInteger(snapshot.started)?snapshot:null;
}
export async function readManufacturingPresence(query,actor,snapshot,now=Date.now){
 if(!snapshot)return null;
 const row=await read(query,actor),observed=now();
 if(!valid(row,observed))return null;
 // Fresh current authoritative location is always preferred, preserving the
 // former five-second threshold and allowing genuine subsequent arrival.
 if(row.seen>observed-FIVE_SECONDS)return row;
 // When the same real indoor presence was already fresh at command entry,
 // an expensive server operation cannot invalidate it solely by its own
 // latency. A newer contradictory room, vehicle or leave invalidates it.
 const first=snapshot.first,elapsed=observed-snapshot.started;
 return !!first&&elapsed>=0&&elapsed<=MAX_PROCESSING_MS&&row.room===first.room&&row.seen>=first.seen?row:null;
}
