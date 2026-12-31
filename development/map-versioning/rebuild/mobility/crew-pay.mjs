import {airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airCarriage} from '../../../../site/city2d-rebuild-air-carriage.js';
import {airSupply} from '../air/schedule.mjs';
import {dutyTasks} from '../air/mission.mjs';
import {airWorkforce} from '../air/workforce.mjs';
import {validCarrier,ensure,whole} from './economy.mjs';
import {evaluateOpening,workInterval,earned,referenceMs} from '../economy/contract.mjs';

import {fieldGross,rateRevision} from '../economy/air-pln.mjs';

// New agreements only. The operating base is the physical departure
// airfield, which can differ from the passenger terminal's district.
// Keep the unrounded monthly cents through the premium calculation.
const premium=Object.freeze({ground:10,cabin:13,'first-officer':19,captain:26});
const makeQuote=(cents,factor)=>Math.floor((cents*factor+22000)/44000);
const fleet=new Map(),bases=new Map();
for(const {aircraftId,from} of airSupply().runs){
 const {city,fieldDistrict}=airAirport(from);
 if(!fleet.has(city))fleet.set(city,new Set());
 fleet.get(city).add(aircraftId);
 if(bases.has(city)&&bases.get(city)!==fieldDistrict)bases.set(city,null);
 else bases.set(city,fieldDistrict);
}
export function baseQuote(city){
 const district=bases.get(city),m=fieldGross[district];
 if(!district||!Number.isSafeInteger(m)||m<480600)return null;
 const rates=Object.fromEntries(Object.entries(premium).map(([role,f])=>[role,makeQuote(m,f)]));
 if(Object.values(rates).some(r=>r<1||r>500))return null;
 return {district,monthlyCents:m,rates,source:'pln-air-v2/'+rateRevision+'/'+district};
}
export const crewRates=city=>baseQuote(city)?.rates??null;
export function carrierOpenings(firm,city,rows){
 const wages={},vacancies={};
 const capacity=fleet.get(city)?.size??0;
 if(!validCarrier(firm,city)||!capacity||!Array.isArray(rows))return {wages,vacancies};
 const quote=baseQuote(city);
 if(!quote)return {wages,vacancies};
 const {source:authority,rates}=quote;
 const employer={...firm,verified:true,revision:authority,hiring:firm.hiring===1,spendable:firm.cash};
 for(const role of airWorkforce){
  const rate=rates[role.role],filled=rows.find(q=>q.role===role.role)?.n??0;
  const terms={employerId:firm.id,sector:8,authority,revision:authority,currency:'联邦币',
   roleKey:role.key,capacity,filled,verifiedIncumbents:true,shiftMs:referenceMs,wagePerShift:rate};
  const result=evaluateOpening({employer,terms,role,extra:role});
  if(result.state==='available'){
   wages[role.role]=rate;
   vacancies[role.role]={capacity,source:authority,roleKey:role.key};
  }
 }
 return {wages,vacancies};
}
// Reserve even the longest remaining duty at the maximum world clock
// rate, including the highest valid fractional carry. No one may spend
// this amount a second time or use it to start another duty.
export function holdFor(run,at,job){
 const carriage=airCarriage(run.runId,job.role,at);
 // A successful check cannot occur at or after the last exclusive
 // deadline. Passenger disembarkation after this instant is unpaid.
 const last=dutyTasks(carriage).at(-1)?.closeMs-1;
 ensure(whole(last)&&last>=at&&last<carriage.endMs);
 const maximum=(last-at)*50+1;
 ensure(whole(maximum)&&maximum>1);
 const held=earned({workedMs:maximum,rate:job.wage,priorCarry:referenceMs-1}).amount;
 ensure(held>0&&held<1000000);
 return {held};
}
export function closeDuty(ticket,proof,record,job){
 ensure(ticket&&ticket.rate===job.wage&&ticket.motionMs===proof.checkInMs&&ticket.run===proof.runId&&
   ticket.role===proof.role&&ticket.contract===job.contractId&&ticket.held>0&&whole(ticket.priorCarry));
 let workedMs=0;
 if(proof.passed){
  // A later read, return to the terminal, or offline time is not work.
  const events=record.trip.events;
  ensure(events.length===proof.accepted&&proof.accepted===proof.total&&
    events.at(-1)[1]===record.anchor.motionMs);
  workedMs=workInterval(ticket,record.anchor,proof.finishMs);
 }
 const grant=earned({workedMs,rate:ticket.rate,priorCarry:ticket.priorCarry});
 ensure(grant.amount<=ticket.held);
 return {...grant,held:ticket.held};
}
