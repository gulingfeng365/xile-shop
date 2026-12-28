import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createPathBudget} from '../site/city2d-path-budget.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {applyImpactVitals,createImpactTracker,knockbackPerson,recoverImpactActor,vehiclePersonOverlap} from '../site/city2d-vehicle-impact.js';
import {nearbyBoardTarget,nearbyCarjackTarget,nearbyRobberyTarget,resolveCarjack,resolveRobbery,createRobberyMemory} from '../site/city2d-street-actions.js';
import {applyStreetHit,createStreetCombatState,raycastStreetHit,STREET_RECOVER_MS} from '../site/city2d-street-combat.js';
import {chooseCombatVehicleBay,occupiesThroughLane} from '../site/city2d-combat-parking.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {roadVehicleFootprint,createRoadClearance} from '../site/city2d-traffic.js';
import {createGunshotPanic,rampSpeed} from '../site/city2d-traffic-panic.js';
import {ownedEquipmentCards} from '../site/city2d-equipment-panel.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('Find Place destination planning yields immediately and walking stays budgeted',()=>{
 const js=read('site/city2d.js');
 assert.match(js,/正在规划前往/);
 assert.match(js,/setTimeout\(\(\)=>\{\s*if\(openedSerial!==tripApprovalSerial\)return;\s*preview=planWithBudget/);
 assert.match(js,/createPathBudget\(\{sliceMs:UI_PATH_SLICE_MS/);
 assert.match(js,/walkDeadline=performance.now\(\)\+UI_PATH_SLICE_MS/);
 const budget=createPathBudget({sliceMs:8,maxProbes:40,now:(()=>{let t=0;return()=>++t})()});
 const started=performance.now();
 const walkable=()=>{budget.probe();return true};
 walkingConnectionDistance({x:0,y:0},{x:800,y:800},{width:2000,walkable,budget,maxNodes:80});
 assert.ok(performance.now()-started<150);
});

test('unified backpack keeps one 背包 button and 超级跑 in 随身物品',()=>{
 const html=read('site/open-world.html'),pocket=read('site/city2d-pocket.js'),ui=read('site/city2d-armory-ui.js');
 assert.match(html,/<h2>背包<\/h2>/);
 assert.match(html,/data-kit-tab="pocket"[^>]*>随身物品/);
 assert.match(pocket,/pocketTab\?\.click\(\)/);
 assert.match(pocket,/sheet\.showModal\(\)/);
 assert.match(pocket,/超级跑 × 1/);
 assert.match(pocket,/data-backpack-equipment/);
 assert.match(ui,/open\.hidden=true/);
 assert.match(read('site/city2d.css'),/#armoryOpen\{display:none!important\}/);
 const cards=ownedEquipmentCards({items:{pistol:{}},selected:null,gear:{owned:{}}}, {vitals:{}});
 assert.ok(Array.isArray(cards));
});

test('vehicle impacts knock people out of the hull and apply bloodless Shield then HP with 10s recovery',()=>{
 const body={x:0,y:0,c:1,s:0,halfLength:30,halfWidth:12};
 assert.equal(vehiclePersonOverlap(body,{x:0,y:0}),true);
 const pushed=knockbackPerson(body,{x:2,y:1},{speed:140});
 assert.equal(vehiclePersonOverlap(body,pushed),false);
 const hit=applyImpactVitals({health:100,vitals:{natural:30}},160,1000);
 assert.equal(hit.applied,true);
 assert.equal(hit.hit.bloodless,true);
 assert.ok(hit.actor.vitals.natural<30||hit.actor.health<100);
 const down=applyImpactVitals({health:10,vitals:{natural:0}},220,1000);
 assert.equal(down.actor.health,1);
 assert.ok(down.actor.combatKnockdown);
 assert.equal(recoverImpactActor(down.actor,1000+9999).applied,false);
 assert.equal(recoverImpactActor(down.actor,1000+10000).applied,true);
 const tracker=createImpactTracker();
 assert.equal(tracker.allow('bus-1','npc-1',0),true);
 assert.equal(tracker.allow('bus-1','npc-1',400),false);
 assert.equal(tracker.allow('bus-1','npc-1',800),true);
});

test('combat parked vehicles are not wiped by registeredTitle and stay off through-lanes',()=>{
 const js=read('site/city2d.js');
 assert.match(js,/startsWith\('combat:'\)/);
 assert.match(js,/ownedCombatVehicles\(society\?\.tradeSnapshot\(\)\?\.me\?\.armory\)/);
 assert.doesNotMatch(js,/if\(registeredParked&&registeredTitle\(registeredParked.model\)\?\.key!==registeredParked.key\)/);
 const world={at:(x,y)=>({x:Math.floor(x/840)*840,y:Math.floor(y/720)*720,dy:0,key:'1',boxes:[]})};
 const onLane={x:200,y:280,heading:0};
 assert.equal(occupiesThroughLane(world,onLane,[40,16]),true);
});

test('street actions expose 上车 抢车 抢劫 helpers',()=>{
 const html=read('site/open-world.html'),js=read('site/city2d.js');
 assert.match(html,/id="streetBoard"/);
 assert.doesNotMatch(html,/id="streetCarjack"/);
 assert.doesNotMatch(html,/id="streetRob"/);
 assert.match(js,/function syncStreetActions/);
 assert.match(js,/label:'抢车'/);
 assert.match(js,/label:'抢劫'/);
 assert.match(js,/tryStreetCarjack/);
 assert.match(js,/tryStreetRobbery/);
 assert.match(read('site/city2d-everyday.js'),/group===groups\[4\]\?'crime'/);
 const npc=nearbyRobberyTarget([{id:'n1',x:10,y:10}],12,10);
 assert.equal(npc.id,'n1');
 const car=nearbyCarjackTarget([{x:20,y:8,shape:'sedan',stopped:true}],18,8);
 assert.ok(car);
 assert.equal(resolveCarjack({vehicle:car}).ok,true);
 const memory=createRobberyMemory();
 const first=resolveRobbery({npc,now:1,memory,seed:9});
 assert.ok(first.message);
 const again=resolveRobbery({npc,now:2,memory,seed:9});
 assert.equal(again.ok,false);
 assert.ok(nearbyBoardTarget({parked:[{spot:{x:5,y:5}}],x:6,y:5}));
});

test('equip commands wait in a FIFO queue instead of dropping with 正在同步',()=>{
 const society=read('site/city2d-society.js'),ui=read('site/city2d-armory-ui.js');
 assert.match(society,/commandQueue=\[\]/);
 assert.match(society,/commandQueue\.push\(\{command,resolve\}\)/);
 assert.doesNotMatch(society,/if\(busy&&reading&&command&&command\.type!=='pulse'&&!queued\)/);
 assert.match(society,/compete:a=>!a&&busy\?null:sync\(a\)/);
 assert.match(ui,/\['equip','stow','issue','use','unequip'\]/);
 assert.match(ui,/已装备/);
 assert.match(ui,/已卸下/);
 assert.match(ui,/touchOptimistic/);
 assert.match(ui,/nextLocalShot/);
 assert.match(ui,/queued\?\(result\?\.error\|\|lastResult/);
});

test('street gunshots hit NPCs, show bloodless labels, and recover after 10 seconds',()=>{
 const target=raycastStreetHit({x:0,y:0},80,0,[{id:'civic-1',x:50,y:2}]);
 assert.equal(target.id,'civic-1');
 const state=createStreetCombatState();
 let now=0,down=null;
 for(let i=0;i<8;i++){
  const hit=applyStreetHit(state,target,{damage:32,part:{id:'torso',label:'躯干'}},now);
  if(hit.applied)down=hit;
 }
 assert.equal(down.bloodless,true);
 assert.ok(['躯干 -32','破盾','倒地'].includes(down.label)||down.actor.health<100);
 assert.ok(state.get('civic-1').shield<30||state.get('civic-1').health<100);
 while(state.get('civic-1').health>1)applyStreetHit(state,target,{damage:40,part:{id:'torso',label:'躯干'}},now);
 assert.equal(state.get('civic-1').health,1);
 assert.ok(state.get('civic-1').downedAt!=null);
 state.recover(now+STREET_RECOVER_MS-1);
 assert.equal(state.get('civic-1').health,1);
 state.recover(now+STREET_RECOVER_MS);
 assert.equal(state.get('civic-1').health,100);
 assert.equal(state.get('civic-1').shield,30);
 assert.match(read('site/city2d-armory-ui.js'),/onStreetShot\?\.\(/);
 assert.match(read('site/city2d-combat-fx.js'),/fillRect\(-2\.25,-0\.9,4\.5,1\.8\)/);
});

test('firearm aim angle is exposed and weapon draw rotates with aim',()=>{
 const ui=read('site/city2d-armory-ui.js'),js=read('site/city2d.js');
 assert.match(ui,/function aimAngle\(/);
 assert.match(ui,/function aimFacing\(/);
 assert.match(ui,/applyHeldWeaponTransform/);
 assert.match(read('site/city2d-weapon-art.js'),/ctx\.rotate\(angle\)/);
 assert.match(read('site/city2d-weapon-art.js'),/if\(Math\.cos\(angle\)<0\)ctx\.scale\(1,-1\)/);
 assert.match(js,/armory\.aimFacing/);
 assert.match(js,/dataset\.aimAngle/);
});

test('ambient deadlock breaker frees a car stuck behind a stationary blocker',()=>{
 const world={},advance=createAmbientMotion();
 const footprint=roadVehicleFootprint;
 const parked=footprint({shape:'compact',x:80,y:0,angle:0});
 const args={world,footprint,solid:[parked],isVisible:()=>true};
 advance([{shape:'compact',route:'east',x:0,y:0,angle:0,spin:0}],0,args);
 let last=null;
 for(let t=50;t<=8200;t+=50){
  const actors=advance([{shape:'compact',route:'east',x:t*0.4,y:0,angle:0,spin:0}],t,args);
  last=actors.find(v=>v.route==='east');
 }
 assert.ok(last);
 assert.ok(last.x>20,'stuck ambient car should creep or yield after 7s');
});

test('normal traffic resumes from a stop with a smooth speed ramp and no leap',()=>{
 assert.ok(rampSpeed(0,92,0.05)<8);
 assert.ok(rampSpeed(0,92,0.05)>0);
 let speed=0;
 const samples=[];
 for(let i=0;i<20;i++){speed=rampSpeed(speed,92,0.05);samples.push(speed)}
 for(let i=1;i<samples.length;i++)assert.ok(samples[i]-samples[i-1]<=4.1);
 assert.ok(samples.at(-1)<=92);
 const clear=createRoadClearance();
 const footprint=roadVehicleFootprint;
 const car=t=>({shape:'compact',route:'east',x:t,y:0,angle:0,spin:0});
 clear([car(0)],[],0,footprint);
 clear([car(0)],[footprint({shape:'compact',x:40,y:0,angle:0})],50,footprint);
 const held=clear([car(80)],[],100,footprint)[0];
 const resumed=clear([car(200)],[],150,footprint)[0];
 assert.ok(resumed.x-held.x<20,'resume must not leap toward the timetable');
 assert.doesNotMatch(read('site/city2d-traffic.js'),/elapsed\*185/);
 assert.doesNotMatch(read('site/city2d-traffic.js'),/elapsed\*115/);
});

test('nearby ambient vehicles enter startled panic when a gunshot occurs',()=>{
 const panic=createGunshotPanic();
 panic.hear(0,0,1000,380);
 const near=panic.sample({x:40,y:10},1200);
 const far=panic.sample({x:900,y:0},1200);
 assert.equal(near.panic,true);
 assert.ok(['受惊!','快开走!'].includes(near.cue));
 assert.equal(far,null);
 const world={},advance=createAmbientMotion();
 const footprint=roadVehicleFootprint;
 const args={world,footprint,isVisible:()=>true,panic:(v,now)=>panic.sample(v,now)};
 advance([{shape:'compact',route:'east',x:30,y:0,angle:0,spin:0}],1000,args);
 const scared=advance([{shape:'compact',route:'east',x:50,y:0,angle:0,spin:0}],1100,args)[0];
 assert.equal(scared.panicCue,'快开走!');
 assert.equal(scared.hazard,true);
 assert.match(read('site/city2d.js'),/gunshotPanic\.hear/);
});
