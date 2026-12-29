// Cross-bundle, server-only access to the original official map reader.
// The signed map wrapper and base society worker may be separate bundles.
// The registry holds only a weak D1 binding key and a read-only provider,
// never a player, presence, request, private data or a prepared world.
import {sameRevision,requirePin} from '../../site/city2d-map-contract.js';
import {combineRebuildDistricts,districtWindow,measuredTile} from '../../site/city2d-rebuild-world.js';
import {streetGround} from '../../site/city2d-rebuild-ground.js';
import {streetRow} from '../../site/city2d-grid.js';
import {address,towns} from '../../site/city2d-jobs.js';
import {originY,width} from '../../site/city2d-region.js';

// The original base and map wrapper must import this same module instance,
// rather than each bundling an independent registry. No global capability.
const bindings=new WeakMap();
const validPoint=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y);
const near=(a,b,r)=>validPoint(a)&&validPoint(b)&&Math.hypot(a.x-b.x,a.y-b.y)<=r;
export function installVehicleWaterMap(binding,{pin,releaseDigest,active},open){
 if(!binding||typeof binding!=='object'||typeof open!=='function'||typeof active!=='function'||
    !/^[a-f0-9]{64}$/.test(releaseDigest)||active()!==true)throw Error('invalid water map provider');
 const pinned=Object.freeze({...requirePin(pin)}),prior=bindings.get(binding);
 if(prior){
  if(prior.releaseDigest!==releaseDigest||!sameRevision(prior.pin,pinned)||prior.active()!==true)
   throw Error('water map provider already installed for another release');
  return true;
 }
 bindings.set(binding,Object.freeze({pin:pinned,releaseDigest,active,open}));
 return true;
}
export function hasVehicleWaterMap(binding){return bindings.has(binding)}

// Explicit, bounded coordinate set comes from the already authenticated
// command/presence. Missing or invalid loaded geometry is never authorized
// by an old procedural tile. Legacy world only uses its existing fallback
// when the official map entry is not installed.
export async function readVehicleWaterWorld(binding,points){
 const record=bindings.get(binding);
 if(!record)return null;
 if(record.active()!==true)throw Error('water map release not active');
 if(!Array.isArray(points)||!points.length||points.length>112||points.some(p=>!validPoint(p)))throw Error('invalid water map scope');
 points=[...new Map(points.map(p=>[p.x+','+p.y,p])).values()];
 const {view,original}=await record.open(),pin=view?.pin;
 if(!pin||!sameRevision(record.pin,pin)||typeof view.district!=='function'||!original?.at)throw Error('map provider unavailable');
 const ids=new Set();
 for(const {x,y} of points){
  if(x<0||x>=original.w||y<original.top||y>=original.h)throw Error('outside official map');
  const actual=view.districtAt(x,y);
  if(actual)ids.add(actual);
  for(const id of districtWindow(x,y))ids.add(id);
 }
 if(!ids.size||ids.size>12)throw Error('water map neighbourhood unavailable');
 const districtIds=[...ids],districts=await Promise.all(districtIds.map(id=>view.district(id,pin)));
 if(districts.some((d,i)=>d?.district!==districtIds[i]))throw Error('water map district mismatch');
 const current=await record.open();
 if(!sameRevision(pin,current.view.pin)||bindings.get(binding)!==record||record.active()!==true)throw Error('water map release changed');
 const inScope=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&points.some(p=>Math.abs(x-p.x)<=9*840&&Math.abs(y-p.y)<=9*840);
 const allowed=(x,y)=>{
  if(!inScope(x,y))return false;
  const id=view.districtAt(x,y);
  // Outside the land polygons, retain its true coastal/ocean geometry;
  // an unmounted land district must never use the retired procedural map.
  return !id||ids.has(id);
 };
 const native=Object.assign(Object.create(original),{at(x,y){return allowed(x,y)?original.at(x,y):undefined}});
 const area=combineRebuildDistricts(districts),ground=streetGround(area,native),tiles=new Map();
 return Object.freeze(Object.assign(Object.create(native),{at(x,y){
  if(!allowed(x,y))return undefined;
  const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
  const info=ground.lookup(i,j);
  if(!info.changed)return info.tile?.airfieldShaft?info.tile:ground.nativeRoadTile(native.at(x,y),i,j);
  if(!tiles.has(k)){
   if(tiles.size>=128)tiles.delete(tiles.keys().next().value);
   tiles.set(k,measuredTile(ground,area,i,j));
  }
  return tiles.get(k)
 }}));
}

const rescueOps=new Set(['claimRescue','rescueCheckpoint','arriveRescue','releaseRescue','hookRescue','pullRescue','beginHaul','haulCheckpoint','unloadDepot']);
// This is input budgeting, not an authorization grant. All original owner
// checks still run, including title, scope, pose, speed, and incident stage.
export async function prepareVehicleWaterActionWorld(binding,state,user,command,spot){
 if(!hasVehicleWaterMap(binding)||command?.op==='releaseRescue')return null;
 if(!validPoint(spot))throw Error('missing actual vehicle or shore presence');
 const own=state?.people?.[user]?.caravan;
 const rescue=rescueOps.has(command?.op);
 const target=rescue?Object.values(state?.people??{}).find(p=>p?.caravan?.plate===command.plate&&p.caravan.purchased===command.purchased&&p.caravan.waterIncident?.stage==='rescue-requested')?.caravan:own;
 const incident=target?.waterIncident,points=[{x:spot.x,y:spot.y}];
 function add(p,r=2400){if(near(p,spot,r))points.push({x:p.x,y:p.y})}
 if(command.op==='enter'||command.op==='step'){
  if(!near(command.to,spot,32))throw Error('invalid water map move');
  add(command.to,32);add(command.from,12);
 }
 add(incident?.pose);add(incident?.entry);
 add(incident?.dispatch?.last,1200);add(incident?.recoveryDepot);
 if(command.op==='haulCheckpoint'){
  const trail=incident?.dispatch?.trail;
  if(Array.isArray(trail)&&trail.length<=96)for(const p of trail)add(p);
 }
 if(command.op==='beginHaul'&&Number.isSafeInteger(target?.city)&&target.city>=0&&target.city<towns.length){
  const depot=address(target.city,8);
  points.push({x:depot.i*width+420,y:originY(depot.j)+280});
 }
 return readVehicleWaterWorld(binding,points);
}
export async function prepareVehicleWaterPresenceWorld(binding,pose,previous=null){
 if(!hasVehicleWaterMap(binding))return null;
 if(!validPoint(pose))throw Error('invalid water presence');
 // The existing sweep rejects >4000 units. Do not read distant shards in
 // response to an unauthenticated jump; it will still fail its sweep.
 const points=[{x:pose.x,y:pose.y}];
 if(near(previous,pose,4000))points.push({x:previous.x,y:previous.y});
 return readVehicleWaterWorld(binding,points);
}
