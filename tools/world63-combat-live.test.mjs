import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,advance,view} from '../development/society/model.mjs';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {resolveWorld63Damage} from '../development/society/world63-damage-rules.mjs';
import {
 applyWorld63CombatHit,equipWorld63Armor,oldSaveCompatible,previewWorld63NpcHit,
 progressWorld63CombatRescue,recoverWorld63NpcCombatant,useWorld63Consumable
} from '../development/society/world63-combat.mjs';
import {participantsNear,resolveArmoryImpact} from '../development/society/armory-impact.mjs';
import {world63NpcCombatPolicy} from '../development/society/world63-life-policy.mjs';
import {
 catalogCategories,catalogItem,catalogOwnershipLabel,firearms,helmetProtectsOnlyHead,itemsByCategory,vestProtectsOnlyTorso,
 AMMO_9MM,AMMO_762x39,AMMO_PELLET,AMMO_125MM,AMMO_120MM,WANTED_IMMUNITY_ID,polishTanks,reserveAmmo
} from '../site/city2d-gear-catalog.js';
import {
 combatJoystickVisible,fireButtonState,fireJoystickIntent,fireJoystickZone,firePadGesture,isAutoFire,
 isCombatHeld,isHostileCombatTarget,isReleaseFire,mapTapIntent,resolveCombatAim,resolveThrowLanding,selectAutoTarget,
 throwRangeByPhysique,throwScatterByPhysique,FIRE_TRIGGER_RATIO
} from '../site/city2d-combat-controls.js';
import {catalogEquipmentCards,equippedSlots,ownedEquipmentCards} from '../site/city2d-equipment-panel.js';
import {combatVehicleFleetIndex} from '../site/city2d-combat-vehicles.js';
import {combatParkingKey} from '../site/city2d-combat-parking.js';
import {MUZZLE_FLASH_MS,TRACER_MS} from '../site/city2d-combat-fx.js';
import {heldWeaponScale} from '../site/city2d-weapon-art.js';
import {
 CASING_POOL_CAP,createCasingPool,createExplosionPool,explosionKeepsBuildingsIntact,muzzleFlashSpec
} from '../site/city2d-combat-fx.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {market,models,seconds} from '../site/city2d-armory.js';
import {armoredVehicleProfile,reduceArmoredVehicleDurability} from '../site/city2d-vehicle-durability.js';
import {readFile} from 'node:fs/promises';

const clock=3600000;
const place={...market,alias:'north'};
const command=(s,player,op,fields={},spot=place,peers=[])=>
 act(s,player,{type:'armory',op,model:'comet',...fields},null,spot,peers);

test('unarmored and armored live hits spend Shield before HP by location',()=>{
 const healthy={cid:'live-hero',health:100,fitness:50};
 const thigh=applyWorld63CombatHit(healthy,{weapon:'pistol',location:'thigh'});
 assert.equal(thigh.applied,true);
 assert.equal(thigh.actor.vitals.natural,0);
 assert.equal(thigh.actor.health,75);
 assert.equal(thigh.injury,'minor');
 const helmeted=equipWorld63Armor(healthy,'helmet-lv3');
 const head=applyWorld63CombatHit(helmeted.actor,{weapon:'pistol',location:'head'});
 assert.ok(head.absorbed.armor>0);
 assert.ok(head.actor.health>1);
 const vest=equipWorld63Armor(healthy,'vest-lv3');
 const torso=applyWorld63CombatHit(vest.actor,{weapon:'pistol',location:'torso'});
 const bareTorso=applyWorld63CombatHit(healthy,{weapon:'pistol',location:'torso'});
 assert.ok((torso.actor.health??0)>=(bareTorso.actor.health??0));
 const headOnVest=applyWorld63CombatHit(vest.actor,{weapon:'pistol',location:'head'});
 assert.equal(headOnVest.actor.health,1);
 assert.equal(helmetProtectsOnlyHead(),true);
 assert.equal(vestProtectsOnlyTorso(),true);
});

test('fist, explosive and firearm damage all route through Shield then HP',()=>{
 const healthy={cid:'mix',health:100,fitness:50};
 const fist=applyWorld63CombatHit(healthy,{weapon:'fist',location:'torso'},{fitness:80});
 assert.ok(fist.absorbed.natural>0);
 assert.equal(fist.actor.health,100);
 const gun=applyWorld63CombatHit(healthy,{weapon:'ak47',location:'torso'});
 assert.equal(gun.applied,true);
 assert.ok(gun.absorbed.natural>0);
 const boom=applyWorld63CombatHit({...healthy,vitals:{natural:0}},{weapon:'explosive',location:'torso'});
 assert.ok(boom.actor.health<100);
 assert.ok(boom.actor.health>=1);
});

test('medkit and shield plate restore HP and Shield; 0-HP floor stays non-lethal',()=>{
 const hurt={cid:'care',health:40,fitness:50,vitals:{natural:0}};
 const plated=useWorld63Consumable(hurt,'shieldplate');
 assert.equal(plated.ok,true);
 assert.ok(plated.actor.vitals.natural>0);
 const healed=useWorld63Consumable(hurt,'medkit');
 assert.equal(healed.actor.health,75);
 const down=applyWorld63CombatHit({cid:'down',health:8,vitals:{natural:0}},{weapon:'pistol',location:'head'});
 assert.equal(down.actor.health,1);
 assert.equal(down.actor.incident,undefined);
 assert.equal(down.actor.deceased,undefined);
 assert.ok(down.actor.combatKnockdown);
});

