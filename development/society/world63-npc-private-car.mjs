// Read-only adapter. All row sets must come from the same verified official
// server snapshot; browser positions, traffic models and household hints do not qualify.
const key=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,100}$/.test(x);
const int=x=>Number.isSafeInteger(x)&&x>=0;
const eligible=(r,now)=>r?.validFrom<=now&&r?.validUntil>now&&int(r.validFrom)&&int(r.validUntil);
function unique(rows,predicate){
 if(!Array.isArray(rows))return null;
 const found=rows.filter(predicate);
 return found.length===1?found[0]:null
}
export function npcPrivateCarAtDeparture(snapshot,cid,now){
 if(snapshot?.authority!=='world63-npc-vehicle-registry-v1'||!key(cid)||!int(now)||snapshot.worldMs!==now)return null;
 const npc=unique(snapshot.actors,r=>r?.cid===cid);
 if(npc?.kind!=='npc'||npc.status!=='active'||!key(npc.licenseClass)||!key(npc.householdId)||!int(npc.city)||npc.city>=63)return null;
 const membership=unique(snapshot.memberships,r=>r?.cid===cid&&r.householdId===npc.householdId&&eligible(r,now));
 if(membership?.canDrive!==true)return null;
 const grant=unique(snapshot.driverGrants,r=>r?.cid===cid&&r.householdId===npc.householdId&&eligible(r,now));
 if(!key(grant?.vehicleId))return null;
 const title=unique(snapshot.titles,r=>r?.vehicleId===grant.vehicleId);
 if(title?.ownerType!=='household'||title.ownerId!==npc.householdId||title.status!=='registered'||title.city!==npc.city||
    title.licenseClass!==npc.licenseClass||!key(title.model)||!int(title.insuredUntil)||title.insuredUntil<=now)return null;
 const parking=unique(snapshot.parking,r=>r?.vehicleId===grant.vehicleId);
 if(parking?.state!=='parked'||!key(parking.bayId)||parking.city!==npc.city)return null;
 const right=unique(snapshot.parkingRights,r=>r?.bayId===parking.bayId&&eligible(r,now));
 if(right?.householdId!==npc.householdId||right.city!==npc.city||
    snapshot.parking.some(r=>r?.bayId===parking.bayId&&r.vehicleId!==parking.vehicleId&&r.state==='parked'))return null;
 return {vehicleId:title.vehicleId,model:title.model,city:title.city,bayId:parking.bayId};
}
