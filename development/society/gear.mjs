import {gearCatalog,emptyGearSave,readGearSave,armorPiecesFromGear} from '../../site/city2d-gear-catalog.js';
import {nearMarket} from '../../site/city2d-armory.js';

export function ensureGear(armory){
 armory.gear=readGearSave(armory);
 return armory.gear;
}

export function applyGearArmor(person){
 const pieces=armorPiecesFromGear(person?.armory);
 if(!Object.keys(pieces).length)return person;
 person.vitals??={natural:30};
 person.vitals.armor={...(person.vitals.armor||{}),...pieces};
 return person;
}

export function gearAction(s,p,command,spot,check){
 const a=p.armory,gear=ensureGear(a),{op}=command;
 const id=command.gear,spec=gearCatalog[id];
 if(op==='gearBuy'||op==='gearAssemble'){
  check(spec&&!spec.ownerOnly,'请选择可获得的装备');
  check(!gear.owned[id],'已经持有该装备');
  if(op==='gearBuy'){
   check(nearMarket(spot),'请到银杏路家门口的地下交易点');
   gear.owned[id]=true;
   if(spec.charges)gear.charges[id]=spec.charges;
   if(spec.armor)gear.durability[id]=spec.armor.durability;
   return [-spec.cost,'已购入'+spec.name];
  }
  check(a.parts>=spec.parts,'通用零件不足');
  a.parts-=spec.parts;
  gear.owned[id]=true;
  if(spec.charges)gear.charges[id]=spec.charges;
  if(spec.armor)gear.durability[id]=spec.armor.durability;
  return [0,'已装配'+spec.name];
 }
 check(spec&&gear.owned[id],'未持有该装备');
 if(op==='gearEquip'){
  check(!spec.ownerOnly,'超级跑仍按原有站长装备流程使用');
  if(spec.slot==='consumable'){
   gear.equipped.consumable=id;
   return [0,'已准备'+spec.name];
  }
  gear.equipped[spec.slot]=id;
  applyGearArmor(p);
  return [0,'已装备'+spec.name];
 }
 if(op==='gearStow'){
  for(const [slot,worn] of Object.entries(gear.equipped))if(worn===id)delete gear.equipped[slot];
  applyGearArmor(p);
  return [0,'已卸下'+spec.name];
 }
 if(op==='gearUse'){
  check(spec.slot==='consumable','该装备不能直接使用');
  const left=gear.charges[id]??spec.charges??1;
  check(left>0,'次数已用完');
  gear.charges[id]=left-1;
  if(spec.effect==='heal'){
   p.health=Math.min(100,(p.health??100)+spec.heal);
   return [0,'已使用急救包，生命恢复'];
  }
  if(spec.effect==='stamina'){
   p.energy=Math.min(100,(p.energy??70)+spec.stamina);
   p.fitness=Math.min(100,(p.fitness??50)+4);
   return [0,'已使用肾上腺素'];
  }
  if(spec.effect==='repair'){
   const ride=p.vehicle||p.car;
   if(ride&&typeof ride==='object')ride.condition=Math.min(100,(ride.condition??70)+spec.repair);
   p.vehicleRepair=(p.vehicleRepair||0)+spec.repair;
   return [0,'已使用载具维修包'];
  }
 }
 check(false,'未知装备操作');
}

export const gearOps=new Set(['gearBuy','gearAssemble','gearEquip','gearStow','gearUse']);
export {emptyGearSave,readGearSave};
