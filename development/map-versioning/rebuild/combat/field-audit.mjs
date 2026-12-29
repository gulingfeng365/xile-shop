// Exhaust the district directory and sample the four walls of real parcels.
// No writes to map files, accounts, stations or saved assets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {effectAt,facadeCondition,activeDamage,validDamage} from '../../../../site/city2d-rebuild-damage.js';
import {installArmoryMap,prepareArmoryField,fieldWall,stopThrow,commitField} from '../../../society/world63-armory-field.mjs';
const root=process.argv[2];
const read=k=>readFileSync(join(root,k));
const pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({read,pin,limit:8,cacheBlocks:8,acceptCandidate:true});
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const env={XL_MAP_296_ASSETS:{}};
installArmoryMap(env.XL_MAP_296_ASSETS,async()=>({view,original}));
const counts={revision:pin.revision,districts:0,buildings:0,walls:0,throws:0,chips:0,craters:0,repairs:0,materials:{}};
for(const ref of view.manifest.districts){
 const d=await view.district(ref.id,pin);
 const test=new Map();
 for(const block of d.blocks()){
  for(const lot of block.lots){
   if(!test.has(lot.spec.kind))test.set(lot.spec.kind,lot);
  }
  if(test.size>=2)break;
 }
 assert.ok(test.size,ref.id);
 for(const lot of test.values()){
  const {rect:[x,y,w,h],id}=lot,old=JSON.stringify(lot);
  for(const [side,[ex,ey,ux,uy]] of [[x,y+h/2,1,0],[x+w,y+h/2,-1,0],[x+w/2,y,0,1],[x+w/2,y+h,0,-1]].entries()){
   const spot={x:ex-ux*8,y:ey-uy*8,room:'street'};
   const cmd={type:'armory',op:'fire',dx:54*ux,dy:54*uy};
   await prepareArmoryField(env,cmd,spot,true);
   const wall=fieldWall(spot,cmd.dx,cmd.dy);
   assert.equal(wall.door,id,id);assert.equal(wall.face,side,id);
   assert.ok(Math.abs(wall.along*54-8)<.001);
   counts.walls++;
   counts.materials[wall.kind]=(counts.materials[wall.kind]??0)+1;
   const target=stopThrow(spot,{x:spot.x+cmd.dx,y:spot.y+cmd.dy,kind:'explosive'});
   assert.deepEqual([target.x,target.y,target.blocked],[ex,ey,wall.kind]);
   counts.throws++;
   const state={now:750000},e={...spot,at:state.now,kind:'shot',dx:ex-spot.x,dy:ey-spot.y,impact:{kind:wall.kind,x:ex,y:ey}};
   const mark={...e,key:'paint',item:{model:'glock18'}};
   commitField(state,spot,mark);assert.ok(validDamage(mark.surface));assert.equal(mark.surface.facades[0].door,id);
   assert.equal(mark.surface.crater,false);counts.chips++;
   const explosion={...e,key:'burst',item:{model:'leopard-2pl'}};
   commitField(state,spot,explosion);
   const rows=activeDamage(JSON.parse(JSON.stringify(state.combatSurface)),state.now,spot.room);
   assert.equal(rows.length,2);assert.equal(facadeCondition(rows,id).stage,3);assert.ok(effectAt(rows,ex,ey).speed<1);
   counts.craters++;
   const after=activeDamage(rows,explosion.surface.until,spot.room);
   assert.equal(facadeCondition(after,id).stage,0);assert.equal(effectAt(after,ex,ey).speed,1);
   counts.repairs++;
  }
  assert.equal(JSON.stringify(lot),old);assert.equal((await view.locate(id,pin)).id,id);
  counts.buildings++;
 }
 counts.districts++;
 if(counts.districts%32===0)console.error('checked',counts.districts);
}
assert.equal(counts.districts,296);
console.log(JSON.stringify(counts,null,2));
