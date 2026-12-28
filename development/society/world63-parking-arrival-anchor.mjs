// Ordinary parking approach source. Read-only until the actor voluntarily
// starts the dedicated parking-foot route. An old birthHome or railHistory
// entry alone is never a current position grant.
import {terminals,connections} from '../../site/city2d-hubs.js';
import {originY,width} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {readAuthority} from './authority-read.mjs';
import {hasRailwayRoleBinding,sameRailwayRole} from '../../site/city2d-rail-resume.js';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {formalMotionContextAuthority,readFormalMotionContext} from './world63-pop-formal-local-scene-feed.mjs';
const int=x=>Number.isSafeInteger(x)&&x>=0,validText=x=>typeof x==='string'&&x.length>0&&x.length<=128;
export function resolveParkingRailExit(map,stationName,lineName,fromName){
 const line=connections.find(q=>q.name===lineName&&['高铁','普通铁路'].includes(q.mode)&&q.path.includes(fromName)&&q.path.includes(stationName)&&fromName!==stationName);
 const station=terminals.find(q=>q.name===stationName&&q.mode==='高铁');
 if(!line||!station)return null;
 const tile=map.at(station.i*width,originY(station.j)),id=tile&&'metro-'+tile.key;
 if(!tile||tile.terminal?.mode!=='高铁'||tile.terminal.name!==station.name||!id)return null;
 const raw=tile.stops?.[id]?.slice(0,2);if(!Array.isArray(raw)||raw.length!==2||!raw.every(Number.isFinite))return null;
 const point=raw.map(Math.round);if(!point.every(Number.isSafeInteger)||map.at(...point)?.key!==tile.key||tile.lake||tile.water||tile.network?.tunnel||blocker('street',...point,map,true)||pedestrianRoadPlace(tile,...point)==='road')return null;
 return {position:[...point],station:station.name,city:station.city,room:id+':1'}
}
export async function readParkingCurrentMap(env,uid,person,worldVersion){
 const q=await readFormalMotionContext(env,uid,await readAuthority(env,uid),formalMotionContextAuthority);
 return q&&q.clockRunning&&q.worldVersion===worldVersion&&q.actorCid===person?.cid&&q.actorGeneration===person?.generation?q:null
}
export async function readParkingRailArrival(env,uid,{person,now,worldVersion}={}){
 const car=person?.caravan,arrival=person?.railHistory?.[0];
 if(typeof uid!=='string'||!car||!arrival||!validText(arrival.id)||arrival.generation!==(person.generation??0)||!int(arrival.arrivedAt)||!int(now)||now<arrival.arrivedAt||now-arrival.arrivedAt>120000||person.railJourney||person.metro2Journey||person.ride||person.tram||person.highwayJourney)return null;
 const db=env?.XILE_DB;if(!db?.prepare)return null;
 // The most recent actor command must be that exact completed zero-fee rail
 // arrival. Not a historic station selection or a mere ticket purchase.
 const receipt=await db.prepare("SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? ORDER BY version DESC LIMIT 1").bind(uid).first();
 if(!receipt||receipt.actor!==uid||receipt.delta!==0||receipt.world_ms!==arrival.arrivedAt||!int(receipt.version)||!int(worldVersion)||receipt.version>worldVersion)return null;
 let command;try{command=JSON.parse(receipt.command)}catch{return null}
 if(command?.type!=='railLife'||command.op!=='arrive'||command.journey!==arrival.id||command.line!==arrival.line||command.request!==receipt.request_id)return null;
 const q=await readParkingCurrentMap(env,uid,person,worldVersion);
 if(!q||receipt.world_ms<q.epochAt)return null;
 if(hasRailwayRoleBinding(arrival)&&(!int(arrival.confirmedMotion)||
   !sameRailwayRole(arrival,person,await world63VisualReturnScope(db,uid,person,{request_id:q.epochId,world_ms:q.epochAt}))))return null;
 const exit=resolveParkingRailExit(q.map,arrival.to,arrival.line,arrival.from);
 if(!exit||car.city!==exit.city)return null;
 // The internal consumer uses this as an explicit station exit transition.
 // This is not proof that someone already walked through the station.
 return {proof:{source:'server-committed-rail-arrival',uid,actorCid:q.actorCid,actorGeneration:q.actorGeneration,epochId:q.epochId,epochAt:q.epochAt,topologyHash:q.topologyHash,arrivalId:arrival.id,receiptId:receipt.request_id,receiptVersion:receipt.version,arrivedAt:arrival.arrivedAt,...exit,...(q.staticMotionFence?{staticMotionFence:q.staticMotionFence}:{})},map:q.map}
}
