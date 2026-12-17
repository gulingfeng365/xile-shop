import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
process.env.CITY_NATIONAL='1';
const [{simulate,region},{expand},{streetTop,coreI,coreJ,anchors},{blockArt},{assignedLandscape}]=await Promise.all([
 import('../site/city2d-region.js'),import('../site/city2d-roam.js'),import('../site/city2d-grid.js'),
 import('../site/city2d-art.js'),import('../site/city2d-landscape.js')]);
const terrain=JSON.parse(readFileSync(new URL('../design/world/terrain.json',import.meta.url)));
const world=expand(region(simulate(12)),12,()=>{});
const load=(x,y)=>world.at(Math.floor(x*24000/840)*840+3,streetTop(Math.floor(y*24000/720))+3);
test('all original GEO cells have a stable packed source record; unsurveyed water is not back-filled',()=>{
 execFileSync(process.execPath,['tools/build-city2d-landscape.mjs','--check'],{cwd:new URL('..',import.meta.url)});
 const kinds=new Set();
 for(const {x,y,crop} of terrain){
  const a=assignedLandscape(x,y);
  assert.equal(a.crop,crop);
  assert.equal(a,assignedLandscape(x+.9,y-.9));
  kinds.add(a.kind);
 }
 assert.equal(kinds.size,8);
 for(const p of [[-4,20],[0,0],[730,688],[732,40],[NaN,1]])assert.equal(assignedLandscape(...p),null);
});
test('exact national world projects distinct coast, marsh, floodplain, woodland, conifer, highland, ice and arid ground palettes',()=>{
 const paint=[];
 global.document={createElement(){return {getContext(){return new Proxy({},{
  get(o,k){return o[k]??(k==='fill'?()=>paint.push(o.fillStyle):()=>{})}
 })}}}};
 const anchorsByKind=new Map();
 for(let i=0;i<terrain.length;i+=19){
  const {x,y}=terrain[i],terrainStyle=assignedLandscape(x,y),tile=load(x,y);
  if(!terrainStyle||!tile?.rural||tile.avenue||tile.harbor||tile.lake||tile.place||tile.water)continue;
  assert.equal(tile.landscape,terrainStyle);
  anchorsByKind.set(terrainStyle.kind,tile);
  if(anchorsByKind.size===8)break;
 }
 assert.equal(anchorsByKind.size,8);
 assert.equal(new Set([...anchorsByKind.values()].map(tile=>{
  paint.length=0;
  blockArt(tile,true,.5);
  return paint[0];
 })).size,8);
 // Every existing seat is loaded from shared game geometry; new palette has
 // no bearing on the door/stops/road contract. Silver named lake stays exact.
 for(const [i,j] of anchors){
  const tile=world.at(i*840+3,streetTop(j)+3);
  assert.ok(tile?.stops&&tile.boxes.length);
 }
 const lake=world.at((coreI+1)*840+3,streetTop(coreJ+1)+3);
 assert.ok(lake.lake&&lake.water&&lake.stops['湖心桥']);
});
