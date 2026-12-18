// Isolated prototype: no production callers or storage writes.
import {readPublishedRailRun} from './rail-run-read-prototype.mjs';
const unknown=()=>({state:'unknown'});
const token=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(v);
const runFields=['worldScope','epochId','epochMs','runId','scheduleRevision','lineId','direction','fromStationId','toStationId'];
const sameRun=(row,run)=>row&&runFields.every(k=>row[k]===run[k]);

// Supplied only by a trusted server. readSnapshot must read the published
// run, formation, and effective seat state from ONE authoritative snapshot.
export async function readPublishedRailInventory(runId,{enabled=false,readSnapshot}={}){
 if(enabled!==true||!token(runId)||typeof readSnapshot!=='function')return unknown();
 try{
  const snapshot=await readSnapshot(runId);
  const run=await readPublishedRailRun(runId,{enabled:true,readAuthority:()=>snapshot?.authority});
  if(!run||run.state!=='scheduled')return unknown();
  const {formation,inventory}=snapshot;
  if(!sameRun(formation,run)||!sameRun(inventory,run)||!token(formation.formationRevision)||
     inventory.formationRevision!==formation.formationRevision||inventory.complete!==true||
     !Number.isSafeInteger(inventory.observedAt)||inventory.observedAt<0||
     !Array.isArray(formation.cars)||!formation.cars.length||!Array.isArray(inventory.seats))return unknown();
  const seats=new Map(),cars=new Set(),totals=new Map();
  for(const car of formation.cars){
   if(!token(car?.id)||cars.has(car.id)||!token(car.classCode)||!Array.isArray(car.seatIds)||!car.seatIds.length)return unknown();
   cars.add(car.id);
   if(!totals.has(car.classCode))totals.set(car.classCode,0);
   for(const id of car.seatIds){
    if(!token(id)||seats.has(id))return unknown();
    seats.set(id,car.classCode);
   }
  }
  const checked=new Set();
  for(const item of inventory.seats){
   if(!seats.has(item?.id)||checked.has(item.id)||!['available','held','confirmed','disabled'].includes(item.state))return unknown();
   checked.add(item.id);
   if(item.state==='available'){
    const code=seats.get(item.id);
    totals.set(code,totals.get(code)+1);
   }
  }
  if(checked.size!==seats.size)return unknown();
  return {state:'verified',observedAt:inventory.observedAt,
   byClass:[...totals].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([classCode,available])=>({classCode,available}))};
 }catch{return unknown()}
}
