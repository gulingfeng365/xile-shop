// Read-only local QA for the already operating Metro 2 -> Silver Ginkgo Bus 1
// transfer. Not imported by the game. This returns a walk, never an entitlement.
import {metro2Stops,metro2SampleAtMotion} from '../../site/city2d-corridors.js';
import {silverRightBus,silverRightRunAt} from '../../site/city2d-physical-bus.js';
import {verifyBusConnector} from '../../site/city2d-traffic-clock.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../../site/city2d-traffic.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';

const [origin,target]=silverRightBus.stops.map(s=>s.name);
const leg=Object.freeze({from:origin,to:target,line:Object.freeze({mode:'公交',name:silverRightBus.name,route:silverRightBus.key})});

export function isolateMetro2ToSilver({trip,role,here,outside,door,busGeometry,walk}){
 const boarded=metro2SampleAtMotion(trip?.boardedMotion),before=role?.metro2History;
 if(!outside||trip?.state!=='metro-exit'||!trip.scope||role?.scope!==trip.scope||role.metro2Journey||
    !boarded||!boarded.docked||boarded.doors<.8||boarded.id!==trip.service||
    boarded.from!==metro2Stops[1]||boarded.to!==metro2Stops[0]||
    before?.id!==trip.service||before?.to!==boarded.to||
    ![here?.x,here?.y,door?.x,door?.y].every(Number.isFinite)||door.id!=='metro-0'||
    Math.hypot(here.x-door.x,here.y-door.y)>=.15||busGeometry?.key!==silverRightBus.key)return null;
 // One reference paint for the original physical berth; this is not a
 // prediction of which future bus will wait for this passenger.
 const atOrigin=silverRightRunAt(1000,busGeometry,silverRightBus.key);
 if(!atOrigin?.stopped||atOrigin.atStop!==leg.from||atOrigin.nextStop!==leg.to||
    streetBusAccess(atOrigin)?.side!==1)return null;
 const berth=streetBusStandingPoint(atOrigin);
 const serves=choice=>choice===leg;
 const connector=verifyBusConnector(leg,here,null,{serves,walk,floorPoint:n=>n===origin?berth:null});
 return connector?{connector,leg,scope:trip.scope,metroService:trip.service,busGeometry}:null;
}

export function isolateSilverDoor(handoff,{role,here,phase,painted,clear,bodies}){
 if(!Array.isArray(bodies)||!handoff||handoff.leg!==leg||role?.scope!==handoff.scope||role?.metro2Journey||
    role?.metro2History?.id!==handoff.metroService||role?.metro2History?.to!==metro2Stops[0]||
    ![here?.x,here?.y,phase].every(Number.isFinite)||Math.hypot(here.x-handoff.connector.x,here.y-handoff.connector.y)>=.15)return null;
 const coach=silverRightRunAt(phase,handoff.busGeometry,leg.line.route);
 if(!coach?.stopped||coach.atStop!==leg.from||coach.nextStop!==leg.to||
    streetBusAccess(coach)?.side!==1||!visibleStreetBusBoarding(coach,painted,here.x,here.y,{
     walkable:clear,bodies
    }))return null;
 return coach;
}
