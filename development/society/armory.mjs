import {commitField,publicSurface,stopThrow} from './world63-armory-field.mjs';
import {_xileG10PoliceProjectionV2} from './world63-g10-police-reference-display.mjs';
import {recordCooperation} from './testimony.mjs';
import {observeCase,statute} from './statutes.mjs';
import {clearWantedIfImmune,confinementAction,freshArmory,hasWantedImmunity,reportHealthIncident,takeIntoCustody} from './armory-law.mjs';
import {combatSnapshot,ensurePoliceUnits,notePoliceAssault} from './police-combat.mjs';
import {combatantFor} from './armory-impact.mjs';
import {contrabandAction,contrabandOps} from './contraband.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {noteArmoryTheft,noteArmoryWitnesses,resolveArmoryImpact,stationExit} from './armory-impact.mjs';
import {models,finishes,nearMarket,officerAt,seconds,nearestPoliceDistance,SURRENDER_RANGE} from '../../site/city2d-armory.js';
import {catalogItem,weaponClassOf,ammoTypeOf,WANTED_IMMUNITY_ID,armorTiers} from '../../site/city2d-gear-catalog.js';
import {equipWorld63Armor,unequipWorld63Armor,grantCatalogLoadout,reconcileLauncher,reloadWorld63Magazine,resolveWorld63Throw,useWorld63Consumable,applyWorld63CombatHit} from './world63-combat.mjs';
import {magazineSize} from '../../site/city2d-combat-controls.js';
import {sanitizeHandheldVehicles,mountedCannonState} from '../../site/city2d-combat-vehicles.js';

