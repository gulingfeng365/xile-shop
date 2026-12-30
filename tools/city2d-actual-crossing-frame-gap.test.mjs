import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {overlaps,contains,streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetRow} from '../site/city2d-grid.js';
import {flows,roadVehicleFootprint,stationaryRoadOverlap,createRoadClearance} from '../site/city2d-traffic.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

// Execute the actual narrow pure host helper. The full game's DOM and
// authentication are intentionally not activated by a source regression.
const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const helper=source.match(/function crossingWalkers\([\s\S]*?(?=\n\/\/ Only expand the ambient crossing sample)/)?.[0];
assert.ok(helper,'actual crossing frame source');
const crossingWalkers=Function(helper+';return crossingWalkers')();
const sameScene=helper.includes('function sameCrossingScene')?Function(helper+';return sameCrossingScene')():()=>true;

// Twelve actual sealed mixed-map blocks from the real YX map.
// The real crossing at 9405·11561 is not a custom rectangle or NPC route.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const base=expand(region(simulate(0)),0,()=>{}),ground=streetGround(area,base),tiles=new Map();
const world=Object.assign(Object.create(base),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j,q=ground.lookup(i,j);
 if(!q.changed)return q.tile;if(!tiles.has(k))tiles.set(k,measuredTile(ground,area,i,j));return tiles.get(k)
}});
const tile=world.at(streetX(9405),streetY(11561)),roadTiles=[];
for(let i=9404;i<9408;i++)for(let j=11560;j<11564;j++){const q=world.at(streetX(i),streetY(j));if(q?.rebuild)roadTiles.push(q)}
const placeAt=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const fp=v=>({...roadVehicleFootprint(v),level:'surface',kind:'car',route:v.route});
function foot(x,y){return {x,y,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface',id:'local-observed-fixture'}}
const painted=(p,elapsed,local=true)=>crossingWalkers([p],elapsed,placeAt,local);
for(const [t,id,x,y] of [[820,'v9405/11561/-1',7900656,8324516],[830,'v9405/11561/1',7900584,8324204]])test('actual measured crossing '+id+': 350ms frame gap cannot drop the painted pedestrian and admit an overlap',()=>{
 assert.ok(tile.rebuild);assert.equal(placeAt(x,y),'zebra');
 const first=flows(tile,t).find(v=>v.route===id),target=roadTiles.flatMap(k=>flows(k,t+350)).find(v=>v.route===id);
 assert.ok(first&&target,'actual nominal source provides both poses');
 const p=foot(x,y),actual=painted(p,16)[0];assert.ok(actual);
 assert.equal(stationaryRoadOverlap(fp(first),actual),false,'actual road car had not hit the foot before the dropped frame');
 const run=createAmbientMotion(),keep=createRoadClearance(),args={world,footprint:fp,isVisible:()=>true,resumeGround:()=>true};
 const initial=run(keep([first],[actual],t,fp,null,world),t,{...args,solid:[actual]});
 assert.equal(initial.length,1);
 const delayed=painted(p,350);let moved=run(keep([target],delayed,t+350,fp,null,world),t+350,{...args,solid:delayed})[0];
 assert.ok(moved);
 assert.equal(stationaryRoadOverlap(fp(moved),actual),false,'visible car penetrated pedestrian after a delayed frame');
 assert.equal(delayed.length,1,'retain one single actually painted foot for this capped frame');
 assert.equal(moved.route,id);
 assert.equal(delayed[0].x,x);assert.equal(delayed[0].y,y);
 const held=moved.y;
 // New frame has a fresh, empty crossing sample. No stale point survives.
 for(let n=1;n<=30;n++){
  const now=t+350+n*50,next=roadTiles.flatMap(k=>flows(k,now)).find(v=>v.route===id);
  const q=run(keep(next?[next]:[],[],now,fp,null,world),now,{...args,solid:[]}).find(v=>v.route===id);
  if(q){assert.ok((q.y-moved.y)*first.d>=-.001);moved=q}
 }
 assert.ok((moved.y-held)*first.d>30,'car resumes after fresh crossing clearance, not a phantom permanent obstacle')
});
test('same painted scene only: no stale role, room, world or negative-time carry',()=>{
 const p=foot(7900656,8324516),a={world,room:'street',scope:'fixture-a'};
 assert.equal(sameScene(a,{...a}),true);
 assert.equal(sameScene(a,{...a,scope:'fixture-b'}),false);
 assert.equal(sameScene(a,{...a,room:'indoor'}),false);
 assert.equal(sameScene(a,{...a,world:{}}),false);
 assert.equal(sameScene({...a,scope:null},{...a,scope:null},350),false);
 assert.equal(sameScene({...a,scope:null},{...a,scope:null},16),true);
 assert.deepEqual(painted(p,350,false),[]);
 assert.deepEqual(painted(p,-1),[]);
 assert.deepEqual(painted(p,350,true).map(q=>[q.x,q.y,q.halfLength,q.halfWidth]),[[p.x,p.y,8.25,8.25]]);
 assert.deepEqual(painted({...p,level:'underpass'},350,true),[]);
 assert.match(source,/sameCrossingScene\(lastFootScene,footScene,elapsed\)/,'runtime uses the exact scene guard');
});
