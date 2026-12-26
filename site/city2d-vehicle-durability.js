// Pure vehicle durability. Callers persist the returned record; this module
// never reads saves, clocks or the live driving loop.
export const VEHICLE_DURABILITY_MAX=100;
export const VEHICLE_CONDITION=Object.freeze({
 intact:'intact',
 damaged:'damaged',
 brokenDown:'broken-down'
});

const finite=n=>typeof n==='number'&&Number.isFinite(n);
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));

export function vehicleConditionTier(durability){
 const value=finite(durability)?clamp(durability,0,VEHICLE_DURABILITY_MAX):VEHICLE_DURABILITY_MAX;
 if(value<=0)return VEHICLE_CONDITION.brokenDown;
 if(value<70)return VEHICLE_CONDITION.damaged;
 return VEHICLE_CONDITION.intact;
}

export function normalizeVehicleDurability(record={}){
 const source=record&&typeof record==='object'?record:{};
 const max=finite(source.maxDurability)&&source.maxDurability>0?source.maxDurability:VEHICLE_DURABILITY_MAX;
 let durability;
 if(finite(source.durability))durability=source.durability;
 else if(finite(source.condition))durability=source.condition;
 else durability=max;
 durability=clamp(durability,0,max);
 return {...source,durability,maxDurability:max,conditionTier:vehicleConditionTier(durability*(VEHICLE_DURABILITY_MAX/max))};
}

export function collisionDurabilityLoss(impactSpeed,severity=1){
 const speed=finite(impactSpeed)?Math.max(0,impactSpeed):0;
 const scale=finite(severity)?clamp(severity,0,4):1;
 if(speed<=0||scale<=0)return 0;
 // Light scrapes stay cheap; loss still rises with every faster impact.
 return Math.min(VEHICLE_DURABILITY_MAX,speed*0.18*scale+Math.max(0,speed-40)*0.22*scale);
}

export function armoredVehicleProfile(kind){
 const table={
  'pt91-twardy':{maxDurability:420,collisionScale:.22},
  'leopard-2pl':{maxDurability:460,collisionScale:.2},
  'pl-01':{maxDurability:360,collisionScale:.24},
  'armored-suv':{maxDurability:160,collisionScale:.62},
  'tactical-apc':{maxDurability:220,collisionScale:.48},
  'armored-truck':{maxDurability:190,collisionScale:.55},
  v_pt91twardy:{maxDurability:420,collisionScale:.22},
  v_leopard2pl:{maxDurability:460,collisionScale:.2},
  v_pl01:{maxDurability:360,collisionScale:.24},
  v_armoredsuv:{maxDurability:160,collisionScale:.62},
  v_tacticalapc:{maxDurability:220,collisionScale:.48},
  v_armoredtruck:{maxDurability:190,collisionScale:.55}
 };
 return table[kind]||{maxDurability:VEHICLE_DURABILITY_MAX,collisionScale:1};
}
export function reduceArmoredVehicleDurability(record,impact={}){
 const profile=armoredVehicleProfile(record?.kind||record?.model);
 const current=normalizeVehicleDurability({...record,maxDurability:record?.maxDurability||profile.maxDurability});
 const speed=typeof impact?.speed==='number'?impact.speed:typeof impact==='number'?impact:0;
 const severity=(typeof impact?.severity==='number'?impact.severity:1)*profile.collisionScale;
 return reduceVehicleDurability(current,{speed,severity});
}

export function reduceVehicleDurability(record,impact={}){
 const current=normalizeVehicleDurability(record);
 const speed=finite(impact?.speed)?impact.speed:finite(impact)?impact:0;
 const severity=finite(impact?.severity)?impact.severity:1;
 const loss=collisionDurabilityLoss(speed,severity);
 const durability=clamp(current.durability-loss,0,current.maxDurability);
 return {...current,durability,conditionTier:vehicleConditionTier(durability*(VEHICLE_DURABILITY_MAX/current.maxDurability)),loss};
}