const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const FIRE_SPAM_MS=80;
function combatActionReady(a,s){
 const lastWall=Number(a?.lastShotAt)||0;
 const lastWorld=Number(a?.lastShotWorld);
 const wallGap=lastWall>0?Date.now()-lastWall:Infinity;
 const worldJumped=Number.isFinite(lastWorld)&&s.now-lastWorld>=seconds;
 // Live shots follow real time so a quantized world clock cannot reject Negev
 // or pistol fire. Unit tests that jump a full game second still count.
 if(wallGap<FIRE_SPAM_MS&&!worldJumped)return false;
 return true;
}
function markCombatAction(a,s,delaySeconds){
 a.lastShotAt=Date.now();
 a.lastShotWorld=s.now;
 a.nextShot=s.now+seconds*(Number(delaySeconds)||.42);
}
export function armoryView(s){
 const npcCombat={};
 (s.npcs||[]).forEach((n,i)=>{
  if(!n)return;
  if((n.health??100)<100||n.combatInjuredAt||n.combatKnockdown||(n.vitals?.natural??30)<30)
   npcCombat['civic-'+i]=combatSnapshot(n);
 });
 for(const [id,n] of Object.entries(s.streetCombat||{})){
  if((n.health??100)<100||n.combatInjuredAt||n.combatKnockdown)npcCombat[id]=combatSnapshot(n);
 }
 const policeUnits=[];
 for(const [owner,p] of Object.entries(s.people||{})){
  const c=p?.armory?.case;
  if(!c||inCustody(c)||!_xileG10PoliceProjectionV2.room(c.room))continue;
  const stars=Math.max(0,Math.min(5,Number(c.level)||0));
  for(const [slot,unit] of _xileG10PoliceProjectionV2.list(c.units).entries()){
   const projected=_xileG10PoliceProjectionV2.publicUnit(unit,owner,slot,c,stars,combatSnapshot);if(projected)policeUnits.push(projected);
  }
  if(c.leadOfficer){const projected=_xileG10PoliceProjectionV2.publicUnit(c.leadOfficer,owner,null,c,stars,combatSnapshot);if(projected)policeUnits.push(projected)}
  if(_xileG10PoliceProjectionV2.pose(c.cruiser))policeUnits.push({id:'cruiser',x:c.cruiser.x,y:c.cruiser.y,cruiser:true,siren:true,room:c.room});
 }
 return {npcPolicing:s.npcs.flatMap(n=>{
  const c=n.armory?.case;
  return c&&!inCustody(c)?[{room:c.room,origin:c.origin,target:c.target,arrival:c.arrival}]:[];
 }).slice(0,18),armoryWitnesses:s.armoryWitnesses||{},armoryDrops:(s.armoryDrops||[]).filter(d=>d.expires>s.now),
  combatSurface:publicSurface(s),armorySignals:(s.armorySignals||[]).filter(e=>e.at+6*seconds>s.now),npcCombat,policeUnits};
}
function signal(s,spot,kind,extra={}){
 const key='armory-'+(s.armorySequence=(s.armorySequence||0)+1);
 const signals=s.armorySignals=(s.armorySignals||[]).filter(e=>e.at+6*seconds>s.now).slice(-47);
 const event={key,kind,room:spot.room,x:spot.x,y:spot.y,at:s.now,...extra};
 commitField(s,spot,event);
 signals.push(event);
 return key;
}
export function armoryAction(s,p,command,spot,check,peers,personFor,actor,clock=null){
 const {op,model}=command;
 if(op==='release'&&!p.armory?.case){
  // The authoritative world pulse may have ended this actor's confinement
  // just before dispatching the same request. Acknowledge only the exact
  // automatic release record emitted at this world head by armory-law.
  // Same-request retries at a later head use the normal server receipt.
  const last=p.armory?.records?.[0];
  const finished=Number.isSafeInteger(s.now)&&s.now>=0&&last?.at===s.now&&(
   last.classification==='行政处置'&&last.label==='行政拘留期满，自动离所'||
   last.classification==='刑事判决'&&last.label==='刑期届满，自动离所');
  check(typeof actor==='string'&&s.people?.[actor]===p&&finished&&
   p.deceased!==true&&p.lifeStatus!=='deceased'&&p.incident?.stage!=='dead','没有可确认的本次到期离所记录');
  return [0,'期限已满，已自动办理离所'];
 }
 const a=p.armory??=freshArmory();
 sanitizeHandheldVehicles(a);
 if(command.mounted===true&&(op==='fire'||op==='reload')){
  const cannon=mountedCannonState(a,model);
  check(cannon,'请先领取对应主炮车辆');
  check(spot?.room==='street'&&spot.vehicle===1&&spot.driverStyle===cannon.spec.garageStyle&&
    !p.tram&&!p.flight&&!p.railJourney,'请先驾驶对应车辆，等位置同步后再操作主炮');
  check(cannon.record.durability>0,'载具已损坏，请先维修');
 }
 if(spot)a.lastSpot={room:spot.room,x:spot.x,y:spot.y,alias:spot.alias,at:s.now};
 if(a.case&&!inCustody(a.case)){
  a.case.lastSeen=s.now;
  ensurePoliceUnits(s,p,actor,spot);
 }
 const item=Object.hasOwn(models,model)?a.items[model]:null;
 const spec=Object.hasOwn(models,model)?models[model]:null;
 const police=a.case;
 if(inCustody(police))return confinementAction(s,p,command,spot,check,stationExit,clock);
 if(op==='streetCrime'){
  const kind=command.kind==='carjack'?'carjack':command.kind==='shooting'?'shooting':'robbery';
  const immune=hasWantedImmunity(p);
  if(kind==='robbery'){
   const amount=Math.max(20,Math.min(180,Number(command.amount)||20));
   if(command.success!==false)p.streetLoot=(p.streetLoot||0)+amount;
  }
  if(!immune){
   if(kind==='shooting'){
    reportHealthIncident(s,p,spot,{law:'assault',label:'枪击警员',loss:13,level:3,criminal:true});
    notePoliceAssault(s,p,actor,spot);
   }else{
    reportHealthIncident(s,p,spot,{law:'theft',label:kind==='carjack'?'抢夺车辆':'抢劫路人',loss:kind==='carjack'?12:8,level:kind==='carjack'?2:1});
    ensurePoliceUnits(s,p,actor,spot);
   }
  }else clearWantedIfImmune(p);
  return [0,command.message|| (kind==='carjack'?'已抢到车辆':kind==='shooting'?'警员遭到枪击，正在还击':'抢劫完成')];
 }
 if(op==='police'||op==='surrender'){
  check(police&&spot?.room===police.room&&s.now>=police.arrival,'警员还未到场');
  const officer=officerAt(police,s.now);
  const range=nearestPoliceDistance(police,s.now,spot,[police.leadOfficer,...(police.units||[])]);
  if(op==='surrender'){
   check(range<=SURRENDER_RANGE,'请走到警员附近');
   const message=takeIntoCustody(s,p);
   recordCooperation(s,actor,spot,peers);
   return [0,message];
  }
  police.stage='pursuit';
  police.origin=officer;
  police.chaseFrom={x:officer.x,y:officer.y};
  police.chaseAt=s.now;
  police.arrival=s.now;
  police.target={x:spot.x,y:spot.y};
  police.lastSeen=s.now;
  ensurePoliceUnits(s,p,actor,spot);
  return [0,'民警正在追赶'];
 }
 if(op==='stow'||op==='unequip'){
  if(model===WANTED_IMMUNITY_ID||(!model&&a.gear?.worn?.immunity===WANTED_IMMUNITY_ID&&!a.selected)){
   if(a.gear?.worn?.immunity===WANTED_IMMUNITY_ID){
    delete a.gear.worn.immunity;
    return [0,'已卸下免通缉徽章'];
   }
  }
  if(model&&(armorTiers[model]||model==='riotshield'||model==='head'||model==='torso'||model==='shield')){
   const worn=unequipWorld63Armor(p,model);
   check(worn.ok,'当前没有穿戴该护甲');
   p.vitals=worn.actor.vitals;
   return [0,'已卸下护甲'];
  }
  a.selected=null;return [0,'已卸下武器'];
 }
 if(op==='issue'){
  const pending=catalogItem(model);
  if(pending&&['firearm','melee','throwable'].includes(pending.kind)){
   const held=!!a.items?.[model];
   const seized=Array.isArray(a.confiscated)&&a.confiscated.includes(model)
    ||Array.isArray(a.case?.seized)&&a.case.seized.includes(model);
   check(!seized,'该武器已被扣押，暂不可免费重新领取');
  }
  const granted=grantCatalogLoadout(a,model);
  check(granted.ok,'未知装备');
  if(granted.item.kind==='armor'||granted.item.id==='riotshield'){
   const worn=equipWorld63Armor(p,model);
   check(worn.ok,'无法穿戴该护甲');
   p.vitals=worn.actor.vitals;
   return [0,'已穿戴'+granted.item.name+'，耐久已计入护盾'];
  }
  if(granted.item.kind==='consumable'){
   a.gear??={owned:{},worn:{}};
   a.gear.owned[model]=(a.gear.owned[model]||0)+1;
   return [0,'已领取'+granted.item.name];
  }
  if(granted.item.kind==='ammo'){
   return [0,'已领取'+granted.item.name+' ×'+granted.item.pack];
  }
  if(granted.item.kind==='immunity'||granted.item.id===WANTED_IMMUNITY_ID){
   a.gear??={owned:{},worn:{}};
   a.gear.owned[model]=1;
   if(a.gear.worn.immunity===model){
    delete a.gear.worn.immunity;
    return [0,'已卸下'+granted.item.name];
   }
   a.gear.worn.immunity=model;
   clearWantedIfImmune(p);
   return [0,'已装备'+granted.item.name+'，射击与爆炸不再触发通缉'];
  }
  if(granted.item.kind==='vehicle'){
   a.selected=a.selected===model?null:a.selected;
   if(a.items?.[model])delete a.items[model];
   return [0,(granted.existing?'已拥有':'已领取')+granted.item.name+'，请前往停靠点取车'+(granted.item.cannon?'。请在弹药栏单独领取'+granted.item.ammo+'，驾驶时装填':'')];
  }
  if(['optic','recon','stealth','mobility','support','legacy-mobility'].includes(granted.item.kind)){
   a.gear??={owned:{},worn:{}};
   a.gear.worn[granted.item.kind]=model;
   return [0,'已装备'+granted.item.name];
  }
  a.selected=model;
  signal(s,spot||{room:'street',x:0,y:0},'armed',{model});
  return [0,'已装备'+granted.item.name+(granted.item.ammo?' · '+granted.item.ammo:'')];
 }
 if(op==='reload'){
  const reloadModel=command.mounted===true?model:a.selected;
  if(command.mounted!==true)check(!catalogItem(model)?.cannon&&!catalogItem(reloadModel)?.cannon,'请先驾驶对应车辆');
  const loaded=reloadWorld63Magazine(a,reloadModel);
  check(loaded.ok,loaded.reason==='no-ammo'?(loaded.ammoType||'弹药')+'不足':'无法装填');
  return [0,'已装填'+(loaded.ammoType||'弹药')+' '+loaded.item.rounds+' · 剩余 '+(loaded.ammoType||'弹药')+' '+loaded.ammo];
 }
 if(op==='throw'){
  check(spot&&!p.tram,'请在步行位置同步后再操作');
  const held=a.items[a.selected];
  check(held&&catalogItem(held.model)?.kind==='throwable','请先装备投掷物');
  check(combatActionReady(a,s),'请等发射动作结束');
  const fitness=p.fitness??p.physique??50;
  const landing=stopThrow(spot,resolveWorld63Throw({
   from:{x:spot.x,y:spot.y},crosshair:{x:spot.x+(command.dx||0),y:spot.y+(command.dy||0)},
   fitness,seed:(command.seed||a.selected)+':'+s.now,model:held.model
  }));
  markCombatAction(a,s,catalogItem(held.model)?.delay||1);
  a.lastShot=signal(s,spot,'throw',{dx:landing.x-spot.x,dy:landing.y-spot.y,item:held,source:spot.alias,
   landing,explosive:landing.explosive,buildingsIntact:true});
  s.combatBlasts=(s.combatBlasts||[]).filter(b=>b.at+6*seconds>s.now).slice(-11);
  s.combatBlasts.push({x:landing.x,y:landing.y,room:spot.room,at:s.now,buildingsIntact:true,model:held.model,kind:landing.kind});
  if(landing.explosive||landing.kind==='incendiary'||landing.kind==='flashbang'){
   const blastWeapon=landing.kind==='flashbang'?'flashbang':landing.kind==='incendiary'?'incendiary':'explosive';
   for(const peer of peers){
    if(Math.hypot(peer.x-landing.x,peer.y-landing.y)>54)continue;
    const person=personFor(peer.actor);
    const hit=applyWorld63CombatHit(person,{weapon:blastWeapon,location:'torso',at:s.now},p);
    if(hit.applied){person.health=hit.actor.health;person.vitals=hit.actor.vitals;if(hit.actor.combatKnockdown)person.combatKnockdown=hit.actor.combatKnockdown}
   }
   const nearby=resolveArmoryImpact(s,{...spot,x:landing.x,y:landing.y},0.01,0.01,18,peers,personFor,{
    weapon:blastWeapon,model:held.model,location:'torso',attacker:p
   });
   for(const npc of nearby.people||[]){
    if(Math.hypot(npc.x-landing.x,npc.y-landing.y)>54)continue;
    const citizen=combatantFor(s,npc.id);
    const hit=applyWorld63CombatHit(citizen,{weapon:blastWeapon,location:'torso',at:s.now},p);
    if(hit.applied){citizen.health=hit.actor.health;citizen.vitals=hit.actor.vitals;if(hit.actor.combatKnockdown)citizen.combatKnockdown=hit.actor.combatKnockdown}
   }
  }
  a.gear??={owned:{},worn:{}};
  a.gear.owned[held.model]=Math.max(0,(a.gear.owned[held.model]||1)-1);
  if(a.gear.owned[held.model]<=0){
   delete a.items[held.model];
   if(a.selected===held.model)a.selected=null;
  }
  reportHealthIncident(s,p,spot,{law:'discharge',label:'公共区域投掷'+catalogItem(held.model).name,criminal:true,loss:8,level:2,evidence:a.lastShot});
  return [0,'已投掷'+catalogItem(held.model).name];
 }
 if(op==='use'){
  const used=useWorld63Consumable(p,model);
  check(used.ok,'无法使用该物品');
  Object.assign(p,used.actor);
  if(a.gear?.owned?.[model])a.gear.owned[model]=Math.max(0,a.gear.owned[model]-1);
  return [0,'已使用'+used.item.name];
 }
 if(op==='strike'){
  check(spot&&!p.tram,'请在步行位置同步后再操作');
  check(combatActionReady(a,s),'请等发射动作结束');
  const weapon=weaponClassOf(model)||'fist';
  const shot=resolveArmoryImpact(s,spot,command.dx||12,command.dy||0,weapon==='fist'?12:18,peers,personFor,{
   weapon,model,location:command.location||'torso',attacker:p,frontal:command.frontal===true
  });
  markCombatAction(a,s,.42);
  a.lastShot=signal(s,spot,'shot',{dx:shot.dx,dy:shot.dy,hit:!!shot.impact,impact:shot.impact,item:{model:model||'fists'},source:spot.alias});
  return [0,shot.impact?.kind==='player'||shot.impact?.kind==='npc'?'近战命中':'已挥击'];
 }
 check(spot&&!p.tram,'请在步行位置同步后再操作');
 if(contrabandOps.has(op))return contrabandAction(s,p,a,command,spot,check);
 if(['buy','parts','steal'].includes(op))check(nearMarket(spot),'请到银杏路家门口的地下交易点');
 if(op==='parts'){
  check(a.parts<=8,'零件已满');
  a.parts+=2;
  return [-36,'购入 2 份通用零件'];
 }
 if(['buy','assemble','steal'].includes(op)){
  check(spec&&!item,'请选择尚未拥有的型号');
  if(op==='assemble'){
   check(a.parts>=spec.parts,'通用零件不足');a.parts-=spec.parts;
  }
  if(op==='steal'){
   check(!(a.cacheUntil>s.now),'储物箱已经被取空');
   a.cacheUntil=s.now+300*seconds;
   const label='未经许可从储物箱取走'+spec.name;
   const evidence=observeCase(s,actor,spot,'theft',label);
   if(statute(s,'theft').enabled){
    signal(s,spot,'theft');
    noteArmoryTheft(s,p,spot);
    reportHealthIncident(s,p,spot,{law:'theft',label,loss:9,level:1,evidence});
    s.legalEvents.at(-1).reported='npc';
   }
  }
  const launcher=catalogItem(model);
  a.items[model]={model,finish:0,trim:false,...(launcher?.class==='launcher'?{ammo:launcher.ammo,rounds:0}:{})};
  if(Array.isArray(a.confiscated))a.confiscated=a.confiscated.filter(id=>id!==model);
  return [op==='buy'?-spec.cost:0,'已获得'+spec.name];
 }
 if(op==='pick'){
  const drops=s.armoryDrops=(s.armoryDrops||[]).filter(d=>d.expires>s.now);
  const index=drops.findIndex(d=>d.key===command.key&&d.room===spot.room&&distance(d,spot)<=44);
  check(index>=0&&!a.items[drops[index].item.model],'道具已被拾取、离你太远或已持有');
  const [drop]=drops.splice(index,1);
  a.items[drop.item.model]=drop.item;
  return [0,'已拾取'+models[drop.item.model].name];
 }
 if(!(op==='fire'&&command.mounted===true&&catalogItem(model)?.cannon))check(item,'未持有该道具');
 if(op==='finish'){
  check(Number.isInteger(command.finish)&&finishes[command.finish],'无效的外观');
  if(command.trim===true&&!item.trim){check(a.parts>=1,'需要 1 份通用零件');a.parts--}
  item.finish=command.finish;
  item.trim=command.trim===true;
  return [0,'外观已更新'];
 }
 if(op==='equip'){
  check(item,'未持有该道具');
  check(catalogItem(model)?.kind!=='vehicle','载具不能拿在手里');
  a.selected=model;
  signal(s,spot,'armed',{model});
  return [0,'已装备'+spec.name];
 }
 if(op==='drop'){
  const drops=s.armoryDrops=(s.armoryDrops||[]).filter(d=>d.expires>s.now);
  check(drops.length<160,'地面物品过多');
  drops.push({room:spot.room,x:spot.x,y:spot.y,key:crypto.randomUUID(),item,expires:s.now+900*seconds});
  delete a.items[model];
  if(a.selected===model)a.selected=null;
  return [0,'已丢弃'+spec.name];
 }
 const mounted=command.mounted===true&&catalogItem(model)?.cannon;
 const cannon=mounted?mountedCannonState(a,model):null;
 if(mounted){
  check(cannon,'请先领取该主战坦克');
  check(spot,'请在载具位置同步后再发射主炮');
 }else{
  check(op==='fire'&&a.selected===model,'请先装备');
 }
 check(combatActionReady(a,s),'请等发射动作结束');
 const fireSpec=mounted?{range:cannon.spec.range,delay:cannon.spec.delay,impact:cannon.spec.impact,name:cannon.spec.name,ammo:cannon.spec.ammo}:spec;
 check(fireSpec,'请先装备');
 const {dx,dy}=command;
 const reach=Math.hypot(dx,dy);
 check(Number.isFinite(reach)&&reach<=Math.max(280,fireSpec.range||0)+0.001,'目标不在游戏互动范围');
 const ratio=Math.min(1,fireSpec.range/Math.max(1,reach));
 const held=mounted?cannon.record:a.items[model];
 if(catalogItem(model)?.explosive){
  reconcileLauncher(a,model);
  check(held?.model===model&&held.ammo===catalogItem(model).ammo&&Number.isSafeInteger(held.rounds)&&
    held.rounds>0&&held.rounds<=magazineSize(model),
   '尚未装填，请单独领取'+catalogItem(model).ammo+'并装填');
 }
 check(Number.isSafeInteger(held?.rounds)&&held.rounds>=0,'请先装填弹药');
 {
  if(held.rounds<=0){
   const loaded=reloadWorld63Magazine(a,model);
   check(loaded.ok,'子弹不足');
  }
  check(held.rounds>0,'子弹不足');
  held.rounds--;
 }
 const shot=resolveArmoryImpact(s,spot,dx*ratio,dy*ratio,fireSpec.impact,peers,personFor,{
  weapon:weaponClassOf(model)||'pistol',model,location:command.location||'torso',
  attacker:p,frontal:command.frontal===true,damage:catalogItem(model)?.class==='airgun'?8:undefined
 });
 markCombatAction(a,s,fireSpec.delay);
 a.lastShot=signal(s,spot,'shot',{dx:shot.dx,dy:shot.dy,hit:!!shot.impact,impact:shot.impact,item:held||{model},source:spot.alias,
  weapon:weaponClassOf(model),ammo:fireSpec.ammo||ammoTypeOf(model),explosive:!!catalogItem(model)?.explosive});
 if(catalogItem(model)?.explosive){
  s.combatBlasts=(s.combatBlasts||[]).filter(b=>b.at+6*seconds>s.now).slice(-11);
  s.combatBlasts.push({x:spot.x+shot.dx,y:spot.y+shot.dy,room:spot.room,at:s.now,buildingsIntact:true,model});
 }
 noteArmoryWitnesses(s,p,spot,shot.people,'shot');
 const struck=shot.impact?.kind;
 const aimedAtSomeone=struck==='player'||struck==='npc'||struck==='police'||!!shot.impact?.police;
 const assault=aimedAtSomeone||struck==='protected';
 if(shot.impact?.police)notePoliceAssault(s,p,actor,spot);
 reportHealthIncident(s,p,spot,{law:assault?'assault':'discharge',label:assault?(shot.impact?.down&&struck==='player'?'持枪致人重伤倒地':aimedAtSomeone?'持枪伤人':'持枪袭击未遂'):'公共区域发射'+fireSpec.name,
  criminal:assault,loss:assault?13:7,level:shot.impact?.police?3:assault?3:2,harm:shot.impact?.damage,
  severity:shot.impact?.down?6:assault?3:0,evidence:a.lastShot});
 if(p.armory?.case)p.armory.case.level=Math.min(5,Math.max(p.armory.case.level||1,shot.impact?.police?3:p.armory.case.level||1));
 const detail=aimedAtSomeone?'命中人物':struck==='protected'?'对方受到保护':shot.impact?.to?'命中地上物品':struck?'命中场景':'已发射';
 return [0,detail];
}
