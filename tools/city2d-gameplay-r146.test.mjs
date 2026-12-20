import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {
 applyHeldWeaponTransform,catalogMuzzle,drawCatalogWeapon,heldWeaponWorldMuzzle,
 weaponSilhouetteKey,WEAPON_HAND
} from '../site/city2d-weapon-art.js';
import {sampleNpcStreetMobility,npcCarOverlaps} from '../site/city2d-npc-street-mobility.js';
import {fireJoystickZone,FIRE_TRIGGER_RATIO} from '../site/city2d-combat-controls.js';
import {parkingBays} from '../site/city2d-streets.js';

function recorder(){
 const ops=[];
 return {
  ops,
  translate(x,y){ops.push(['translate',x,y])},
  rotate(a){ops.push(['rotate',a])},
  scale(x,y){ops.push(['scale',x,y])}
 };
}

test('held weapons translate to the palm before rotating or mirroring',()=>{
 for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2,2.4,-2.4]){
  const ctx=recorder();
  const face=Math.cos(angle)<0?-1:1;
  applyHeldWeaponTransform(ctx,{angle,face});
  assert.equal(ctx.ops[0][0],'translate');
  assert.equal(ctx.ops[0][1],face*WEAPON_HAND.x);
  assert.equal(ctx.ops[0][2],WEAPON_HAND.y);
  assert.equal(ctx.ops[1][0],'rotate');
 }
 const idle=recorder();
 applyHeldWeaponTransform(idle,{angle:null,face:-1});
 assert.deepEqual(idle.ops[0],['translate',-WEAPON_HAND.x,WEAPON_HAND.y]);
});

test('world muzzle stays near the hand and follows aim left and right',()=>{
 const pos={x:100,y:200};
 const item={model:'ak47'};
 const right=heldWeaponWorldMuzzle(pos,item,0,1,1000);
 const left=heldWeaponWorldMuzzle(pos,item,Math.PI,-1,1000);
 const up=heldWeaponWorldMuzzle(pos,item,-Math.PI/2,1,1000);
 assert.ok(right.x>pos.x+WEAPON_HAND.x);
 assert.ok(Math.abs(right.y-(pos.y+WEAPON_HAND.y))<3);
 assert.ok(left.x<pos.x-WEAPON_HAND.x);
 assert.ok(up.y<pos.y+WEAPON_HAND.y);
 const gripRight=Math.hypot(right.x-(pos.x+WEAPON_HAND.x),right.y-(pos.y+WEAPON_HAND.y));
 const [mx]=catalogMuzzle(item,1000);
 assert.ok(Math.abs(gripRight-Math.abs(mx))<1.2);
});

test('catalog weapons keep distinct CS2-style silhouette keys and matching muzzles',()=>{
 const models=['ak47','m4a4','famas','aug','glock18','deagle','mp9','p90','nova','sawedoff','awp','m249','knife','katana'];
 const keys=models.map(model=>weaponSilhouetteKey({model}));
 assert.equal(new Set(keys).size,models.length);
 const ak=catalogMuzzle({model:'ak47'});
 const pistol=catalogMuzzle({model:'glock18'});
 const awp=catalogMuzzle({model:'awp'});
 const knife=catalogMuzzle({model:'knife'});
 assert.ok(awp[0]>ak[0]);
 assert.ok(ak[0]>pistol[0]);
 assert.ok(pistol[0]>knife[0]*0.4);
 const drawn=drawCatalogWeapon.length;
 assert.equal(typeof drawn,'number');
});

test('NPC private cars skip occupied P bays and yield to lane traffic',()=>{
 const tile={key:'1-1',x:0,y:0,dy:0,boxes:[],trees:[]};
 const bays=parkingBays(tile);
 assert.ok(bays.length>=1);
 const taken=bays.map(bay=>({x:bay.x,y:tile.y+bay.y,heading:bay.dir===1?0:Math.PI,halfLength:43,halfWidth:18}));
 const blocked=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms:0,occupied:taken});
 assert.equal(blocked.cars.length,0);

 const free=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms:0,occupied:[]});
 assert.equal(free.cars.length,1);
 const parked=free.cars[0];
 const otherBay=taken.find(bay=>Math.hypot(bay.x-parked.x,bay.y-parked.y)>20);
 assert.equal(npcCarOverlaps(parked,otherBay),false);

 let yielded=false,drove=false;
 const laneCar={x:parked.x+40,y:tile.y+316,heading:0,halfLength:43,halfWidth:18};
 for(let ms=7000;ms<17000;ms+=400){
  const sample=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,occupied:[laneCar]});
  if(!sample.cars[0])continue;
  drove=true;
  if(sample.cars[0].yielding)yielded=true;
  assert.equal(npcCarOverlaps(sample.cars[0],laneCar,2),false,JSON.stringify({ms,car:sample.cars[0],laneCar}));
 }
 assert.equal(drove,true);
 assert.equal(yielded,true);
});

test('compact combat pads keep a usable aim band and the fire joystick stays above other HUD',async()=>{
 assert.equal(FIRE_TRIGGER_RATIO,0.45);
 const compact=fireJoystickZone({dx:12,dy:0,radius:36});
 assert.equal(compact.zone,'aim');
 const css=await readFile(new URL('../site/city2d.css',import.meta.url),'utf8');
 const ui=await readFile(new URL('../site/city2d-armory-ui.js',import.meta.url),'utf8');
 assert.match(css,/#combatFire:not\(\[hidden\]\)\{display:block\}/);
 assert.match(css,/body\[data-world63-owner-play\] \.world\.combat-armed:not\(\.eye-level\)\{--pad:98px\}/);
 assert.match(css,/#combatFire\{[^}]*z-index:7/);
 assert.match(ui,/applyHeldWeaponTransform/);
 assert.match(ui,/heldWeaponWorldMuzzle/);
 assert.doesNotMatch(ui,/ctx\.rotate\(angle\);\n   if\(face<0\)ctx\.scale\(1,-1\);\n   ctx\.translate\(7\.5/);
});