test('catalog has at least five real models per firearm class and old saves stay readable',()=>{
 for(const category of ['步枪','手枪','霰弹枪','冲锋枪','狙击枪','气枪','机枪']){
  assert.ok(itemsByCategory(category).length>=5,category);
 }
 assert.equal(catalogItem('ak47').name,'AK-47');
 assert.equal(catalogItem('ak47').ammo,AMMO_762x39);
 assert.equal(catalogItem('glock18').ammo,AMMO_9MM);
 assert.equal(catalogItem('crosman1377').ammo,AMMO_PELLET);
 assert.equal(catalogItem(WANTED_IMMUNITY_ID).name,'免通缉徽章');
 assert.equal(catalogItem('ammo-762x39').name,AMMO_762x39);
 assert.ok(catalogItem('超级跑')===null);
 assert.equal(catalogItem('superwalk').name,'超级跑');
 assert.ok(itemsByCategory('头盔').length===5);
 assert.ok(itemsByCategory('防弹衣').length===5);
 assert.ok(Object.keys(models).includes('comet'));
 assert.equal(oldSaveCompatible({cid:'legacy'}),true);
 assert.deepEqual(sceneCondition({cid:'legacy'},0).shield,{value:30,max:30});
 const s=create(clock);
 command(s,'a','issue',{model:'ak47'});
 assert.equal(view(s,'a').me.armory.selected,'ak47');
 command(s,'a','stow');
 assert.equal(view(s,'a').me.armory.selected,null);
 command(s,'a','issue',{model:'helmet-lv2'});
 assert.equal(s.people.a.vitals.armor.head.key,'helmet-lv2');
 command(s,'a','issue',{model:'vest-lv4'});
 assert.equal(s.people.a.vitals.armor.torso.key,'vest-lv4');
 assert.ok(sceneCondition(s.people.a,0).shield.max>30);
});

test('tap-on-map aims when holding a firearm or throwable and walks when unarmed',()=>{
 assert.equal(mapTapIntent(null),'walk');
 assert.equal(mapTapIntent({selected:null,items:{}}),'walk');
 assert.equal(mapTapIntent({selected:'ak47',items:{ak47:{model:'ak47'}}}),'aim');
 assert.equal(mapTapIntent({selected:'frag',items:{frag:{model:'frag'}}}),'aim');
 assert.equal(mapTapIntent({selected:'comet',items:{comet:{model:'comet'}}}),'aim');
 assert.equal(isAutoFire('ak47'),true);
 assert.equal(isAutoFire('m249'),true);
 assert.equal(isAutoFire('deagle'),false);
 const fire=fireButtonState({selected:'ak47',ammo:90,items:{ak47:{model:'ak47',rounds:30}}});
 assert.equal(fire.visible,true);
 assert.equal(fire.label,'射击');
 assert.equal(fire.ammo,AMMO_762x39);
 const thrown=fireButtonState({selected:'frag',items:{frag:{model:'frag'}},gear:{owned:{frag:1}}});
 assert.equal(thrown.label,'投掷');
});

test('firing consumes matching caliber ammo, and VFX pools keep casings capped without destroying buildings',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'glock18'});
 const before=s.people.owner.armory.items.glock18.rounds;
 command(s,'owner','fire',{dx:20,dy:0,model:'glock18'});
 assert.equal(s.people.owner.armory.items.glock18.rounds,before-1);
 assert.equal(s.people.owner.armory.items.glock18.ammo,AMMO_9MM);
 assert.equal(MUZZLE_FLASH_MS,200);
 assert.equal(TRACER_MS,230);
 assert.equal(combatParkingKey('pt91-twardy'),'combat:pt91-twardy');
 const flash=muzzleFlashSpec('rifle');
 const suppressed=muzzleFlashSpec('rifle',{suppressed:true});
 const air=muzzleFlashSpec('airgun');
 assert.ok(flash.core>air.core);
 assert.ok(suppressed.core<flash.core);
 const pool=createCasingPool();
 for(let i=0;i<CASING_POOL_CAP+6;i++)pool.spawn({x:0,y:0,dx:10,dy:0,key:'k'+i});
 assert.equal(pool.items.length,CASING_POOL_CAP);
 pool.step(0.2);
 assert.ok(pool.items[0].spin!==undefined);
 const buildings={hall:{id:'hall',intact:true,hp:100}};
 const blasts=createExplosionPool();
 blasts.spawn({x:10,y:10,radius:40});
 assert.equal(explosionKeepsBuildingsIntact(buildings,structuredClone(buildings)),true);
 command(s,'owner','issue',{model:'rpg7'});
 command(s,'owner','issue',{model:'ammo-rpg'});
 command(s,'owner','reload',{model:'rpg7'});
 const city=JSON.stringify(s.firms.map(f=>({name:f.name,open:f.open})));
 advance(s,s.now+seconds*2);
 command(s,'owner','fire',{dx:30,dy:10,model:'rpg7'});
 assert.equal(JSON.stringify(s.firms.map(f=>({name:f.name,open:f.open}))),city);
 assert.equal(s.combatBlasts.at(-1).buildingsIntact,true);
});

