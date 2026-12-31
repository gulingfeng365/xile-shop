import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {create,act,advance} from '../development/society/model.mjs';
import {detentionReleaseStop,nearestStreetFallback,weaponConfiscated} from '../site/city2d-law.js';
import {catalogItem} from '../site/city2d-gear-catalog.js';
import {ownedEquipmentCards} from '../site/city2d-equipment-panel.js';
import {createPathBudget} from '../site/city2d-path-budget.js';
import {walkingConnectionDistance,planVerifiedPublicTrip} from '../site/city2d-traffic-clock.js';
import {combatVehicleFleetIndex} from '../site/city2d-combat-vehicles.js';
import {market,seconds} from '../site/city2d-armory.js';
import {blocker,projectileBlocker} from '../site/city2d-geometry.js';
import {isCombatHeld,isVehicleItem} from '../site/city2d-combat-controls.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const place={...market,alias:'north'};
const clock=3600000;
const command=(s,player,op,fields={},spot=place,peers=[])=>
 act(s,player,{type:'armory',op,model:'comet',...fields},null,spot,peers);

test('detention release never reads a missing returnStation and falls back to a street point',()=>{
 const js=read('site/city2d.js');
 assert.match(js,/detentionReleaseStop\(armory\?\.returnStation/);
 assert.match(js,/nearestStreetFallback/);
 assert.doesNotMatch(js,/armory\.returnStation;\s*const tile=world\.at\(station\.i/);
 assert.equal(detentionReleaseStop(undefined,()=>{throw Error('should not lookup')}),null);
 assert.equal(detentionReleaseStop({i:1,j:2},()=>({0:1})),null);
 assert.deepEqual(detentionReleaseStop({i:1,j:2,id:'district-0-1'},()=>[120,240,'警察局']),[120,240]);
 assert.deepEqual(nearestStreetFallback([null,undefined,[NaN,1],[88,99]]),[88,99]);
});

test('detention HUD explains the weapon lockout and remaining time',()=>{
 const ui=read('site/city2d-armory-ui.js');
 assert.match(ui,/当前处于羁押状态，暂不可使用武器或装备/);
 assert.match(ui,/秒后审理/);
 assert.match(ui,/剩余/);
 assert.match(ui,/办理离所/);
 assert.match(read('site/city2d.js'),/当前处于羁押状态，暂不可使用武器或装备/);
});

test('armed street actions sit clear of the combat column',()=>{
 const css=read('site/city2d.css'),html=read('site/open-world.html'),js=read('site/city2d.js');
 assert.match(css,/\.world\.combat-armed #streetActions\{left:auto;right:calc\(var\(--inset,16px\) \+ var\(--pad,106px\) \+ 14px\)/);
 assert.match(css,/#streetActions\{position:absolute;left:auto;right:var\(--inset,16px\)/);
 assert.match(html,/id="streetBoard"/);
 assert.doesNotMatch(html,/id="streetCarjack"|id="streetRob"/);
 assert.match(js,/label:'抢车'/);
 assert.match(js,/label:'抢劫'/);
 assert.match(read('site/city2d-everyday.js'),/确认'\+action\.label/);
});

test('seized firearms stay confiscated and cannot be freely re-issued',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'ak47'});
 assert.ok(s.people.owner.armory.items.ak47);
 command(s,'owner','equip',{model:'ak47'});
 // Exercise seizure after an actual hit. The old target is behind a wall.
 command(s,'owner','fire',{dx:2,dy:63,model:'ak47'},place,[{actor:'target',alias:'public-target',x:place.x+1,y:place.y+17}]);
 assert.equal(s.armorySignals.at(-1).impact.kind,'player');
 const file=s.people.owner.armory.case;
 advance(s,file.arrival+seconds*4);
 command(s,'owner','surrender');
 assert.equal(s.people.owner.armory.case.stage,'criminalHold');
 assert.equal(s.people.owner.armory.items.ak47,undefined);
 assert.ok(s.people.owner.armory.confiscated.includes('ak47'));
 assert.equal(weaponConfiscated(catalogItem('ak47'),s.people.owner.armory),true);
 const cards=ownedEquipmentCards(s.people.owner.armory,s.people.owner);
 assert.ok(cards.some(card=>card.id==='ak47'&&card.action==='已扣押'&&card.status==='已扣押'));
 advance(s,s.people.owner.armory.case.hearing);
 advance(s,s.people.owner.armory.case.until);
 assert.equal(s.people.owner.armory.case,undefined);
 assert.throws(()=>command(s,'owner','issue',{model:'ak47'}),/已被扣押/);
 assert.equal(s.people.owner.armory.items.ak47,undefined);
 assert.match(read('site/city2d-armory-ui.js'),/已扣押，暂不可免费重新领取或装备/);
 assert.match(read('development/society/armory.mjs'),/该武器已被扣押，暂不可免费重新领取/);
});

test('personal and armored pickups are not labelled as operating fleet cars',()=>{
 const js=read('site/city2d.js');
 assert.match(js,/function registeredPickupKind/);
 assert.match(js,/装甲载具/);
 assert.match(js,/个人载具/);
 assert.match(js,/guideToCombatVehicle/);
 assert.doesNotMatch(js,/depotKey\?cityNames\[registeredParked\.city\]\+' · 营运车辆 · '/);
 const index=combatVehicleFleetIndex('pl-01');
 assert.ok(index>=0);
});

test('rendered police officers are valid street combat targets and react when shot',()=>{
 const js=read('site/city2d.js'),server=read('development/society/police-combat.mjs'),armory=read('development/society/armory.mjs');
 assert.match(js,/data\?\.policeUnits/);
 assert.match(js,/peers\.map\(p=>p\.enforcement\)/);
 assert.match(js,/police-lead-/);
 assert.match(js,/kind:'shooting'/);
 assert.match(server,/leadOfficer/);
 assert.match(server,/police-lead-/);
 assert.match(armory,/kind==='shooting'/);
 assert.match(armory,/枪击警员/);
 const s=create(clock);
 command(s,'owner','issue',{model:'ak47'});
 s.people.owner.armory.case={stage:'pursuit',arrival:s.now-seconds,level:3,room:'street',city:0,
  origin:{x:place.x+24,y:place.y},target:{x:place.x,y:place.y},
  units:[{id:'police-owner-0',x:place.x+18,y:place.y,health:100,fitness:62,vitals:{natural:36},armed:true}]};
 command(s,'owner','fire',{dx:18,dy:0,model:'ak47'},place);
 const hit=s.armorySignals.at(-1).impact;
 assert.equal(hit.police,true);
 assert.ok((hit.damage||0)>0||hit.npcDamage==='applied');
 assert.ok((s.people.owner.armory.case.units[0].health??100)<100||(s.people.owner.armory.case.leadOfficer?.health??100)<100);
 command(s,'owner','streetCrime',{kind:'shooting',message:'枪击警员'});
 assert.ok(s.people.owner.armory.case.level>=3);
 assert.ok((s.people.owner.armory.case.units||[]).length>=1);
});

test('street bullets pass lamps, signs, benches and water but stop at building walls',()=>{
 const world={
  top:0,w:1200,h:1200,
  at:(x,y)=>({
   x:0,y:0,key:'1',
   streetLights:[{x:120,y:140,base:[117,136,6,8]}],
   water:[260,260,36,28],
   boxes:[
    [180,180,22,40,'bus-sign'],
    [320,200,60,13],
    [420,240,180,140]
   ]
  })
 };
 assert.equal(blocker('street',120,140,world),'metal');
 assert.equal(projectileBlocker('street',120,140,world),undefined);
 assert.equal(blocker('street',180,190,world),'metal');
 assert.equal(projectileBlocker('street',191,200,world),undefined);
 assert.equal(projectileBlocker('street',340,206,world),undefined);
 assert.equal(blocker('street',260,260,world),'water');
 assert.equal(projectileBlocker('street',260,260,world),undefined);
 assert.equal(projectileBlocker('street',450,280,world),'stone');
 assert.match(read('development/society/armory-impact.mjs'),/projectileBlocker/);
 assert.match(read('site/city2d.js'),/solid:\(u,v\)=>projectileBlocker/);
});

test('held-item switching never puts vehicles in hand and unarmed clears combat state',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'ak47'});
 command(s,'owner','issue',{model:'knife'});
 command(s,'owner','issue',{model:'frag'});
 command(s,'owner','issue',{model:'pl-01'});
 assert.equal(s.people.owner.armory.items['pl-01'],undefined);
 assert.equal(s.people.owner.armory.selected,'frag');
 command(s,'owner','equip',{model:'ak47'});
 assert.equal(s.people.owner.armory.selected,'ak47');
 assert.equal(isCombatHeld(s.people.owner.armory),true);
 command(s,'owner','equip',{model:'knife'});
 assert.equal(s.people.owner.armory.selected,'knife');
 command(s,'owner','stow',{model:'knife'});
 assert.equal(s.people.owner.armory.selected,null);
 assert.equal(isCombatHeld(s.people.owner.armory),false);
 assert.equal(isVehicleItem('pl-01'),true);
 assert.throws(()=>command(s,'owner','equip',{model:'pl-01'}),/未持有|载具/);
 assert.match(read('site/city2d-armory-ui.js'),/applyHeldWeaponTransform/);
 assert.match(read('site/city2d-weapon-art.js'),/if\(Math\.cos\(angle\)<0\)ctx\.scale\(1,-1\)/);
 assert.match(read('site/city2d-combat-vehicles.js'),/sanitizeHandheldVehicles/);
});

