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
 catalogCategories,catalogItem,firearms,helmetProtectsOnlyHead,itemsByCategory,vestProtectsOnlyTorso,AMMO_BULLET
} from '../site/city2d-gear-catalog.js';
import {
 fireButtonState,isAutoFire,mapTapIntent,resolveThrowLanding,throwRangeByPhysique,throwScatterByPhysique
} from '../site/city2d-combat-controls.js';
import {
 CASING_POOL_CAP,createCasingPool,createExplosionPool,explosionKeepsBuildingsIntact,muzzleFlashSpec
} from '../site/city2d-combat-fx.js';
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
 assert.equal(catalogItem('glock18').ammo,AMMO_BULLET);
 assert.equal(catalogItem('crosman1377').ammo,'气枪弹');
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
 assert.equal(fire.ammo,'子弹');
 const thrown=fireButtonState({selected:'frag',items:{frag:{model:'frag'}},gear:{owned:{frag:1}}});
 assert.equal(thrown.label,'投掷');
});

test('firing consumes 子弹, and VFX pools keep casings capped without destroying buildings',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'glock18'});
 const before=s.people.owner.armory.items.glock18.rounds;
 command(s,'owner','fire',{dx:20,dy:0,model:'glock18'});
 assert.equal(s.people.owner.armory.items.glock18.rounds,before-1);
 assert.equal(s.people.owner.armory.items.glock18.ammo,'子弹');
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

test('shooting an NPC reduces Shield/HP into bloodless injury and 10 in-game minutes restore the same NPC',()=>{
 const s=create(clock);
 const indoor={room:'district-0-0:1',x:166,y:236,alias:'hall'};
 const npcNear=participantsNear(s,place).find(n=>/^civic-\d+$/.test(n.id)&&!n.child&&!n.nurse)
  ||participantsNear(s,indoor).find(n=>/^civic-\d+$/.test(n.id)&&!n.child&&!n.nurse);
 assert.ok(npcNear,'need a nearby civic NPC');
 const stand=npcNear.room&&npcNear.room!=='street'?{room:npcNear.room,x:Math.max(20,npcNear.x-40),y:npcNear.y,alias:'hall'}:place;
 const index=Number(npcNear.id.slice(6));
 const citizen=s.npcs[index];
 const identity={cid:citizen.cid,id:citizen.id??npcNear.id,generation:citizen.generation??1};
 citizen.health=100;
 citizen.fitness=50;
 citizen.vitals={natural:30};
 const beforeShield=sceneCondition(citizen,0).shield.value;
 command(s,'owner','issue',{model:'ak47'},stand);
 const dx=npcNear.x-stand.x,dy=npcNear.y-stand.y;
 command(s,'owner','fire',{dx,dy,model:'ak47',location:'thigh'},stand);
 const hit=s.armorySignals.at(-1).impact;
 assert.equal(hit.kind,'npc');
 assert.equal(hit.npcDamage,'applied');
 assert.ok(['轻伤','重伤','致命命中','擦伤'].includes(hit.label));
 assert.ok(citizen.health<100||(citizen.vitals?.natural??30)<30);
 assert.ok(sceneCondition(citizen,s.now).shield.value<beforeShield||citizen.health<100);
 assert.equal(citizen.incident,undefined);
 assert.equal(citizen.deceased,undefined);
 const injuredHealth=citizen.health,injuredShield=citizen.vitals.natural;
 assert.ok(injuredHealth>=1);
 advance(s,s.now+10*60*1000-1);
 assert.equal(citizen.health,injuredHealth);
 assert.equal(citizen.vitals.natural,injuredShield);
 advance(s,s.now+2);
 assert.equal(citizen.health,100);
 assert.equal(citizen.vitals.natural,sceneCondition({fitness:citizen.fitness??50},0).shield.max);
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

test('source wiring keeps tap-aim, fire button, dual bars and 超级跑 compatibility',async()=>{
 const js=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const html=await readFile(new URL('../site/open-world.html',import.meta.url),'utf8');
 const pocket=await readFile(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
 assert.match(js,/holdingCombat/);
 assert.match(js,/mapTapIntent/);
 assert.match(html,/id="combatFire"/);
 assert.match(html,/data-vital="shield"/);
 assert.match(html,/data-vital="health"/);
 assert.match(pocket,/超级跑/);
 assert.equal(catalogCategories.includes('装甲车辆'),true);
 assert.ok(firearms.ak47);
 const preview=previewWorld63NpcHit({health:100,fitness:50},{weapon:'pistol',location:'thigh'});
 assert.equal(preview.mutate,true);
 assert.ok(preview.theoretical.actor.health<100||preview.theoretical.actor.vitals.natural<30);
 const resolved=resolveWorld63Damage({health:100,fitness:50},{weapon:'pistol',location:'thigh'});
 assert.equal(resolved.injury,'minor');
});