test('higher physique throws farther with tighter scatter than lower physique',()=>{
 assert.ok(throwRangeByPhysique(90)>throwRangeByPhysique(20));
 assert.ok(throwScatterByPhysique(90)<throwScatterByPhysique(20));
 const from={x:0,y:0},crosshair={x:200,y:0};
 const low=resolveThrowLanding({from,crosshair,fitness:15,seed:'same'});
 const high=resolveThrowLanding({from,crosshair,fitness:95,seed:'same'});
 assert.ok(high.maxRange>low.maxRange);
 assert.ok(high.scatter<low.scatter);
 assert.equal(low.fellShort,true);
});

test('shooting an NPC reduces Shield/HP into bloodless injury and 10 real seconds restore the same NPC',()=>{
 assert.equal(world63NpcCombatPolicy.recoverMs,500000);
 assert.equal(world63NpcCombatPolicy.recoverRealMs,10000);
 const s=create(clock);
 const indoor={room:'district-0-0:1',x:166,y:236,alias:'hall'};
 const npcNear=participantsNear(s,place).find(n=>/^civic-\d+$/.test(n.id)&&!n.child&&!n.nurse)
  ||participantsNear(s,indoor).find(n=>/^civic-\d+$/.test(n.id)&&!n.child&&!n.nurse);
 assert.ok(npcNear,'need a nearby civic NPC');
 const stand={room:npcNear.room||'street',x:npcNear.x-8,y:npcNear.y,alias:'hall'};
 const index=Number(npcNear.id.slice(6));
 const citizen=s.npcs[index];
 const identity={cid:citizen.cid,id:citizen.id??npcNear.id,generation:citizen.generation??1,fitness:50};
 citizen.health=100;
 citizen.fitness=50;
 citizen.vitals={natural:30};
 const beforeShield=sceneCondition(citizen,0).shield.value;
 const beforeHealth=citizen.health;
 command(s,'owner','issue',{model:'ak47'},stand);
 const dx=npcNear.x-stand.x,dy=npcNear.y-stand.y;
 command(s,'owner','fire',{dx,dy,model:'ak47',location:'thigh'},stand);
 const hit=s.armorySignals.at(-1).impact;
 assert.equal(hit.kind,'npc');
 assert.equal(hit.id,npcNear.id);
 assert.equal(hit.npcDamage,'applied');
 assert.equal(hit.feedback?.bloodless,true);
 assert.ok(['轻伤','重伤','倒地'].includes(hit.label),hit.label);
 assert.ok(citizen.health<beforeHealth||(citizen.vitals?.natural??30)<30);
 assert.ok(sceneCondition(citizen,s.now).shield.value<beforeShield||citizen.health<beforeHealth);
 assert.ok(['minor','major','requires-care'].includes(sceneCondition(citizen,s.now).injury));
 assert.equal(citizen.incident,undefined);
 assert.equal(citizen.deceased,undefined);
 assert.equal(citizen.lifeStatus,undefined);
 const injuredHealth=citizen.health,injuredShield=citizen.vitals.natural;
 assert.ok(injuredHealth>=1);
 const injuredAt=s.now;
 advance(s,injuredAt+world63NpcCombatPolicy.recoverMs-1);
 assert.equal(citizen.health,injuredHealth);
 assert.equal(citizen.vitals.natural,injuredShield);
 advance(s,injuredAt+world63NpcCombatPolicy.recoverMs);
 assert.equal(citizen.health,100);
 assert.equal(citizen.vitals.natural,sceneCondition({fitness:identity.fitness},0).shield.max);
 assert.equal(sceneCondition(citizen,s.now).injury,undefined);
 assert.equal(citizen.combatKnockdown,undefined);
 assert.equal(citizen.combatInjuredAt,undefined);
 assert.equal(citizen.cid,identity.cid);
 assert.equal(citizen.generation??1,identity.generation);
 assert.equal(s.npcs[index],citizen);
 assert.equal(s.npcs.length>index,true);
});

test('a downed NPC keeps identity and recovers full Shield and HP after 10 real seconds',()=>{
 const s=create(clock);
 const indoor={room:'district-0-0:1',x:166,y:236,alias:'hall'};
 const npcNear=participantsNear(s,place).find(n=>/^civic-\d+$/.test(n.id)&&!n.child&&!n.nurse)
  ||participantsNear(s,indoor).find(n=>/^civic-\d+$/.test(n.id)&&!n.child&&!n.nurse);
 assert.ok(npcNear,'need a nearby civic NPC');
 const stand={room:npcNear.room||'street',x:npcNear.x-8,y:npcNear.y,alias:'hall'};
 const index=Number(npcNear.id.slice(6));
 const citizen=s.npcs[index];
 const identity={cid:citizen.cid,generation:citizen.generation??1};
 citizen.health=100;
 citizen.fitness=50;
 citizen.vitals={natural:0};
 command(s,'owner','issue',{model:'awp'},stand);
 command(s,'owner','fire',{dx:npcNear.x-stand.x,dy:npcNear.y-stand.y,model:'awp',location:'head'},stand);
 const hit=s.armorySignals.at(-1).impact;
 assert.equal(hit.kind,'npc');
 assert.equal(hit.feedback?.bloodless,true);
 assert.equal(citizen.health,1);
 assert.ok(citizen.combatKnockdown);
 assert.equal(hit.down,true);
 assert.equal(citizen.incident,undefined);
 assert.equal(citizen.deceased,undefined);
 const downedAt=s.now;
 advance(s,downedAt+world63NpcCombatPolicy.recoverMs-1);
 assert.equal(citizen.health,1);
 advance(s,downedAt+world63NpcCombatPolicy.recoverMs);
 assert.equal(citizen.health,100);
 assert.equal(citizen.vitals.natural,30);
 assert.equal(citizen.combatKnockdown,undefined);
 assert.equal(citizen.cid,identity.cid);
 assert.equal(citizen.generation??1,identity.generation);
 assert.equal(s.npcs[index],citizen);
});

