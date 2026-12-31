// A short-lived, private visual hint. It is never a transport receipt.
// Keep only the server timestamp and a session-specific fingerprint inside
// the existing outfit row; neither is published to neighbours or the map.
import {blockCoords,coreI,coreJ,national} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {inCustody} from '../../site/city2d-law.js';
import {terminalAt} from '../../site/city2d-hubs.js';
import {corridor} from '../../site/city2d-corridors.js';
import {wards} from '../../site/city2d-atlas.js';
import {capitals} from '../../site/city2d-cities.js';
import {readWorld63OwnerDisplayScope} from './world63-visual-return.mjs';

// Only a server composition can opt in. No ordinary request, environment
// string, client capability or existing rollout implicitly enables storage.
export const ordinaryHallReturn=Symbol('ordinary-station-return');
const districts=new Set([...wards,...capitals].map(p=>p.i+','+p.j));
const scopePattern=/^[a-f0-9]{64}$/;
export function stationSession(token,hash){
 if(typeof token!=='string'||!token||typeof hash!=='function')return null;
 return (scope,cid,stamp,{room,x,y})=>hash(JSON.stringify(
  ['xile.world63.ordinary-hall.v1',scope,cid??null,stamp,room,x,y,token]
 ));
}
export function ordinaryHall({room,x,y,vehicle}={}){
 if(!national||typeof room!=='string'||![false,0,undefined].includes(vehicle)||
    !Number.isSafeInteger(x)||!Number.isSafeInteger(y))return null;
 const m=/^metro-(0|[1-9][0-9]{0,8}):1$/.exec(room);
 if(!m||blocker(room,x,y,{},true))return null;
 const key=Number(m[1]),cell=key===0?{i:coreI,j:coreJ}:blockCoords(key);
 if(!cell)return null;
 const {i,j}=cell;
 if(key!==0&&((i===coreI&&j===coreJ)||
    !(terminalAt(i,j)||districts.has(i+','+j)||corridor(i,j)?.station)))return null;
 return {room,x,y};
}

export async function markHall(db,uid,cid,sample,stamp,bind){
 if(!bind||!Number.isSafeInteger(stamp)||stamp<=0)return null;
 try{
  const point=ordinaryHall(sample);
  if(!point)return null;
  const scope=await readWorld63OwnerDisplayScope(db,uid,cid??undefined);
  if(!scope)return null;
  const tag=await bind(scope,cid,stamp,point);
  return typeof tag==='string'&&scopePattern.test(tag)?{stamp,tag}:null;
 }catch{return null}
}

export async function readHall(db,uid,me,scope,bind,version,now){
 if(!Number.isSafeInteger(version)||version<1)return null;
 if(typeof scope!=='string'||!scopePattern.test(scope)||!bind||!me||me.deceased||me.lifeStatus==='deceased'||
    me.highwayJourney||me.busRide||me.railJourney||me.metro2Journey||me.ride||me.tram||me.coastRide||me.serverDrive||me.flight||me.incident||me.suspended||inCustody(me.armory?.case)||
    me.caravan?.vehicleParking?.status==='driving')return null;
 try{
  const row=await db.prepare(`SELECT p.room,p.x,p.y,p.vehicle,p.seen,
   json_extract(o.detail,'$._ordinaryHall') AS mark FROM society_presence p
   JOIN society_outfits o ON o.actor=p.actor
   JOIN society_world w ON w.singleton=1 AND w.version=?
   WHERE p.actor=? AND p.vehicle=0 AND p.room GLOB 'metro-[0-9]*:1'`).bind(version,uid).first();
  if(!row?.mark)return null;
  const point=ordinaryHall(row),{stamp,tag}=JSON.parse(row.mark);
  // pagehide hides the peer by setting seen to zero. It cannot renew a
  // sample, and the next accepted street/vehicle heartbeat clears it.
  const fresh=()=>{const at=now===undefined?Date.now():now;return Number.isSafeInteger(at)&&at>=stamp&&at-stamp<=30000};
  if(!point||!Number.isSafeInteger(stamp)||stamp<=0||!fresh()||(row.seen!==0&&row.seen!==stamp)||
     typeof tag!=='string'||
     !scopePattern.test(tag)||tag!==await bind(scope,me.cid,stamp,point))return null;
  return fresh()?point:null;
 }catch{return null}
}

// Only for the explicitly enabled hall path. A slow lookup or digest can
// finish after the next street heartbeat. Never replace that newer point,
// or attach our detail to another sample that arrived between the writes.
export async function writeHallPresence(db,user,{room,x,y},stamp,priorSeen,detail){
 const row=await db.prepare(`INSERT INTO society_presence VALUES(?,?,?,?,?,0,?)
  ON CONFLICT(actor) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,
   vehicle=0,seen=excluded.seen
  WHERE society_presence.seen<excluded.seen AND (society_presence.seen>0 OR ?=0)
  RETURNING alias`).bind(user,crypto.randomUUID(),room,x,y,stamp,priorSeen??-1).first();
 if(!row)return null;
 const stored=await db.prepare(`INSERT INTO society_outfits(actor,detail)
  SELECT ?,? WHERE EXISTS(SELECT 1 FROM society_presence
   WHERE actor=? AND room=? AND x=? AND y=? AND seen=? AND vehicle=0)
  ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail RETURNING actor`)
  .bind(user,JSON.stringify(detail),user,room,x,y,stamp).first();
 return stored?.actor===user?row:null
}
