import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {boulevard,xinglinTramPlaqueAt} from '../site/city2d-boulevard.js';
import {stations,corridor,shapeAvenue,pavement} from '../site/city2d-corridors.js';
import {inside} from '../site/city2d-geometry.js';
import {tramPlatformAnchor} from '../site/city2d-transit.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const a=source.indexOf('  if(!inside(a,b,[0,indoor()?0:world.top'),b=source.indexOf("\n};\naddEventListener('keydown'",a);
assert(a>=0&&b>a);
const tap=new Function('t','a','b','rotation','fixture',String.raw`
 const {inside,xinglinTramPlaqueAt}=fixture,cam={a:rotation},world={top:0,w:15000000,h:15000000,at:()=>t};
 const indoor=()=>false,pois=()=>t.stops,inStore=()=>false,near=()=>false,plan=(key,x,y)=>{result={key,x,y}};
 const path=[];let result;
 `+source.slice(a,b)+';return result');

function ground(station){
 const road=corridor(station.i,station.j);
 const tile={key:241552488,x:7899360,y:8348960,stops:{},lots:[]};
 shapeAvenue(tile,station.i,station.j,road);
 return tile
}
function paint(tile,flat){
 let dx=0,dy=0;const frames=[],found=[];
 const render=new Proxy({save:()=>frames.push([dx,dy]),restore:()=>{[dx,dy]=frames.pop()},
  translate:(x,y)=>{dx+=x;dy+=y},roundRect:(x,y,w,h)=>{if(w===75&&h===31)found.push([x+dx,y+dy,w,h])}},
  {get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>(t[k]=v,true)});
 boulevard(render,tile,flat);return found
}
test('painted north T1 plaque fringe selects existing official Xinglin Academy footpoint, not the south or a hidden view',()=>{
 const academy=stations.find(s=>s.name==='杏林书院'),tile=ground(academy),key='tram-'+tile.key;
 const [plaque]=paint(tile,false);
 assert.deepEqual(plaque,[522,pavement(true,-1)-63,75,31]);
 assert.equal(paint(tile,true).length,0);
 const [x,y]=plaque,edge=[tile.x+x+3,tile.y+y+12],centre=[tile.x+x+35,tile.y+y+15];
 const fixture={inside,xinglinTramPlaqueAt};
 assert.equal(inside(...edge,tile.stops[key][4]),false,'painted left edge was outside the original station picker');
 assert.equal(tap(tile,...edge,0,fixture).key,key);
 assert.equal(tap(tile,...centre,0,fixture).key,key);
 assert.equal(tap(tile,...edge,Math.PI/8,fixture).key,undefined);
 const south=[edge[0],tile.y+pavement(true,1)];
 assert.notEqual(tap(tile,...south,0,fixture).key,key);
 assert.deepEqual(tramPlatformAnchor(academy,tile),{id:key,x:7899922,y:8349061});
 assert.equal(tap(ground(stations.find(s=>s.name==='杏林广场')),...edge,0,fixture).key,undefined);
 const noFoot={...tile,stops:{}};
 assert.equal(xinglinTramPlaqueAt(noFoot,...edge,false),null);
});