test('NPC recovery helper restores full bars without replacing identity',()=>{
 const npc={cid:'npc-keep',id:'npc-keep',generation:3,health:18,fitness:50,vitals:{natural:0},
  combatInjuredAt:1000,combatRecoverAt:1000+world63NpcCombatPolicy.recoverMs};
 const early=recoverWorld63NpcCombatant(npc,1000+world63NpcCombatPolicy.recoverMs-1);
 assert.equal(early.applied,false);
 const done=recoverWorld63NpcCombatant(npc,1000+world63NpcCombatPolicy.recoverMs);
 assert.equal(done.applied,true);
 assert.equal(done.actor.health,100);
 assert.equal(done.actor.cid,'npc-keep');
 assert.equal(done.actor.generation,3);
 assert.equal(done.condition.injury,undefined);
});

test('armored vehicles keep higher durability and collisions never rewrite building records',()=>{
 assert.ok(armoredVehicleProfile('armored-suv').maxDurability>100);
 const civilian=reduceArmoredVehicleDurability({durability:100},{speed:40});
 const apc=reduceArmoredVehicleDurability({kind:'tactical-apc',durability:220,maxDurability:220},{speed:40});
 assert.ok(apc.durability>civilian.durability-5);
 const buildings={tower:{floors:8}};
 assert.equal(explosionKeepsBuildingsIntact(buildings,{tower:{floors:8}}),true);
});

test('Polish tanks lead 装甲车辆 with distinct cannon ammo and non-building explosions',()=>{
 const listed=itemsByCategory('装甲车辆').map(item=>item.id);
 assert.deepEqual(listed.slice(0,3),['pt91-twardy','leopard-2pl','pl-01']);
 const tanks=polishTanks();
 assert.equal(tanks.length,3);
 assert.equal(catalogItem('pt91-twardy').name,'PT-91 Twardy');
 assert.equal(catalogItem('leopard-2pl').name,'Leopard 2PL');
 assert.equal(catalogItem('pl-01').name,'PL-01');
 assert.equal(catalogItem('pt91-twardy').ammo,AMMO_125MM);
 assert.equal(catalogItem('leopard-2pl').ammo,AMMO_120MM);
 assert.equal(catalogItem('pl-01').ammo,AMMO_120MM);
 assert.notEqual(catalogItem('pt91-twardy').ammo,catalogItem('leopard-2pl').ammo);
 assert.equal(armoredVehicleProfile('pt91-twardy').maxDurability,420);
 assert.equal(armoredVehicleProfile('leopard-2pl').maxDurability,460);
 assert.equal(armoredVehicleProfile('pl-01').maxDurability,360);
 assert.ok(armoredVehicleProfile('pt91-twardy').collisionScale<=.22);
 const s=create(clock);
 const city=JSON.stringify(s.firms.map(f=>({name:f.name,open:f.open})));
 command(s,'owner','issue',{model:'pt91-twardy'});
 assert.equal(s.people.owner.armory.selected,null);
 assert.equal(s.people.owner.armory.items['pt91-twardy'],undefined);
 assert.equal(s.people.owner.armory.gear.owned['pt91-twardy'],1);
 assert.equal(s.people.owner.armory.gear.vehicles['pt91-twardy'].ammo,AMMO_125MM);
 assert.equal(isCombatHeld(s.people.owner.armory),false);
 advance(s,s.now+seconds*2);
 const driver={...place,room:'street',vehicle:1,driverStyle:'v-pt91twardy'};
 command(s,'owner','issue',{model:'ammo-125mm'});
 command(s,'owner','reload',{model:'pt91-twardy',mounted:true},driver);
 command(s,'owner','fire',{dx:40,dy:0,model:'pt91-twardy',mounted:true},driver);
 assert.equal(JSON.stringify(s.firms.map(f=>({name:f.name,open:f.open}))),city);
 assert.equal(s.combatBlasts.at(-1).buildingsIntact,true);
 assert.equal(s.combatBlasts.at(-1).model,'pt91-twardy');
});

