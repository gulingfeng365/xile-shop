import {seats} from '../../../../site/city2d-nation-data.js';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {ensure,whole} from './economy.mjs';

const cities=new Map(seats.map((s,i)=>[s.id,i]));
const sign=async data=>{
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)));
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
};
export function startMeter(){return {metres:0,paid:0,legs:0}}
export function metroRequest(district,reply){
 const pose=reply?.pose;
 if(!reply.ok||pose?.stage!=='platform'||!pose.toId)return null;
 const raw=district?.metro?.lines.find(l=>l.id===pose.lineId);
 if(!raw||raw.district!==district.district)return null;
 const line=compileMetroLine(raw);
 const run=nextMetroDeparture(line,pose.stationId,pose.toId,reply.clock.motionMs);
 if(!run||pose.runId&&pose.runId!==run.runId||run.departMs!==pose.departMs)return null;
 const a=line.stations.find(s=>s.id===run.from),b=line.stations.find(s=>s.id===run.to);
 const forward=run.direction===1;
 const km=Math.abs(forward?a.atM-b.atM:a.returnAtM-b.returnAtM)/1000;
 const runMetres=Math.round(forward?line.lengthM:line.returnLengthM);
 const city=cities.get(district.city);
 return {request:{mode:'metro',service:line.id,from:a.id,to:b.id,runId:run.runId,km,
  operatorData:{source:'metro',originCity:city,destinationCity:city,vehicleId:run.vehicleId,
   departMs:run.departMs,arriveMs:run.arriveMs,runMetres,originalTrial:false}},
  line:line.name,origin:a.name,destination:b.name,waiting:pose.runId===run.runId,canBoard:run.canBoard};
}
export async function metroOffer(account,district,packet,scope,meter){
 if(!meter||!account)return null;
 const info=metroRequest(district,packet);
 if(!info)return null;
 const {request,origin,destination,line,waiting}=info;
 const q=account.tickets.quote(request);
 if(!q?.payable)return {payable:false,notice:q?.notice??'请重新核实票价。',runId:request.runId};
 const {amount,base,transfer,cap,currency,notice}=q;
 ensure(whole(amount)&&[meter.metres,meter.legs,meter.paid].every(whole));
 const offer=waiting?await sign(['metro-fare-v1',scope,packet.pin.manifestDigest,packet.seq,request,
  amount,base,transfer,cap,currency,meter.legs,meter.metres,meter.paid]):null;
 return {payable:true,offer,runId:request.runId,from:request.from,to:request.to,
   amount,base,cap,transfer,currency,notice,line,origin,destination,
   metres:Math.round(request.km*1000),priorM:meter.metres,priorPaid:meter.paid};
}
export async function confirmMetro(account,district,prior,scope,meter,body){
 if(!account||!meter||body?.id!=='board'||body.seq!==prior.seq||Object.keys(body).length!==3||
  typeof body.offer!=='string'||!/^[a-f0-9]{64}$/.test(body.offer))return null;
 const q=await metroOffer(account,district,prior,scope,meter);
 if(!q?.payable||q.offer!==body.offer)return null;
 const info=metroRequest(district,prior);
 if(!info?.waiting||!info.canBoard)return null;
 return ()=>{
  const issued=account.tickets.authorize(info.request);
  ensure(issued?.ok&&issued.amount===q.amount&&issued.receipt?.runId===q.runId);
  return {metres:meter.metres+q.metres,paid:meter.paid+q.amount,legs:meter.legs+1,receipt:issued.receipt};
 };
}
