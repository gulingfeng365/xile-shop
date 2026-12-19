// Playable combat controls: tap-to-aim, fire/throw, full-auto hold, reload,
// and physique-scaled throwable range/accuracy. Pure helpers stay testable.
import {catalogItem,weaponClassOf} from './city2d-gear-catalog.js';
import {models} from './city2d-armory.js';

const autoClasses=new Set(['rifle','smg','lmg']);
const combatKinds=new Set(['firearm','throwable']);

export function heldCombatItem(armory){
 const model=armory?.selected;
 if(!model)return null;
 return armory.items?.[model]||null;
}
export function combatSpec(model){
 return catalogItem(model)||models[model]||null;
}
export function isCombatHeld(armory){
 const item=heldCombatItem(armory);
 if(!item)return false;
 const spec=combatSpec(item.model);
 const kind=spec?.kind||(models[item.model]?'firearm':null);
 return combatKinds.has(kind)||!!models[item.model];
}
export function isThrowableHeld(armory){
 const item=heldCombatItem(armory);
 return catalogItem(item?.model)?.kind==='throwable';
}
export function isAutoFire(model){
 const cls=weaponClassOf(model)||catalogItem(model)?.class;
 return autoClasses.has(cls);
}
export function mapTapIntent(armory){
 return isCombatHeld(armory)?'aim':'walk';
}
export function magazineSize(model){
 const cls=weaponClassOf(model);
 if(cls==='lmg')return 60;
 if(cls==='shotgun')return 8;
 if(cls==='sniper'||cls==='launcher')return 5;
 if(cls==='pistol'||cls==='airgun')return 15;
 if(cls==='smg')return 30;
 return 30;
}
export function ammoLabel(model){
 const spec=catalogItem(model);
 if(spec?.kind==='throwable')return spec.name;
 if(spec?.ammo)return spec.ammo;
 return models[model]?'子弹':null;
}

// Higher physique: longer max throw and tighter landing. Lower physique:
// shorter reach (falls short toward max range) and wider scatter.
export function throwRangeByPhysique(fitness=50){
 const n=Math.max(0,Math.min(100,Number.isFinite(fitness)?fitness:50));
 return 42+n*1.28;
}
export function throwScatterByPhysique(fitness=50){
 const n=Math.max(0,Math.min(100,Number.isFinite(fitness)?fitness:50));
 return Math.max(2.2,20.4-n*0.168);
}
function hash01(seed){
 let h=2166136261;
 const text=String(seed??'throw');
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 return (h>>>0)/0x100000000;
}
export function resolveThrowLanding({from,crosshair,fitness=50,seed='throw'}={}){
 const origin=from||{x:0,y:0},aim=crosshair||origin;
 let dx=aim.x-origin.x,dy=aim.y-origin.y;
 const dist=Math.hypot(dx,dy),max=throwRangeByPhysique(fitness);
 const reach=Math.min(dist,max);
 const ratio=dist>0?reach/dist:0;
 const base={x:origin.x+dx*ratio,y:origin.y+dy*ratio};
 const scatter=throwScatterByPhysique(fitness);
 const angle=hash01(seed)*Math.PI*2,radius=hash01(seed+':r')*scatter;
 return {
  x:base.x+Math.cos(angle)*radius,
  y:base.y+Math.sin(angle)*radius,
  maxRange:max,scatter,fellShort:dist>max+0.001,reach,aim:{x:aim.x,y:aim.y}
 };
}
export function throwPreview(from,crosshair,fitness=50){
 const landing=resolveThrowLanding({from,crosshair,fitness,seed:'preview'});
 return {landing,ring:landing.scatter,maxRange:landing.maxRange,fellShort:landing.fellShort};
}
export function faceToward(from,aim){
 if(!from||!aim)return 0;
 return aim.x>=from.x?1:-1;
}
export function fireButtonState(armory){
 const item=heldCombatItem(armory);
 if(!item||!isCombatHeld(armory))return {visible:false};
 const throwable=isThrowableHeld(armory);
 const rounds=Number.isSafeInteger(item.rounds)?item.rounds:magazineSize(item.model);
 const reserve=Number.isSafeInteger(armory?.ammo)?armory.ammo:0;
 return {
  visible:true,
  label:throwable?'投掷':'射击',
  rounds:throwable?(armory?.gear?.owned?.[item.model]??1):rounds,
  reserve:throwable?0:reserve,
  ammo:ammoLabel(item.model),
  auto:!throwable&&isAutoFire(item.model),
  reload:!throwable
 };
}