test('wanted-immunity badge suppresses combat wanted status until unequipped',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'glock18'});
 command(s,'owner','fire',{dx:20,dy:0,model:'glock18'});
 assert.ok(s.people.owner.armory.case);
 assert.ok(s.people.owner.armory.case.level>=2);
 command(s,'owner','issue',{model:WANTED_IMMUNITY_ID});
 assert.equal(s.people.owner.armory.gear.worn.immunity,WANTED_IMMUNITY_ID);
 assert.equal(s.people.owner.armory.case,undefined);
 command(s,'owner','equip',{model:'glock18'});
 advance(s,s.now+seconds);
 command(s,'owner','fire',{dx:18,dy:0,model:'glock18'});
 assert.equal(s.people.owner.armory.case,undefined);
 command(s,'owner','issue',{model:'frag'});
 advance(s,s.now+seconds);
 command(s,'owner','throw',{model:'frag',dx:24,dy:0,seed:'immune-frag'});
 assert.equal(s.people.owner.armory.case,undefined);
 command(s,'owner','issue',{model:WANTED_IMMUNITY_ID});
 assert.equal(s.people.owner.armory.gear.worn.immunity,undefined);
 command(s,'owner','equip',{model:'glock18'});
 advance(s,s.now+seconds*2);
 command(s,'owner','fire',{dx:16,dy:0,model:'glock18'});
 assert.ok(s.people.owner.armory.case);
 assert.ok(s.people.owner.armory.case.level>=2);
});

test('AK-47 consumes only 7.62×39mm and rejects 9mm or 12-gauge reloads',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'ak47'});
 const armory=s.people.owner.armory;
 assert.equal(armory.items.ak47.ammo,AMMO_762x39);
 const before=reserveAmmo(armory,AMMO_762x39);
 armory.items.ak47.rounds=0;
 armory.ammoByType={[AMMO_9MM]:90,'12号霰弹':90};
 assert.equal(reserveAmmo(armory,AMMO_762x39),0);
 assert.throws(()=>command(s,'owner','reload',{model:'ak47'}),/不足|无法装填/);
 assert.equal(armory.items.ak47.rounds,0);
 armory.ammoByType[AMMO_762x39]=before;
 command(s,'owner','reload',{model:'ak47'});
 assert.ok(armory.items.ak47.rounds>0);
 const loaded=armory.items.ak47.rounds;
 const reserve=reserveAmmo(armory,AMMO_762x39);
 command(s,'owner','fire',{dx:20,dy:0,model:'ak47'});
 assert.equal(armory.items.ak47.rounds,loaded-1);
 assert.equal(reserveAmmo(armory,AMMO_762x39),reserve);
 assert.equal(reserveAmmo(armory,AMMO_9MM),90);
});

test('auto-target locks hostile characters only and skips peaceful or neutral NPCs',()=>{
 const from={x:0,y:0};
 const civilian={id:'civic-1',x:20,y:0,peaceful:true,kind:'civilian'};
 const nurse={id:'civic-2',x:24,y:0,nurse:true,hostile:true};
 const child={id:'civic-3',x:18,y:0,child:true,hostile:true};
 const hostileNear={id:'raider-1',x:40,y:0,hostile:true};
 const hostileFar={id:'raider-2',x:90,y:0,sidearm:{model:'ak47'}};
 const armedPeer={id:'peer-armed',x:55,y:0,sidearm:{model:'glock18'}};
 assert.equal(isHostileCombatTarget(civilian),false);
 assert.equal(isHostileCombatTarget(nurse),false);
 assert.equal(isHostileCombatTarget(child),false);
 assert.equal(isHostileCombatTarget(hostileNear),true);
 const lock=selectAutoTarget({from,range:120,targets:[civilian,nurse,child,hostileFar,hostileNear,armedPeer]});
 assert.equal(lock.id,'raider-1');
 assert.equal(selectAutoTarget({from,range:120,targets:[civilian,nurse,child]}),null);
 const facing=resolveCombatAim({
  autoTargetEnabled:true,autoTarget:null,facingAim:{x:80,y:0}
 });
 assert.equal(facing.source,'facing');
 assert.deepEqual(facing.point,[80,0]);
});

test('right combat joystick stays hidden unarmed and appears for firearms or throwables',()=>{
 assert.equal(combatJoystickVisible(null),false);
 assert.equal(combatJoystickVisible({selected:null,items:{}}),false);
 assert.equal(combatJoystickVisible({selected:'ak47',items:{ak47:{model:'ak47'}}}),true);
 assert.equal(combatJoystickVisible({selected:'frag',items:{frag:{model:'frag'}}}),true);
 assert.equal(combatJoystickVisible({selected:'rpg7',items:{rpg7:{model:'rpg7'}}}),true);
 assert.equal(combatJoystickVisible({selected:'knife',items:{knife:{model:'knife'}}}),true);
});

test('one-step fire-button drag aims and fires without a prior map tap',()=>{
 assert.equal(FIRE_TRIGGER_RATIO,0.45);
 const inner=fireJoystickZone({dx:20,dy:0,radius:56});
 assert.equal(inner.zone,'aim');
 assert.ok(Math.abs(inner.trigger/inner.radius-0.45)<0.02);
 const innerIntent=fireJoystickIntent({zone:inner.zone,previousZone:'idle',auto:true});
 assert.equal(innerIntent.aim,true);
 assert.equal(innerIntent.fire,'stop');
 const semiDrag=fireJoystickIntent({zone:'aim',previousZone:'idle',auto:false});
 assert.equal(semiDrag.fire,'stop');
 assert.equal(isReleaseFire('frag'),true);
 const outer=fireJoystickZone({dx:28,dy:0,radius:56});
 assert.equal(outer.zone,'trigger');
 assert.ok(outer.dist>=outer.trigger);
 const wide=fireJoystickZone({dx:50,dy:0,radius:56});
 assert.equal(wide.zone,'trigger');
 const autoTrigger=fireJoystickIntent({zone:'trigger',previousZone:'aim',auto:true});
 assert.equal(autoTrigger.fire,'auto');
 const semiTrigger=fireJoystickIntent({zone:'trigger',previousZone:'aim',auto:false});
 assert.equal(semiTrigger.fire,'once');
 const pulled=fireJoystickIntent({zone:'aim',previousZone:'trigger',auto:true});
 assert.equal(pulled.aim,true);
 assert.equal(pulled.fire,'stop');
 const tap=fireJoystickIntent({tapped:true,zone:'idle'});
 assert.equal(tap.fire,'tap');
});

