import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const style=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const read=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function scene({inside=false,follow=false,flying=false,ready=true,modal=false,walking=false}={}){
 const elements=new Map(),node=id=>{
  if(!elements.has(id))elements.set(id,{dataset:{},textContent:''});
  return elements.get(id)
 };
 const path=walking?['actual segment']:[];
 const frame=vm.createContext({node,path,flying,ready,modal,inside,compass(){},resize(){},worldViewport:{classList:{contains:k=>k==='flying'&&flying,remove(){}}},$:node,
  canvas:node('map'),document:{querySelector:()=>modal}});
 vm.runInContext(`let yaw=0,railYawOffset=0,lastPaint='',perspective=null,waypoint={};
 let trainRide=${follow?"{bearing:0}":"null"};
 const exterior=()=>trainRide&&!canvas.dataset.cabin,indoor=()=>inside,wrap=n=>((n%16)+16)%16,mapEntryPainted=ready;
 ${read('const canOrbit=','const pointers=')}
 const rail={${read(' track(route){',' railLife:async')}};
 const apply=(id)=>$(id).onclick(),state=()=>({yaw,route:path[0],point:[canvas.dataset.x,canvas.dataset.y],cabin:canvas.dataset.cabin})
 `,frame);
 const step=code=>vm.runInContext(code,frame);
 return {tap:id=>step('apply('+JSON.stringify(id)+')'),step,state:()=>JSON.parse(step('JSON.stringify(state())'))}
}
test('native control handlers turn left and right in both idle and active walking without dropping the route',()=>{
 for(const walking of [false,true]){
  const s=scene({walking});
  s.tap('turnLeft');assert.equal(s.state().yaw,15);
  s.tap('turnRight');assert.equal(s.state().yaw,0);
  s.tap('turnRight');assert.equal(s.state().yaw,1);
  s.tap('north');assert.equal(s.state().yaw,0);
  assert.equal(s.state().route,walking?'actual segment':undefined)
 }
});
test('rail exterior camera turns independently of frames and continues tracking the official ride; cabin stays flat',()=>{
 const s=scene({inside:true,follow:true});
 s.step('rail.track({bearing:3,playerX:510,playerY:770})');
 s.tap('turnRight');assert.deepEqual(s.state(),{yaw:4,point:[510,770]});
 s.step('rail.track({bearing:5,playerX:530,playerY:779})');
 assert.deepEqual(s.state(),{yaw:6,point:[530,779]});
 s.step("canvas.dataset.cabin='高铁'");
 s.tap('turnRight');assert.equal(s.state().yaw,6);assert.equal(s.state().cabin,'高铁');
 s.step('rail.track(null)');assert.equal(s.state().yaw,0)
});
test('unready, modal, indoor and flight states cannot invoke ground-map orbit',()=>{
 for(const blocked of [{ready:false},{modal:true},{inside:true},{flying:true}]){
  const s=scene(blocked);s.tap('turnRight');assert.equal(s.state().yaw,0)
 }
});
test('first-person official UI does not stop route and arrows retain independent 44px targets',()=>{
 assert.match(read('eyeToggle.onclick=','function labelOrbit'),/if\(!world63OwnerPlay\)stop\(\);\n  clearInput\(\);/);
 assert.match(style,/#orbit :is\(#turnLeft,#turnRight\)\{min-width:44px\}/);
});
