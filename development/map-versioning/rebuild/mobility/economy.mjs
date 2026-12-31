// Server-side fare and operator policy. Leg authority is provided by the
// current host, never by a browser payload. The 63 registered municipal
// transport firms dispatch the services based at their own city. There is
// no second payment for a receiving station, street access or waiting.
import {airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airRun} from '../air/schedule.mjs';
import {baseFare,quoteRide,routeMetres,monthlyLimit} from '../../../../site/city2d-rebuild-fares.js';

export const whole=n=>Number.isSafeInteger(n)&&n>=0;
export const cityIndex=n=>whole(n)&&n<63;
const token=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=240&&!/[\x00-\x1f]/.test(s);
export const ensure=q=>{if(!q)throw Error('transport commitment rejected')};
export const firmFor=city=>{ensure(cityIndex(city));return city*12+8};
export const validCarrier=(firm,city)=>!!firm&&firm.id===firmFor(city)&&firm.city===city&&
 firm.sector===8&&firm.owner==null&&!firm.privateOwner&&firm.open===1&&!firm.sealed&&
 token(firm.name)&&whole(firm.cash);

export function period(ms){
 // Calendar corrections cannot award a new cap or reopen a transfer. The
 // underlying simulation clock remains monotonic when display dates move.
 ensure(whole(ms));
 const utc8=new Date(ms+28800000).toISOString();
 ensure(/^\d{4}-\d{2}-/.test(utc8));
 return utc8.slice(0,7);
}
export function emptyCard(month){return {month,spent:0,lastMs:0,connection:null}}
export function cityFare({mode,metres,month,nowMs,card,journey}){
 ensure(['metro','bus','tram'].includes(mode)&&whole(metres)&&metres>0);
 if(mode!=='metro'||!journey?.metres)
  return quoteRide({mode,km:metres/1000,month,nowMs,card:card??emptyCard(month)});
 // All consecutive legs inside the same paid area share one distance
 // bracket. A transfer is never another entry. Splitting a route cannot
 // change its total fare. Only the confirmed difference is charged.
 ensure(whole(journey.metres)&&card&&whole(card.spent)&&card.spent<=monthlyLimit&&
   card.month<=month&&nowMs>=card.lastMs);
 const base=baseFare(mode,journey.metres+metres)-baseFare(mode,journey.metres);
 const spent=card.month===month?card.spent:0;
 const amount=Math.min(base,monthlyLimit-spent);
 return {mode,metres,amount,base,cap:base-amount,transfer:0,currency:'联邦币',
  next:{month,spent:spent+amount,lastMs:nowMs,
    connection:amount>0?{mode,at:nowMs}:card.connection}};
}

// Simulated energy and rolling-stock upkeep, in whole game coins per
// dispatched vehicle. A second rider cannot dispatch the same train again.
// Rates are explicit tuning parameters, not observed real-world tariffs.
// The current 344 by 54 unit car is 14.33 by 2.25 metres. Four
// longitudinal benches of four seats and 10.67 m² of standing space
// (three riders per m²) keep door sweeps, cab and equipment clear.
// A position is a load limit, not a promise of a reserved seat.
export const metroPlaces=Object.freeze({seated:16,standing:32});
const rates=Object.freeze({
 metro:[0,7000,16000,metroPlaces.seated+metroPlaces.standing], tram:[0,9600,20000,48], bus:[0,13500,30000,null],
 rail:[2,5000,10000,384], hsr:[4,3600,8000,384], air:[24,1800,4000,null]
});
export function runBudget(mode,metres,capacity=null){
 ensure(Object.hasOwn(rates,mode)&&whole(metres)&&metres>0&&metres<=1e7);
 const [base,drive,care,defaultSeats]=rates[mode];
 const seats=capacity??defaultSeats;
 ensure(whole(seats)&&seats>0&&seats<=4096);
 return {capacity:seats,seated:mode==='metro'?Math.min(metroPlaces.seated,seats):seats,dispatch:base+Math.ceil(metres/drive),maintenance:Math.floor(metres/care)};
}
export function airLeg(run){
 ensure(run&&airRun(run.runId)?.aircraftId===run.aircraftId);
 const {from,to,runId,service,departMs,arriveMs,km,capacity,aircraftId}=run;
 const operatorData={originCity:airAirport(from).city,destinationCity:airAirport(to).city,vehicleId:aircraftId,
  departMs,arriveMs,capacity,source:'air',originalTrial:false};
 return {mode:'air',from,to,runId,service,km,operatorData};
}
export function normalize(request){
 const {mode,service,from,to,runId,km}=request;
 ensure([service,from,to,runId].every(token)&&from!==to);
 let data=request.operatorData;
 if(mode==='air'){
  const leg=airLeg(airRun(runId));
  ensure(['service','from','to','km'].every(k=>request[k]===leg[k]));
  data=leg.operatorData;
 }
 const {source,originCity,destinationCity,vehicleId,departMs,arriveMs,capacity}=data;
 ensure(token(vehicleId)&&cityIndex(originCity)&&cityIndex(destinationCity)&&
  whole(departMs)&&whole(arriveMs)&&arriveMs>departMs);
 const trial=mode==='rail'&&source==='rail'&&service==='K102'||
  mode==='bus'&&source==='silver'&&service==='silver-bus:01';
 ensure(data.originalTrial===trial);
 ensure(mode==='bus'?['regional','rural','silver'].includes(source):
    mode==='hsr'||mode==='rail'?source==='rail':source===mode);
 const metres=routeMetres(km),runM=data.runMetres??metres;
 ensure(runM>=metres);
 const dispatchId=data.dispatchId??runId,dispatchService=data.dispatchService??service;
 ensure(token(dispatchId)&&token(dispatchService));
 const budget=runBudget(mode,runM,capacity);
 return {mode,service,from,to,runId,metres,source,originCity,destinationCity,firm:firmFor(originCity),
  vehicleId,departMs,arriveMs,trial,runM,dispatchId,dispatchService,...budget};
}
export function ticketPrice(ride,options){
 const {mode,metres}=ride;
 if(ride.trial)return {mode,metres,base:0,amount:0,transfer:0,cap:0,currency:'联邦币',next:null};
 if(['metro','bus','tram'].includes(mode))return cityFare({...options,mode,metres});
 return quoteRide({mode,km:metres/1000});
}
