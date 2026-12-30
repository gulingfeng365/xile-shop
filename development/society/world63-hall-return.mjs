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
 const point=ordinaryHall(sample);
 if(!point||!bind||!Number.isSafeInteger(stamp)||stamp<=0)return null;
 try{
  const scope=await readWorld63OwnerDisplayScope(db,uid,cid??undefined);
  if(!scope)return null;
  return {stamp,tag:await bind(scope,cid,stamp,point)};
 }catch{return null}
}

export async function readHall(db,uid,me,scope,bind,now=Date.now()){
 if(!scopePattern.test(scope)||!bind||!me||me.deceased||me.lifeStatus==='deceased'||
    me.railJourney||me.metro2Journey||me.ride||me.tram||me.incident||me.suspended||inCustody(me.armory?.case)||
    me.caravan?.vehicleParking?.status==='driving')return null;
 try{
  const row=await db.prepare(`SELECT p.room,p.x,p.y,p.vehicle,p.seen,
   json_extract(o.detail,'$._ordinaryHall') AS mark FROM society_presence p
   JOIN society_outfits o ON o.actor=p.actor
   WHERE p.actor=? AND p.vehicle=0 AND p.room GLOB 'metro-[0-9]*:1'`).bind(uid).first();
  if(!row?.mark)return null;
  const point=ordinaryHall(row),{stamp,tag}=JSON.parse(row.mark);
  // pagehide hides the peer by setting seen to zero. It cannot renew a
  // sample, and the next accepted street/vehicle heartbeat clears it.
  if(!point||!Number.isSafeInteger(stamp)||stamp<=0||!Number.isSafeInteger(now)||
     now<stamp||now-stamp>30000||(row.seen!==0&&row.seen!==stamp)||
     !scopePattern.test(tag)||tag!==await bind(scope,me.cid,stamp,point))return null;
  return point;
 }catch{return null}
}
