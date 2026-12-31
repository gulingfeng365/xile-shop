// No passenger count, seat number or vehicle model is accepted from a client.
// The active R357 street vehicle uses the same body as the owned v-city.
import {catalog,busBodies,extended} from '../../site/city2d-catalog.js';
import {scheduledBusRiders} from '../../site/city2d-npc-street-mobility.js';
import {fleet} from '../../site/city2d-apricot-network.js';

const selected=extended.filter(row=>{
 const car=catalog[row[4]],size=busBodies['公交'];
 return car?.body==='bus'&&car.model[0]*2===size[0]&&car.model[1]*2===size[1]&&car.model[3]===size[2];
});
const model=selected.length===1?selected[0]:null;
const capacity=model?.[5];
const seats=Number.isSafeInteger(capacity)&&capacity>0?
 Array.from({length:capacity},(_,i)=>model[4]+':'+(i+1)):[];

export function completeCoverage(s){
 return ['vehicles','parked','pedestrians','closures'].every(k=>s?.coverage?.[k]===true)&&
  !Object.hasOwn(s,'availableSeats')&&Array.isArray(s.occupiedSeats)&&
  s.occupiedSeats.length===new Set(s.occupiedSeats).size&&s.occupiedSeats.every(id=>seats.includes(id));
}
export function citySeatInventory(table,run,bus,s){
 if(!model||model[4]!=='v-city'||!bus?.bus||bus.route!==run.r.key||!completeCoverage(s))return null;
 // Reserve the actual scheduled passenger before boarding starts. Sample the
 // same vehicle midway through its run, not a different cycle or the prior stop.
 const phase=bus.arrivalPhase-(run.arrival-run.close)/2;
 const underway=fleet(table,phase,bus.groundRevision).find(p=>p.vehicleId===bus.vehicleId);
 if(!underway||underway.route!==bus.route||underway.cycle!==bus.cycle||underway.stopped||
  underway.nextStop!==run.to||underway.arrivalPhase!==bus.arrivalPhase)return null;
 const riders=scheduledBusRiders([underway],phase).onboard;
 if(!riders.length||riders.some(r=>r.vehicle!==bus.vehicleId||r.stop!==run.to))return null;
 const remaining=seats.filter(id=>!s.occupiedSeats.includes(id));
 return {model:model[4],capacity,reserved:riders.length,external:s.occupiedSeats,
  seats:remaining.slice(riders.length)};
}
