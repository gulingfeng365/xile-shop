import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {
 POLICE_SERVICE_PISTOLS,POLICE_TACTICAL_GUNS,createPoliceMotionTracker,
 officerCadence,officerPhase,policeAimAngle,policeOfficerVisual,
 policeStride,policeTacticalState,policeWeaponFor
} from '../site/city2d-police-visual.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('armed and pursuing officers receive a service pistol or tactical long gun',()=>{
 const lead=policeWeaponFor({id:'police-lead-owner',lead:true,armed:true,level:3},{lead:true,level:3,armed:true,pursuing:true});
 const backup=policeWeaponFor({id:'police-owner-0',armed:true,level:3,role:'tactical'},{level:3,armed:true,pursuing:true});
 const patrol=policeWeaponFor({id:'police-lead-npc',lead:true,level:1},{lead:true,level:1,pursuing:true,standoff:true});
 assert.ok(POLICE_SERVICE_PISTOLS.includes(lead.model), lead.model);
 assert.ok(POLICE_TACTICAL_GUNS.includes(backup.model), backup.model);
 assert.ok(POLICE_SERVICE_PISTOLS.includes(patrol.model), patrol.model);
 assert.equal(policeWeaponFor({id:'downed',armed:true,down:true},{downed:true,armed:true}),null);
});

test('per-officer animation phase and cadence stay deterministic and desynchronized',()=>{
 const a=officerPhase('police-lead-owner',0);
 const b=officerPhase('police-owner-0',1);
 const c=officerPhase('police-owner-1',2);
 assert.equal(officerPhase('police-lead-owner',0),a);
 assert.notEqual(a,b);
 assert.notEqual(b,c);
 assert.ok(officerCadence('police-lead-owner',0)>=74&&officerCadence('police-owner-0',1)<=100);
 const t=1800;
 const strides=['police-lead-owner','police-owner-0','police-owner-1'].map((id,index)=>
  policeStride({id,index,t,speed:72})
 );
 assert.equal(new Set(strides.map(v=>v.toFixed(4))).size,3);
});

test('stationary officers keep a planted stance while moving officers stride with speed',()=>{
 const still=policeStride({id:'police-owner-0',index:1,t:2400,speed:0});
 const jog=policeStride({id:'police-owner-0',index:1,t:2400,speed:72});
 const sprint=policeStride({id:'police-owner-0',index:1,t:2400,speed:110});
 assert.ok(Math.abs(still)<0.4, 'stationary stride '+still);
 assert.ok(Math.abs(jog)>Math.abs(still)+0.6, 'jog stride '+jog);
 assert.ok(Math.abs(sprint)>=Math.abs(jog)-0.05);
 assert.equal(policeStride({id:'police-owner-0',t:2400,speed:72,downed:true}),0);
 const motion=createPoliceMotionTracker();
 motion.sample('p1',0,0,1000);
 const moved=motion.sample('p1',12,0,1100);
 assert.ok(moved.speed>50, 'speed '+moved.speed);
 const held=motion.sample('p1',12,0,1100);
 assert.equal(held.speed,moved.speed);
 const stopped=motion.sample('p1',12.1,0,1300);
 assert.ok(stopped.speed<9, 'stopped '+stopped.speed);
});

test('tactical state selects warn, pursue, standoff, firing, flinch and downed poses',()=>{
 assert.equal(policeTacticalState({downed:true,firing:true}),'downed');
 assert.equal(policeTacticalState({firing:true,armed:true}),'firing');
 assert.equal(policeTacticalState({flinch:true,armed:true,standoff:true}),'flinch');
 assert.equal(policeTacticalState({moving:true,pursuing:true,armed:true}),'pursue');
 assert.equal(policeTacticalState({armed:true,standoff:true}),'standoff');
 assert.equal(policeTacticalState({warning:true,lead:true}),'warn');
 assert.equal(policeTacticalState({warning:true,lead:false}),'ready');

 const warn=policeOfficerVisual({
  officer:{id:'lead',x:0,y:0},id:'lead',lead:true,t:900,now:10,
  player:{x:40,y:0},caseFile:{level:1,arrival:0},speed:0
 });
 const backup=policeOfficerVisual({
  officer:{id:'backup',x:30,y:10,armed:false,level:1},id:'backup',lead:false,t:900,now:10,
  player:{x:40,y:0},caseFile:{level:1,arrival:0},speed:0
 });
 const chase=policeOfficerVisual({
  officer:{id:'chase',x:0,y:0,armed:true,level:2},id:'chase',t:900,now:10,
  player:{x:80,y:0},caseFile:{level:2,arrival:0},speed:70
 });
 const aim=policeOfficerVisual({
  officer:{id:'aim',x:0,y:0,armed:true,level:3,role:'tactical'},id:'aim',t:900,now:10,
  player:{x:90,y:0},caseFile:{level:3,arrival:0},speed:0
 });
 const shot=policeOfficerVisual({
  officer:{id:'shot',x:0,y:0,armed:true,level:3},id:'shot',t:900,now:10,
  player:{x:90,y:0},caseFile:{level:3,arrival:0},speed:0,shot:{age:40}
 });
 const hurt=policeOfficerVisual({
  officer:{id:'hurt',x:0,y:0,armed:true,level:2},id:'hurt',t:900,now:10,
  player:{x:90,y:0},caseFile:{level:2,arrival:0},speed:0,persist:{health:64}
 });
 const down=policeOfficerVisual({
  officer:{id:'down',x:0,y:0,armed:true,level:2},id:'down',t:900,now:10,
  player:{x:90,y:0},caseFile:{level:2,arrival:0},speed:0,persist:{down:true,health:1}
 });
 assert.equal(warn.state,'warn');
 assert.equal(warn.style.gesture,'direct');
 assert.equal(warn.weapon,null);
 assert.equal(backup.state,'ready');
 assert.ok(backup.weapon);
 assert.equal(chase.state,'pursue');
 assert.ok(Math.abs(chase.stride)>0.4);
 assert.equal(aim.state,'standoff');
 assert.ok(Math.abs(aim.stride)<0.4);
 assert.equal(aim.style.heldSide,1);
 assert.equal(shot.state,'firing');
 assert.equal(hurt.style.flinch,1);
 assert.equal(down.state,'downed');
 assert.equal(down.weapon,null);
 assert.equal(down.dropWeapon,true);
 assert.equal(down.style.downed,true);
 const left=policeAimAngle({x:40,y:0},{x:0,y:0},'standoff',0,0);
 assert.equal(left.face,-1);
});

test('map and first-person views draw per-officer police weapons and desynced motion',()=>{
 const js=read('site/city2d.js');
 const eye=read('site/city2d-perspective.js');
 const visual=read('site/city2d-police-visual.js');
 assert.match(js,/city2d-police-visual\.js/);
 assert.match(js,/drawPoliceHeldWeapon/);
 assert.match(js,/policeOfficerVisual/);
 assert.match(js,/policeVisualById/);
 assert.doesNotMatch(js,/now<police\.arrival\+250000\?Math\.sin\(t\/90\)\*3:0/);
 assert.doesNotMatch(js,/downed\?0:Math\.sin\(t\/90\)\*2/);
 assert.match(eye,/drawPoliceHeldWeapon/);
 assert.match(eye,/entity\.policeVisual/);
 assert.match(visual,/applyHeldWeaponTransform/);
 assert.match(visual,/drawCatalogWeapon/);
 assert.match(read('tools/build-city2d-worker.py'),/city2d-police-visual\.js/);
 assert.match(read('development/society/armory.mjs'),/role:unit\.role\|\|\(stars>=3\?'tactical'/);
});