test('quick joystick tap uses hostile-only auto-target and ignores peaceful NPCs',()=>{
 const from={x:0,y:0};
 const civilian={id:'civic-9',x:18,y:0,peaceful:true};
 const hostile={id:'raider-9',x:50,y:0,hostile:true};
 const tap=fireJoystickIntent({tapped:true});
 assert.equal(tap.fire,'tap');
 const lock=selectAutoTarget({from,range:120,targets:[civilian,hostile]});
 assert.equal(lock.id,'raider-9');
 const aim=resolveCombatAim({autoTargetEnabled:true,autoTarget:lock,facingAim:{x:90,y:0}});
 assert.equal(aim.source,'auto');
 assert.equal(selectAutoTarget({from,range:120,targets:[civilian]}),null);
});

test('pinned map crosshair is exact and Fire keeps that point over hostile auto-target',()=>{
 const hostile={id:'raider-pin',x:36,y:0,hostile:true};
 const pinned=resolveCombatAim({
  autoTargetEnabled:true,autoTarget:hostile,manualCrosshair:{x:180,y:42},facingAim:{x:90,y:0}
 });
 assert.equal(pinned.source,'crosshair');
 assert.deepEqual(pinned.point,[180,42]);
 const dragging=resolveCombatAim({
  autoTargetEnabled:true,autoTarget:hostile,manualCrosshair:{x:180,y:42},dragAim:{x:0,y:70}
 });
 assert.equal(dragging.source,'drag');
 const unlocked=resolveCombatAim({
  autoTargetEnabled:true,autoTarget:hostile,facingAim:{x:90,y:0}
 });
 assert.equal(unlocked.source,'auto');
 assert.equal(mapTapIntent({selected:'ak47',items:{ak47:{model:'ak47'}}}),'aim');
 assert.equal(mapTapIntent({selected:'frag',items:{frag:{model:'frag'}}}),'aim');
});

test('manual drag or map crosshair overrides auto-target, and toggle off disables lock',()=>{
 const hostile={id:'raider-1',x:40,y:0,hostile:true};
 const auto=resolveCombatAim({autoTargetEnabled:true,autoTarget:hostile,facingAim:{x:10,y:0}});
 assert.equal(auto.source,'auto');
 const dragged=resolveCombatAim({
  autoTargetEnabled:true,autoTarget:hostile,dragAim:{x:0,y:70},manualCrosshair:{x:12,y:12}
 });
 assert.equal(dragged.source,'drag');
 assert.deepEqual(dragged.point,[0,70]);
 const pinned=resolveCombatAim({
  autoTargetEnabled:true,autoTarget:hostile,manualCrosshair:{x:12,y:12},facingAim:{x:10,y:0}
 });
 assert.equal(pinned.source,'crosshair');
 const off=resolveCombatAim({
  autoTargetEnabled:false,autoTarget:hostile,facingAim:{x:10,y:0}
 });
 assert.equal(off.source,'facing');
 assert.equal(firePadGesture({start:{x:0,y:0},current:{x:4,y:0}}).mode,'hold');
 assert.equal(firePadGesture({start:{x:0,y:0},current:{x:30,y:0}}).mode,'drag');
 assert.equal(firePadGesture({start:{x:0,y:0},current:{x:3,y:0},dragged:true}).mode,'cancel');
 assert.equal(isReleaseFire('deagle'),true);
 assert.equal(isReleaseFire('frag'),true);
 assert.equal(isAutoFire('ak47'),true);
});

