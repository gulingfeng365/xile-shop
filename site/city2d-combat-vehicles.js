// Armored vehicles and Polish tanks are garage vehicles, never handheld guns.
import {armoredVehicles,catalogItem} from './city2d-gear-catalog.js';
import {fleet} from './city2d-fleet.js';
import {magazineSize} from './city2d-combat-controls.js';

export const COMBAT_VEHICLE_IDS=Object.freeze(Object.keys(armoredVehicles));

export function combatVehicleFleetIndex(id){
 const style=catalogItem(id)?.garageStyle;
 if(!style)return -1;
 return fleet.findIndex(row=>row[4]===style);
}

export function ownedCombatVehicles(armory){
 const owned=armory?.gear?.owned||{};
 return COMBAT_VEHICLE_IDS.filter(id=>Number(owned[id]||0)>0);
}

export function sanitizeHandheldVehicles(armory){
 if(!armory||typeof armory!=='object')return armory;
 armory.items??={};
 for(const id of COMBAT_VEHICLE_IDS){
  if(armory.items[id])delete armory.items[id];
  if(armory.selected===id)armory.selected=null;
 }
 return armory;
}

export function grantCombatVehicle(armory,item){
 if(!armory||!item||item.kind!=='vehicle')return {ok:false,reason:'unknown-vehicle'};
 sanitizeHandheldVehicles(armory);
 armory.gear??={owned:{},worn:{}};
 armory.gear.owned[item.id]=1;
 armory.gear.vehicles??={};
 armory.gear.vehicles[item.id]={
  model:item.id,
  ammo:item.ammo||null,
  rounds:item.cannon?magazineSize(item.id):0,
  durability:item.maxDurability||100,
  maxDurability:item.maxDurability||100,
  fleetIndex:combatVehicleFleetIndex(item.id),
  garageStyle:item.garageStyle||null,
  cannon:!!item.cannon
 };
 return {ok:true,item,vehicle:armory.gear.vehicles[item.id]};
}

export function mountedCannonState(armory,vehicleId){
 const spec=catalogItem(vehicleId);
 if(!spec?.cannon||Number(armory?.gear?.owned?.[vehicleId]||0)<=0)return null;
 const record=armory?.gear?.vehicles?.[vehicleId]||grantCombatVehicle(armory,spec).vehicle;
 return {spec,record};
}
