import test from 'node:test';
import assert from 'node:assert/strict';
import {models,legacyModels,weaponSpec,fireCooldownMs,fireReachLimit} from '../site/city2d-armory.js';
import {extraWeapons} from '../site/city2d-weapon-catalog.js';
import {gearCatalog,readGearSave,armorPiecesFromGear,carryCapacityBonus,emptyGearSave} from '../site/city2d-gear-catalog.js';
import {drawDetailedWeapon,detailedVolume,weaponLayout} from '../site/city2d-weapon-art.js';
import {
 casingPoolCap,createCasingPool,spawnCasing,stepCasings,drawCasings,
 createExplosionPool,spawnExplosion,stepExplosions,drawExplosions,
 explosionLeavesBuildingsIntact,muzzleFlashProfile,drawLayeredMuzzleFlash,drawTracer
} from '../site/city2d-weapon-fx.js';
import {act,create,view} from '../development/society/model.mjs';
import {market} from '../site/city2d-armory.js';
import {resolveAreaBlast,snapshotBuildingState} from '../development/society/armory-impact.mjs';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';

const place={...market,alias:'north'};
const clock=3600000;
const command=(s,player,op,fields={},spot=place,peers=[])=>
 act(s,player,{type:'armory',op,...fields},null,spot,peers);

function brush(){
 const calls=[];
 return {calls,globalAlpha:1,
  save(){calls.push(['save'])},restore(){calls.push(['restore'])},
  scale(){},translate(){},rotate(){},setTransform(){},
  moveTo(){},lineTo(){},closePath(){},beginPath(){},stroke(){},fill(){},
  ellipse(...p){calls.push(['ellipse',...p])},
  arc(...p){calls.push(['arc',...p])},
  fillRect(...p){calls.push(['rect',...p])},
  roundRect(){},
  createLinearGradient(){return {addColorStop(){}}},
  createRadialGradient(){return {addColorStop(){}}}
 };
}

test('legacy ten models stay intact and the expanded catalog covers every requested class',()=>{
 assert.equal(Object.keys(legacyModels).length,10);
 for(const id of Object.keys(legacyModels))assert.ok(models[id],id);
 const needed=['pistol-9mm','desert-eagle','mp5','vector','ak47','m4a1','scar','m870','spas12','awm','svd','m249','mgl','rpg7','frag','smoke','flashbang','molotov','knife','baton','katana','crowbar'];
 for(const id of needed)assert.ok(extraWeapons[id],id);
 assert.equal(weaponSpec(models,'ak47').class,'rifle');
 assert.equal(weaponSpec(models,'vector').suppressed,true);
 assert.equal(weaponSpec(models,'comet').kind,'firearm');
 assert.ok(fireCooldownMs(models.ak47)<2000);
 assert.ok(fireReachLimit(models.awm)>240);
});

test('detailed silhouettes expose class-specific components and distinct volumes',()=>{
 const seen=new Set();
 for(const model of ['pistol-9mm','ak47','m870','awm','m249','rpg7','katana','frag']){
  const layout=weaponLayout(model);
  assert.ok(layout.len>10);
  const art=brush();
  drawDetailedWeapon(art,{model,finish:0,trim:false},{preview:true});
  assert.ok(art.calls.some(c=>c[0]==='rect'||c[0]==='save'));
  const volume=detailedVolume({model,finish:0,trim:false});
  assert.ok(volume.faces.length>=8);
  seen.add(JSON.stringify(volume.nose));
 }
 assert.ok(seen.size>=4);
});

test('muzzle flash, casings and tracers stay class-scaled and pool-capped',()=>{
 assert.ok(muzzleFlashProfile({class:'shotgun'}).cone>muzzleFlashProfile({class:'pistol'}).cone);
 assert.ok(muzzleFlashProfile({class:'rifle',suppressed:true}).scale<muzzleFlashProfile({class:'rifle'}).scale);
 const flash=brush();
 assert.equal(drawLayeredMuzzleFlash(flash,{class:'rifle'},20),true);
 assert.ok(flash.calls.some(c=>c[0]==='arc'));
 const pool=createCasingPool();
 for(let i=0;i<casingPoolCap+9;i++)spawnCasing(pool,{key:'c'+i,x:10,y:12,dx:20,dy:0},{casing:'brass-rifle'});
 assert.equal(pool.items.length,casingPoolCap);
 spawnCasing(pool,{key:'hull',x:0,y:0,dx:8,dy:2},{casing:'hull-red'});
 assert.equal(pool.items.length,casingPoolCap);
 const before=pool.items[0].x;
 stepCasings(pool,32);
 assert.notEqual(pool.items[0].x,before);
 for(let i=0;i<80;i++)stepCasings(pool,32);
 assert.ok(pool.items.every(c=>c.age>=c.life||c.settled||c.z>=0));
 const drawn=drawCasings(brush(),pool);
 assert.ok(drawn<=casingPoolCap);
 const tracer=brush();
 assert.equal(drawTracer(tracer,{age:40,x:0,y:0,dx:40,dy:0},{class:'shotgun',pellets:6}),true);
});

