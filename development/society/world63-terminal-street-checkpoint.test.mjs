import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicTerminalThreshold,streetReentryStatus,visualReturnMemory} from '../../site/city2d-visual-return.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {terminals} from '../../site/city2d-hubs.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';

const oldScope='a'.repeat(64),otherRole='b'.repeat(64),wrongUser='c'.repeat(64);
function setup(){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const station=name=>{
  const {i,j}=terminals.find(t=>t.name===name),tile=world.at(i*width,originY(j));
  const id='metro-'+tile.key,[x,y]=tile.stops[id];
  return {id,x,y};
 };
 const data=new Map(),storage=()=>({getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v)});
 const terminalAt=(id,x,y)=>publicTerminalThreshold(world,id,x,y,walkable,1);
 const memory=()=>visualReturnMemory({storage,walkable,terminalAt});
 return {world,walkable,station,data,memory};
}
test('physical Xile West terminal entry stores and restores its exterior instead of an older walk',()=>{
 const {world,walkable,station,data,memory}=setup(),m=memory(),p=station('喜乐西站');
 assert.equal(m.observe(oldScope),null);
 assert.equal(m.remember(...streetStops.home.slice(0,2),true),true);
 const entrance=publicTerminalThreshold(world,p.id,p.x+1,p.y,walkable);
 assert.deepEqual(entrance,{x:p.x,y:p.y,terminal:p.id,name:'喜乐西站'});
 assert.equal(m.rememberTerminal(entrance),true);
 assert.deepEqual([...data.values()].map(JSON.parse),[
  {version:1,mode:'national-63',scene:'terminal-threshold',floor:1,x:p.x,y:p.y,terminal:p.id}
 ]);
 const reload=memory();
 assert.equal(streetReentryStatus({clockReady:false,scope:null,pending:true}), 'waiting');
 assert.equal(reload.observe(null),null);
 assert.deepEqual(reload.observe(oldScope),entrance);
 assert.equal(reload.observe(wrongUser),null);
 assert.equal(reload.locked(),true);
 assert.equal(memory().observe(otherRole),null);
 assert.equal(memory().observe(wrongUser),null);
 // The regular exterior checkpoint replaces the label even at the same X,Y.
 assert.equal(m.remember(p.x,p.y,true),true);
 assert.deepEqual(memory().observe(oldScope),{x:p.x,y:p.y});
});
test('altered venue, floor, coordinates, unwalkable doorstep, and cabin records fail closed',()=>{
 const {world,walkable,station,data,memory}=setup(),m=memory();
 const p=station('喜乐西站'),air=station('喜乐银杏机场');
 const entrance=publicTerminalThreshold(world,p.id,p.x,p.y,walkable);
 m.observe(oldScope);m.rememberTerminal(entrance);
 const [[key,raw]]=data,parsed=JSON.parse(raw);
 assert.equal(publicTerminalThreshold(world,p.id,p.x+29,p.y,walkable),null);
 assert.equal(publicTerminalThreshold(world,p.id,p.x,p.y,()=>false),null);
 for(const delta of [{x:p.x+1},{terminal:air.id},{x:air.x,y:air.y},{floor:2},
                     {terminal:'detention-0'},{terminal:'metro-'+air.id},{scene:'train-cabin'},
                     {scene:'terminal-hall',x:420,y:250}]){
  data.set(key,JSON.stringify({...parsed,...delta}));
  assert.equal(memory().observe(oldScope),null,JSON.stringify(delta));
 }
 assert.deepEqual(publicTerminalThreshold(world,air.id,air.x,air.y,walkable),
  {x:air.x,y:air.y,terminal:air.id,name:'喜乐银杏机场'});
});
test('map wiring only checkpoints the existing walked entry and never enters a room on restore',()=>{
 const main=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 assert.equal([...main.matchAll(/\brecordTerminalThreshold\(k\);/g)].length,1);
 assert.match(main,/if\(k\.startsWith\('metro-'\)\)\{\s+recordTerminalThreshold\(k\);\s+subway\(world\.at\(x,y\)\)/);
 const restore=main.split('function resumeStreetView(){')[1].split('// Capture')[0];
 assert.match(restore,/candidate&&stable\)[\s\S]*?x=candidate\.x;y=candidate\.y/);
 assert.match(restore,/上次站内位置未恢复/);
 assert.doesNotMatch(restore,/subway\(|locationId\s*=|\bfloor\s*=|\.compete\(|openTransit\(|\bfetch\(/);
 assert.match(main,/if\(terminal\)rememberStreetView\(true\)/);
});