test('Find Place retries exhausted path slices instead of declaring a missing route',()=>{
 const js=read('site/city2d.js'),clockJs=read('site/city2d-traffic-clock.js');
 assert.match(js,/for\(let slice=0;slice<4&&!next;slice\+\+\)/);
 assert.match(js,/plan\.kind==='pending'/);
 assert.match(clockJs,/nearbyWalkablePoint/);
 assert.match(clockJs,/kind:'pending'/);
 const walkable=(x,y)=>x>=0&&y>=0&&x<=400&&y<=400;
 const from={x:2,y:2},to={x:80,y:40};
 assert.ok(walkingConnectionDistance(from,to,{width:500,walkable})>0);
 const blockedStart={x:-20,y:10};
 assert.ok(walkingConnectionDistance(blockedStart,to,{width:500,walkable})>0);
 let calls=0;
 const budget=createPathBudget({sliceMs:1,maxProbes:2,now:()=>++calls});
 const pending=planVerifiedPublicTrip({
  from,destination:{x:90,y:90},services:[],floorPoint:()=>null,modes:new Set(['公交']),
  verifiedWalking:()=>null,pathBudget:budget,maxWalks:1
 });
 assert.ok(['pending','unavailable','walk'].includes(pending.kind));
});

test('nextShot never blocks reload or switching, and rapid fire uses a real-time spam floor',async()=>{
 const armory=read('development/society/armory.mjs'),ui=read('site/city2d-armory-ui.js');
 assert.doesNotMatch(armory,/a\.nextShot>s\.now/);
 assert.match(armory,/FIRE_SPAM_MS=80/);
 assert.match(armory,/wallGap<FIRE_SPAM_MS&&!worldJumped/);
 assert.match(ui,/发射动作/);
 assert.match(ui,/nextServerShot/);
 const s=create(clock);
 command(s,'owner','issue',{model:'negev'});
 command(s,'owner','equip',{model:'negev'});
 command(s,'owner','fire',{dx:2,dy:63,model:'negev'});
 assert.throws(()=>command(s,'owner','fire',{dx:2,dy:63,model:'negev'}),/发射动作/);
 command(s,'owner','reload',{model:'negev'});
 command(s,'owner','issue',{model:'glock18'});
 command(s,'owner','equip',{model:'glock18'});
 command(s,'owner','stow',{model:'glock18'});
 command(s,'owner','equip',{model:'negev'});
 await new Promise(resolve=>setTimeout(resolve,90));
 command(s,'owner','fire',{dx:2,dy:63,model:'negev'});
 assert.equal(s.people.owner.armory.selected,'negev');
 assert.ok((s.people.owner.armory.items.negev.rounds??0)<60);
});
