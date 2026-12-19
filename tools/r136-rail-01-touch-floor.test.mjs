import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {inside,blocker,terminalAccessCounter} from '../site/city2d-geometry.js';
import {terminals,hasOrdinaryRail,ordinaryRailGate} from '../site/city2d-hubs.js';
import {metro2Gate} from '../site/city2d-corridors.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function cut(a,b){const i=source.indexOf(a),j=source.indexOf(b,i+1);assert(i>=0&&j>i);return source.slice(i,j);}
const setup=cut('function subway(tile){','function walkBridge(');
const route=cut("  if(k==='transfer'&&inMetro()&&showTerminalWayfinding())","  if(k.startsWith('event-'))");
const pointer=cut('  if(!inside(a,b,[0,indoor()?0:world.top','\n};\naddEventListener');
const enter=new Function('tile','helper',String.raw`
 const {inside,blocker,terminalAccessCounter,hasOrdinaryRail,ordinaryRailGate,metro2Gate}=helper;
 let metro,room,x,y,floor,locationId,path=[],passage,output;
 const world63OwnerPlay=true,terminalGuideSign={x:181,y:409,box:[105,414,150,62]},flightGate=metro2Gate;
 const locNames={},guideLines={},store={exit:[0,0,'','',[341,495,158,60]]};
 const noop=()=>{},falseFn=()=>false,stop=noop,clearInput=noop,destinations=noop,refresh=noop,tell=noop;
 const inMetro=()=>locationId.startsWith('metro-'),indoor=inMetro,inStore=falseFn,hasTerminalGuide=()=>true,pois=()=>room;
 const showTerminalWayfinding=falseFn,showTerminalAccess=falseFn;
 const near=()=>Object.keys(room).find(k=>Math.hypot(x-room[k][0],y-room[k][1])<29);
 const walkable=(u,v)=>!blocker(locationId+':'+floor,u,v,{},true);
 const openTransit=(station,mode)=>output={station:station.name,mode},plan=(k,a,b)=>output={plan:k??null};
 function interact(){const k=near();if(!k||path.length)return;`+route+String.raw`}
 `+setup+String.raw`
 subway(tile);
 return {at:(u,v)=>{x=u;y=v},walkable,press:()=>{output=null;interact();return output}, moving:v=>{path=v?[1]:[]},
  tap:(a,b)=>{output=null;`+pointer+String.raw`;return output}};
 `);
test('walking floor at G101 plaza 01 gate responds exactly like E without changing 02, airport, or gate permissions',()=>{
 const helper={inside,blocker,terminalAccessCounter,hasOrdinaryRail,ordinaryRailGate,metro2Gate};
 for(const name of ['喜乐西站','云埠东站']){
  const terminal=terminals.find(s=>s.name===name),p=enter({key:561,terminal},helper);
  assert(p.walkable(420,247));
  p.at(420,247);assert.deepEqual(p.press(),{station:name,mode:'高铁'});
  assert.deepEqual(p.tap(420,247),{station:name,mode:'高铁'});
  assert.deepEqual(p.tap(420,249),{plan:null});
  p.moving(true);assert.deepEqual(p.tap(420,247),{plan:null});
  p.moving(false);p.at(420,250);assert.deepEqual(p.tap(420,247),{plan:null});
 }
 const terminal=terminals.find(s=>s.name==='喜乐西站'),p=enter({key:561,terminal},helper);
 p.at(420,305);assert.deepEqual(p.tap(420,305),{station:terminal.name,mode:'普通铁路'});
 const airport=enter({key:562,terminal:terminals.find(s=>s.mode==='航空')},helper);
 airport.at(420,247);assert.deepEqual(airport.tap(420,247),{plan:null});
});
