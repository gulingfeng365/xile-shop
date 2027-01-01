import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {create,act,advance} from '../development/society/model.mjs';
import {
 officerAt,seconds,POLICE_PURSUIT_SPEED,SURRENDER_RANGE,nearestPoliceDistance,policeStandoff
} from '../site/city2d-armory.js';
import {progressPoliceCombat} from '../development/society/police-combat.mjs';
import {heldWeaponScale,drawCatalogWeapon,isCatalogWeapon} from '../site/city2d-weapon-art.js';
import {market} from '../site/city2d-armory.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const place={...market,alias:'north'};
const clock=3600000;
const command=(s,player,op,fields={},spot=place,peers=[])=>
 act(s,player,{type:'armory',op,model:'comet',...fields},null,spot,peers);

test('officer pursuit is speed-capped instead of crossing any distance in 5 seconds',()=>{
 const far={arrival:clock,level:2,origin:{x:0,y:0},target:{x:720,y:0}};
 const afterOne=officerAt(far,clock+seconds);
 const travelled=Math.hypot(afterOne.x,afterOne.y);
 assert.ok(travelled<=POLICE_PURSUIT_SPEED+0.01, 'moved '+travelled);
 assert.ok(travelled>=POLICE_PURSUIT_SPEED-0.01);
 const afterFive=officerAt(far,clock+seconds*5);
 assert.ok(Math.hypot(afterFive.x,afterFive.y)<400, 'must not cover 720px in 5s');
 const arrived=officerAt(far,clock+seconds*20);
 assert.ok(Math.hypot(arrived.x-720,arrived.y)<=policeStandoff(far)+0.5);
 const settled={...far,chaseFrom:arrived,chaseAt:clock+seconds*20,target:{x:980,y:0}};
 const chased=officerAt(settled,clock+seconds*21);
 assert.ok(Math.hypot(chased.x-arrived.x,chased.y-arrived.y)<=POLICE_PURSUIT_SPEED+0.01, 'moving target must not teleport the officer');
});

test('police units keep spacing and armed officers hold a firing standoff',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'ak47'});
 command(s,'owner','equip',{model:'ak47'});
 command(s,'owner','fire',{dx:2,dy:63,model:'ak47'},place,[{actor:'target',alias:'public-target',x:161,y:243}]);
 const file=s.people.owner.armory.case;
 s.people.owner.armory.lastSpot={room:'street',x:place.x,y:place.y,alias:'north',at:s.now};
 advance(s,file.arrival+seconds*4);
 progressPoliceCombat(s);
 const units=s.people.owner.armory.case.units||[];
 assert.ok(units.length>=2);
 for(let i=0;i<units.length;i++){
  for(let j=i+1;j<units.length;j++){
   assert.ok(Math.hypot(units[i].x-units[j].x,units[i].y-units[j].y)>=20);
  }
  if(units[i].armed){
   assert.ok(Math.hypot(units[i].x-place.x,units[i].y-place.y)>=policeStandoff(file)-16);
  }
 }
 const before=units.map(unit=>({x:unit.x,y:unit.y}));
 s.now+=seconds;
 progressPoliceCombat(s);
 const jumped=Math.max(...units.map((unit,i)=>Math.hypot(unit.x-before[i].x,unit.y-before[i].y)));
 assert.ok(jumped<=POLICE_PURSUIT_SPEED*1.25, 'unit jumped '+jumped);
});

test('surrender accepts a nearby officer inside the relaxed range and the button always reports feedback',()=>{
 const s=create(clock);
 command(s,'owner','issue',{model:'glock18'});
 command(s,'owner','equip',{model:'glock18'});
 // The earlier absolute position is now behind a wall and tests discharge only.
 command(s,'owner','fire',{dx:2,dy:63,model:'glock18'},place,[{actor:'target',alias:'public-target',x:place.x+1,y:place.y+17}]);
 assert.equal(s.armorySignals.at(-1).impact.kind,'player');
 const file=s.people.owner.armory.case;
 advance(s,file.arrival+seconds*4);
 const range=nearestPoliceDistance(file,s.now,place,[file.leadOfficer,...(file.units||[])]);
 assert.ok(range<=SURRENDER_RANGE, 'range '+range);
 command(s,'owner','surrender');
 assert.equal(file.stage,'criminalHold');
 const ui=read('site/city2d-armory-ui.js');
 assert.match(ui,/正在停下配合/);
 assert.match(ui,/正在同步，马上停下配合/);
 assert.match(ui,/SURRENDER_RANGE/);
 assert.match(ui,/result\?\.error\)notice\(result\.error\)/);
 assert.match(read('development/society/armory.mjs'),/SURRENDER_RANGE/);
 assert.match(read('site/city2d.js'),/\['fire','throw','strike','reload','surrender','police'\]/);
});

test('equipped catalog guns resolve a held model and keep a visible CS2 silhouette',()=>{
 assert.equal(isCatalogWeapon({model:'ak47'}),true);
 assert.ok(heldWeaponScale({model:'ak47'})>=0.60);
 const ui=read('site/city2d-armory-ui.js');
 const js=read('site/city2d.js');
 const eye=read('site/city2d-perspective.js');
 assert.match(ui,/raw\.model\?raw:\{\.\.\.raw,model:selected\}/);
 assert.match(ui,/if\(spec&&spec\.kind!=='vehicle'\)return \{model:selected/);
 assert.match(ui,/touchOptimistic\(\{selected:spec\.id\}\)/);
 assert.match(ui,/drawSidearm\(ctx,item,\{age\}\)/);
 assert.match(js,/if\(item\)armory\.weapon\(ctx,item,facing,shot\)/);
 assert.match(js,/canvas\.dataset\.heldWeapon=item\?\.model/);
 assert.match(eye,/drawCatalogWeapon\(ctx,item,\{age\}\)/);
 assert.match(read('site/city2d-weapon-art.js'),/export function drawCatalogWeapon/);
});
