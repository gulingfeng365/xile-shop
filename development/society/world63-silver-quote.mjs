// The existing free map ride is unaffected by this read-only quote.
// No seat, debit, client coordinate, or security token originates here.
import {readAuthority} from './authority-read.mjs';
import {silverBusSchedule,silverBusStops} from '../../site/city2d-traffic-clock.js';
export const silverFare=Object.freeze({routeId:'xile.local.silver-ginkgo.bus',revision:'silver-ginkgo-owner-1',amount:1,currency:'FED'});
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const send=(body,status=200)=>Response.json(body,{status,headers});
export async function silverQuote(request,env,authorize){
 if(request.method!=='GET')return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
 if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return send({code:'wrong-map'},403);
 try{
  const player=await authorize(request,env);
  if(typeof player!=='string')return player;
  const params=new URL(request.url).searchParams;
  const from=params.get('from'),to=params.get('to');
  if([...params.keys()].length!==3||params.get('route')!==silverFare.routeId||
    !silverBusStops.includes(from)||!silverBusStops.includes(to)||from===to)
   return send({code:'unsupported-service'},404);
  const view=await readAuthority(env,player);
  if(!view.ok)return send({code:view.code},view.code==='world-not-initialized'?409:503);
  const actor=await env.XILE_DB.prepare(
   "SELECT 1 AS found FROM society_entities WHERE kind='people' AND entity_id=? AND revision<=?"
  ).bind(player,view.world.version).first();
  if(!actor)return send({code:'player-not-initialized'},409);
  const {worldMs,paused,revision}=view.clock;
  if(revision===null)return send({code:'clock-unversioned'},503);
  const bus=silverBusSchedule(worldMs/50);
  if(!bus)return send({code:'clock-unavailable'},503);
  const direction=silverBusStops.indexOf(from), cycle=bus.cycle+Number(bus.from>direction||bus.from===direction&&!bus.stopped);
  const departureId=bus.route+':'+cycle+':'+direction;
  const exactDoorOpen=bus.from===direction&&bus.stopped;
  return send({fare:silverFare,from,to,worldMs,clockRevision:revision,
   vehicleId:bus.route,departureId,status:paused?'paused':exactDoorOpen?'vehicle-at-stop':'waiting',
   billing:{enabled:false,reason:'server-verified-door-required'},charged:0,seatHeld:false});
 }catch{return send({code:'quote-unavailable'},503)}
}