test('source wiring keeps tap-aim, fire button, dual bars and 超级跑 compatibility',async()=>{
 const js=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const html=await readFile(new URL('../site/open-world.html',import.meta.url),'utf8');
 const ui=await readFile(new URL('../site/city2d-armory-ui.js',import.meta.url),'utf8');
 const css=await readFile(new URL('../site/city2d.css',import.meta.url),'utf8');
 const pocket=await readFile(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
 assert.match(css,/#detentionBanner\[hidden\]\{display:none!important\}/);
 assert.match(js,/holdingCombat/);
 assert.match(js,/assignCombatVehicleBay/);
 assert.doesNotMatch(js,/已出车 /);
 assert.doesNotMatch(js,/spot=\{x:x\+52/);
 assert.match(js,/mapTapIntent/);
 assert.match(js,/armory\.choose\(\[a,b\]\)/);
 assert.match(js,/combatTargets/);
 assert.match(ui,/manualPinned/);
 assert.match(ui,/if\(!manualPinned\)aim=null/);
 assert.match(ui,/tossing\|\|firstPerson\(\)\|\|manualPinned\|\|dragAim\|\|!autoTargetEnabled\?raw:lockPoint\(raw\)/);
 assert.match(html,/id="combatFire"/);
 assert.match(html,/id="combatAutoTarget"/);
 assert.match(html,/id="combatReload"/);
 assert.match(html,/id="useItem"/);
 assert.match(html,/我的装备/);
 assert.match(html,/军械库/);
 assert.match(html,/关闭装备面板/);
 assert.match(html,/armoryHead/);
 assert.doesNotMatch(html,/unequipWeapon/);
 assert.doesNotMatch(html,/召唤载具/);
 assert.doesNotMatch(ui,/召唤载具/);
 assert.match(ui,/去停靠点取车/);
 assert.match(ui,/停靠点：/);
 assert.match(ui,/combat-armed/);
 assert.match(ui,/armoryTab/);
 assert.match(html,/id="combatFire"[^>]*>[\s\S]*<i>/);
 assert.match(ui,/const zone=aimZone\(dx,dy,joystickRadius\(\),g.zone\)/);
 assert.match(ui,/const intent=fireJoystickIntent\(\{zone,previousZone:g.zone,auto:isAutoFire\(g.model\)\}\)/);
 assert.match(ui,/firePointer/);
 assert.match(html,/data-vital="shield"/);
 assert.match(html,/data-vital="health"/);
 assert.match(ui,/pointermove/);
 assert.match(ui,/autoTargetEnabled/);
 assert.match(pocket,/超级跑/);
 assert.equal(catalogCategories.includes('装甲车辆'),true);
 assert.ok(firearms.ak47);
 const preview=previewWorld63NpcHit({health:100,fitness:50},{weapon:'pistol',location:'thigh'});
 assert.equal(preview.mutate,true);
 assert.ok(preview.theoretical.actor.health<100||preview.theoretical.actor.vitals.natural<30);
 const resolved=resolveWorld63Damage({health:100,fitness:50},{weapon:'pistol',location:'thigh'});
 assert.equal(resolved.injury,'minor');
});

test('claiming armored vehicles never puts them in hand and keeps them owned for garage driving',()=>{
 const s=create(clock);
 for(const id of ['pt91-twardy','leopard-2pl','pl-01','armored-suv']){
  command(s,'owner','issue',{model:id});
  const armory=s.people.owner.armory;
  assert.equal(armory.selected,null,id);
  assert.equal(armory.items[id],undefined,id);
  assert.equal(armory.gear.owned[id],1,id);
  assert.equal(isCombatHeld(armory),false,id);
  assert.ok(combatVehicleFleetIndex(id)>=0,id);
 }
 assert.equal(catalogItem('pt91-twardy').kind,'vehicle');
 assert.equal(s.people.owner.armory.gear.vehicles['leopard-2pl'].cannon,true);
 assert.equal(s.people.owner.armory.gear.vehicles['armored-suv'].cannon,false);
});

test('owned-but-unworn gear shows 已拥有 and worn gear shows 已装备',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:WANTED_IMMUNITY_ID});
 const worn=s.people.owner.armory;
 assert.equal(catalogOwnershipLabel(catalogItem(WANTED_IMMUNITY_ID),worn,s.people.owner),' · 已装备');
 command(s,'owner','stow',{model:WANTED_IMMUNITY_ID});
 const owned=s.people.owner.armory;
 assert.equal(owned.gear.worn.immunity,undefined);
 assert.equal(owned.gear.owned[WANTED_IMMUNITY_ID],1);
 assert.equal(catalogOwnershipLabel(catalogItem(WANTED_IMMUNITY_ID),owned,s.people.owner),' · 已拥有');
});

test('equipment panel defaults to owned items and unequip clears held weapon, badge and armor',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'ak47'});
 command(s,'owner','issue',{model:'helmet-lv2'});
 command(s,'owner','issue',{model:'vest-lv3'});
 command(s,'owner','issue',{model:WANTED_IMMUNITY_ID});
 command(s,'owner','issue',{model:'armored-suv'});
 const armory=s.people.owner.armory,actor=s.people.owner;
 const owned=ownedEquipmentCards(armory,actor);
 assert.ok(owned.some(card=>card.id==='ak47'));
 assert.ok(owned.some(card=>card.id==='armored-suv'&&card.action==='去停靠点取车'));
 assert.equal(owned.some(card=>card.id==='awp'),false);
 assert.equal(owned.some(card=>card.id==='deagle'),false);
 const catalog=catalogEquipmentCards(armory,actor,{ownedOnly:false});
 assert.ok(catalog.some(card=>card.id==='awp'&&card.owned===false));
 const slots=equippedSlots(armory,actor);
 assert.equal(slots.find(slot=>slot.slot==='weapon').id,'ak47');
 assert.equal(slots.find(slot=>slot.slot==='helmet').equipped,true);
 assert.equal(slots.find(slot=>slot.slot==='badge').equipped,true);
 command(s,'owner','stow',{});
 assert.equal(s.people.owner.armory.selected,null);
 command(s,'owner','stow',{model:WANTED_IMMUNITY_ID});
 assert.equal(s.people.owner.armory.gear.worn.immunity,undefined);
 assert.equal(s.people.owner.armory.gear.owned[WANTED_IMMUNITY_ID],1);
 command(s,'owner','stow',{model:'helmet-lv2'});
 assert.equal(s.people.owner.vitals.armor.head,undefined);
 assert.equal(s.people.owner.armory.gear.owned['helmet-lv2'],1);
 command(s,'owner','stow',{model:'vest-lv3'});
 assert.equal(s.people.owner.vitals.armor.torso,undefined);
});

