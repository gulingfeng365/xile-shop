import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {g102CabinEnds,g102NearbyAisleEnd,isG102CabinLeg} from '../site/city2d-g102-cabin.js';
import {blocker} from '../site/city2d-geometry.js';
import {railMotionProtocol,railwayPassage,transitCabinLocation} from '../site/city2d-rail-resume.js';
import {cabinScene} from '../site/city2d-terminal.js';
const text=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const tag=text.indexOf("guide.dataset.g102AisleGuide");
const start=text.lastIndexOf('     if(isG102CabinLeg(leg)){',tag);
const end=text.indexOf('     if(line.path.length===2',tag);
assert.ok(start>=0&&end>start);
const setup=new Function('d',`
 const {state,leg,seat,g102NearbyAisleEnd,isG102CabinLeg,railwayPassage}=d,line=leg.line;
 const game={get dataset(){return state.dataset}},details=[];
 const railRecord=()=>state.record,clock=()=>state.motion,position=()=>state.position;
 const restore={windowSide:()=>state.window};
 const resting=()=>state.record?.railJourney?.id===seat.id?state.record.railJourney:null;
 const add=(parent,tag,textContent,onclick)=>{const node={tag,textContent,onclick,dataset:{},setAttribute(){}};parent.push(node);return node};
 const btn=(p,t,f)=>add(p,'button',t,f);let paintAisleGuide;
 `+text.slice(start,end)+`return {details,paint:()=>paintAisleGuide?.(clock())}`);
function triangles(leg){
 const outcomes=[],trace=[];
 const base={fillStyle:null,beginPath(){trace.length=0},moveTo(x,y){trace.push([x,y])},lineTo(x,y){trace.push([x,y])},
  fill(){if(this.fillStyle==='#eef7bc')outcomes.push([...trace])}};
 const c=new Proxy(base,{get:(o,k)=>o[k]??(()=>{})});
 cabinScene(c,leg,1);return outcomes
}
test('G102 actual end control renders an accessible one-car aisle, never moving, switching train or creating another car',()=>{
 const line=connections.find(r=>r.name==='G102'&&r.mode==='高铁');
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  const leg={line,from,to},j={id:'isolated-cabin',line:line.name,from,to,generation:1,motionProtocol:railMotionProtocol,
   departMotion:1000,arriveMotion:1000+line.seconds*1000};
  const state={dataset:{cabin:'高铁'},position:[420,280],window:0,motion:5000,record:{generation:1,railJourney:j,railHistory:[]}};
  const room=transitCabinLocation('高铁','G102',from,to)+':1';
  const [a,b]=g102CabinEnds;
  for(let y=a.point[1];y<=b.point[1];y++)assert.equal(blocker(room,420,y,null,true),undefined,'full aisle path crosses only real walkable interior');
  for(const p of [a,b])assert.equal(blocker(room,420,p.lineY,null,true),'stone','line itself is not an adjacent carriage entrance');
  const ui=setup({state,leg,seat:j,g102NearbyAisleEnd,isG102CabinLeg,railwayPassage});
  const [hint,btn]=ui.details;
  assert.equal(triangles(leg).length,0);
  assert.equal(btn.hidden,true);
  for(const p of [a,b]){
   state.position=[...p.point];ui.paint();assert.equal(btn.hidden,false);
   const saved=JSON.stringify(state);
   btn.onclick();
   assert.equal(leg.cabinAisleGuide,p===a?8:1);
   assert.match(hint.textContent,/端线外没有可进入的车厢/);
   const arrows=triangles(leg);
   assert.ok(arrows.length>1);assert.equal(Math.sign(arrows[0][1][1]-arrows[0][0][1]),p===a?1:-1);
   assert.equal(JSON.stringify(state),saved);
   state.position=[420,280];ui.paint();btn.onclick();
   assert.equal(triangles(leg).length,0);
  }
  for(const reject of [
   {window:1},{dataset:{}},{motion:NaN},{motion:j.arriveMotion},
   {record:{...state.record,generation:2}},
   {record:{...state.record,railHistory:[{id:j.id,generation:j.generation,to}]}}]){
   state.position=[...a.point];ui.paint();btn.onclick();assert.equal(leg.cabinAisleGuide,8);
   const saved={...state};Object.assign(state,reject);ui.paint();btn.onclick();
   assert.ok(btn.hidden&&btn.disabled,JSON.stringify(reject));
   assert.equal(triangles(leg).length,0);Object.assign(state,saved);
  }
 }
 const k=connections.find(r=>r.name==='K102');
 assert.equal(g102NearbyAisleEnd({line:k,from:k.path[0],to:k.path[1]},420,68),null);
});
