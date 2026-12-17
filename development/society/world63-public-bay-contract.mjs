// Not an HTTP parser: dependency rows are loaded by an internal, authenticated
// server producer in one read snapshot. Never feed it public request/presence data.
const key=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9:_-]{0,79}$/i.test(x);
const ver=x=>Number.isSafeInteger(x)&&x>=1;
const unknown=()=>({known:false,bays:[]});
function index(rows,name){
 if(!Array.isArray(rows))return null;
 const map=new Map;
 for(const r of rows){const id=r?.[name];if(!key(id)||map.has(id))return null;map.set(id,r)}
 return map
}
export function publicBays({worldRevision,source,marker,parking,registry,inventory}={}){
 if(!ver(worldRevision)||source!=='official-parking-occupancy-v1'||
    marker?.complete!==true||marker?.revision!==worldRevision||!key(marker.scope))return unknown();
 const bayRows=index(inventory,'bayId'),parked=index(parking,'bayId'),cars=index(registry,'vehicleId');
 if(!bayRows||!parked||!cars)return unknown();
 const visible=new Map,seenVehicles=new Set;
 for(const [id,bay] of bayRows){
  if(bay.scope!==marker.scope||bay.access!=='public'||bay.active!==true)return unknown();
  visible.set(id,false)
 }
 for(const [id,entry] of parked){
  const car=cars.get(entry.vehicleId);
  if(!visible.has(id)||entry.status!=='parked'||!ver(entry.committedRevision)||
     entry.committedRevision>worldRevision||seenVehicles.has(entry.vehicleId)||
     !car||car.lifecycle!=='in-service')return unknown();
  seenVehicles.add(entry.vehicleId);visible.set(id,true);
 }
 // Once physically parked, expired leases or insurance do not imply that
 // the bay is empty. Only an authoritative release/removal clears the event.
 return {known:true,bays:[...visible].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([bayId,occupied])=>({bayId,occupied}))}
}