test('explosions never rewrite building snapshots and leave destroyBuildings false',()=>{
 const map=expand(region(simulate(0)),0,()=>{});
 const before=snapshotBuildingState(map);
 const s=create(clock);
 const blast=resolveAreaBlast(s,place,12,18,{impact:16,blast:48,class:'frag'},[],()=>null);
 assert.equal(blast.destroyBuildings,false);
 assert.equal(blast.buildingsIntact,true);
 assert.equal(explosionLeavesBuildingsIntact(before,snapshotBuildingState(map)),true);
 const pool=createExplosionPool();
 const item=spawnExplosion(pool,{key:'b1',kind:'frag',x:place.x,y:place.y,radius:48});
 assert.equal(item.destroyBuildings,false);
 spawnExplosion(pool,{key:'b2',kind:'smoke',x:place.x+4,y:place.y,radius:40});
 spawnExplosion(pool,{key:'b3',kind:'incendiary',x:place.x-4,y:place.y,radius:36});
 const painted=drawExplosions(brush(),pool);
 assert.equal(painted.buildingsTouched,false);
 stepExplosions(pool,200);
 assert.ok(pool.scorch.length>=1);
});

test('new weapons and gear assemble, equip, switch, and keep old saves readable',()=>{
 const s=create(clock);
 command(s,'a','parts');
 s.people.a.armory.parts=20;
 command(s,'a','assemble',{model:'ak47'});
 command(s,'a','assemble',{model:'pistol-9mm'});
 command(s,'a','equip',{model:'ak47'});
 assert.equal(view(s,'a').me.armory.selected,'ak47');
 command(s,'a','equip',{model:'pistol-9mm'});
 assert.equal(view(s,'a').me.armory.selected,'pistol-9mm');
 command(s,'a','gearAssemble',{gear:'helmet-2'});
 command(s,'a','gearAssemble',{gear:'vest-2'});
 command(s,'a','gearAssemble',{gear:'nvg'});
 command(s,'a','gearAssemble',{gear:'medkit'});
 command(s,'a','gearEquip',{gear:'helmet-2'});
 command(s,'a','gearEquip',{gear:'vest-2'});
 command(s,'a','gearEquip',{gear:'nvg'});
 const gear=view(s,'a').me.armory.gear;
 assert.equal(gear.equipped.head,'helmet-2');
 assert.equal(gear.equipped.torso,'vest-2');
 assert.equal(gear.equipped.face,'nvg');
 assert.deepEqual(armorPiecesFromGear(view(s,'a').me.armory).head.key,'helmet-2');
 s.people.a.health=60;
 command(s,'a','gearUse',{gear:'medkit'});
 assert.ok(s.people.a.health>60);
 const legacy=readGearSave({items:{comet:{model:'comet'}},selected:'comet'});
 assert.deepEqual(legacy,emptyGearSave());
 assert.equal(carryCapacityBonus({gear:{owned:{'tactical-backpack':true},equipped:{back:'tactical-backpack'}}}),4);
 assert.equal(gearCatalog['super-walk'].ownerOnly,true);
 assert.equal(gearCatalog['super-walk'].name,'超级跑');
});

test('old comet shots still fire, respect recovery, and never kill the target',()=>{
 const s=create(clock),peers=[{actor:'private-target',alias:'public-target',x:161,y:243}];
 command(s,'owner','buy',{model:'comet'});
 command(s,'owner','equip',{model:'comet'});
 command(s,'private-target','buy',{model:'comet'});
 s.people['private-target'].health=8;
 command(s,'owner','fire',{model:'comet',dx:2,dy:63},place,peers);
 if(s.armorySignals.at(-1).impact?.kind==='player'){
  assert.equal(s.people['private-target'].health,1);
  assert.equal(s.people['private-target'].incident,undefined);
 }
 assert.throws(()=>command(s,'owner','fire',{model:'comet',dx:2,dy:63},place,peers),/发射动作/);
});

test('throwables and launchers record non-building-destroying blasts',()=>{
 const s=create(clock);
 command(s,'a','parts');
 s.people.a.armory.parts=30;
 command(s,'a','assemble',{model:'frag'});
 command(s,'a','equip',{model:'frag'});
 command(s,'a','fire',{model:'frag',dx:10,dy:24});
 const signal=s.armorySignals.at(-1);
 assert.equal(signal.blast.destroyBuildings,false);
 assert.equal(signal.blast.buildingsIntact,true);
 s.people.a.armory.nextShot=0;
 command(s,'a','assemble',{model:'rpg7'});
 command(s,'a','equip',{model:'rpg7'});
 command(s,'a','fire',{model:'rpg7',dx:16,dy:20});
 assert.equal(s.armorySignals.at(-1).blast.destroyBuildings,false);
});