test('combat HUD keeps the right joystick in the bottom-right slot and clear of vitals on phone and desktop',async()=>{
 const css=await readFile(new URL('../site/city2d.css',import.meta.url),'utf8');
 const html=await readFile(new URL('../site/open-world.html',import.meta.url),'utf8');
 assert.match(css,/\.world\.combat-armed #thumb/);
 assert.match(css,/#combatFire::before\{[^}]*inset:27\.5%/);
 assert.match(css,/\.world\.combat-armed #combatFire\{right:var\(--inset\);bottom:var\(--base\)/);
 assert.match(html,/id="useItem"/);
 assert.match(html,/id="combatReload"/);
 const overlap=(a,b)=>!(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
 const layout=(width,height,pad,inset,base)=>{
  const joy={x:width-inset-pad,y:height-base-pad,w:pad,h:pad};
  const fire={x:width-inset-52,y:height-(base+pad+10)-52,w:52,h:52};
  const auto={x:width-inset-76,y:height-(base+pad+70)-32,w:76,h:32};
  const reload={x:width-inset-72,y:height-(base+pad+108)-32,w:72,h:32};
  const vitals={x:14,y:109,w:160,h:48};
  const left={x:inset,y:height-base-pad,w:pad,h:pad};
  const dock={x:width/2-110,y:height-52,w:220,h:44};
  const center={x:width/2-40,y:height/2-40,w:80,h:80};
  for(const piece of [joy,fire,auto,reload]){
   assert.equal(overlap(piece,vitals),false);
   assert.equal(overlap(piece,center),false);
   assert.equal(overlap(piece,dock),false);
   assert.equal(overlap(piece,left),false);
  }
 };
 layout(390,844,90,10,63);
 layout(1280,800,106,16,18);
 assert.ok(heldWeaponScale({model:'deagle'})>=0.60&&heldWeaponScale({model:'deagle'})<=0.70);
 assert.ok(heldWeaponScale({model:'ak47'})>=0.60&&heldWeaponScale({model:'ak47'})<=0.70);
 assert.ok(heldWeaponScale({model:'awp'})>=0.60&&heldWeaponScale({model:'awp'})<=0.70);
});

test('administrative detention auto-releases the player when the timer ends',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'glock18'});
 s.people.owner.armory.case={stage:'custody',until:s.now+12*seconds,level:1,room:'street',city:0,
  origin:{x:80,y:200},target:{x:160,y:200}};
 advance(s,s.people.owner.armory.case.until-1);
 assert.equal(s.people.owner.armory.case.stage,'custody');
 advance(s,s.now+1);
 assert.equal(s.people.owner.armory.case,undefined);
});

test('street NPCs and police take bloodless damage and recover after 10 real seconds',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'ak47'});
 const origin={...place,x:place.x+coreX,y:place.y+coreY};
 const street=participantsNear(s,origin).find(n=>/^(local-|ginkgo-|walk-)/.test(n.id)&&!n.child&&!n.nurse&&Math.hypot(n.x-origin.x,n.y-origin.y)>8);
 assert.ok(street,'need a street NPC away from the shooter');
 const stand={...place,x:street.x-8,y:street.y};
 command(s,'owner','fire',{dx:8,dy:0,model:'ak47'},stand);
 const hit=s.armorySignals.at(-1).impact;
 assert.equal(hit.kind,'npc');
 assert.equal(hit.npcDamage,'applied');
 assert.equal(hit.id,street.id);
 assert.ok(s.streetCombat?.[hit.id]||hit.damage>0);
 s.people.owner.armory.case={stage:'pursuit',arrival:s.now,level:3,room:'street',city:0,
  origin:{x:stand.x+20,y:stand.y},target:{x:stand.x,y:stand.y},
  units:[{id:'police-owner-0',x:stand.x+18,y:stand.y,health:100,fitness:62,vitals:{natural:36},armed:true}]};
 advance(s,s.now+seconds);
 command(s,'owner','fire',{dx:18,dy:0,model:'ak47'},stand);
 const policeHit=s.armorySignals.at(-1).impact;
 assert.ok(policeHit);
 delete s.people.owner.armory.case;
 const owner=s.people.owner;
 owner.health=40;owner.vitals={natural:0};owner.combatInjuredAt=s.now;owner.combatRecoverAt=s.now+world63NpcCombatPolicy.recoverMs;
 advance(s,s.now+world63NpcCombatPolicy.recoverMs);
 assert.equal(s.people.owner.health,100);
});

test('throwing a grenade consumes one throwable and keeps buildings intact',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'frag'});
 assert.equal(s.people.owner.armory.gear.owned.frag,1);
 const city=JSON.stringify(s.firms.map(f=>({name:f.name,open:f.open})));
 command(s,'owner','throw',{model:'frag',dx:24,dy:0,seed:'consume-frag'});
 assert.equal(s.people.owner.armory.gear.owned.frag,0);
 assert.equal(s.people.owner.armory.items.frag,undefined);
 assert.equal(JSON.stringify(s.firms.map(f=>({name:f.name,open:f.open}))),city);
});
