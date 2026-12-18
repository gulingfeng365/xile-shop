// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-camera-controls-keep-foot-guide.mjs
// Node-only replay of actual R136 camera-control, keyboard and walking controller code.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {journeyGuide,streetMovementInput,findFootPath} from '../site/city2d-journey-guide.js';
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
let map=read('city2d.js');const html=read('open-world.html');
if(!map.includes("The preview's native Escape")){
 const doc=JSON.parse(readFileSync(new URL('../development/release/r135-walk-public-preview-escape.json',import.meta.url),'utf8'));
 for(const {old,next} of doc.assets.find(a=>a.path==='/city2d.js').edits){
  assert.equal(map.split(old).length,2);map=map.replace(old,next)
 }
}
assert.match(html,/<button id="turnLeft"[^>]+title="向左转（Q）"/);
assert.match(html,/<button id="turnRight"[^>]+title="向右转（C）"/);
assert.match(html,/<button id="north"[^>]+title="回正视角（X）"/);
assert.match(html,/<button id="eyeToggle" type="button"/);
const piece=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return map.slice(i,j)};
const tools=piece('let closeViewTools=()=>{},mapPresentation=null;','let eyeTicket=0;');
const orbit=piece('const canOrbit=','const pointers=new Map();');
const immersive=piece('let eyeTicket=0;','// Travel and camera are separate').replace(
 "await import('./city2d-perspective.js?v=r75')",'await fakePerspectiveModule()');
assert.ok(immersive.includes('await fakePerspectiveModule()'),'only lazy renderer adapter is mocked');
const kStart=map.indexOf("addEventListener('keydown',e=>{\n  if(e.target===document.activeElement");
const kEnd=map.indexOf("addEventListener('keyup',",kStart);
assert.ok(kStart>=0&&kEnd>kStart);
const keyboard=map.slice(kStart,kEnd);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const start=[7843803,8347570],end=[7844110,8347480];
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const points=findFootPath(start,end,{width:world.w,passable:walkable,edgePassable:(x,y,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));for(let k=0;k<=n;k++)if(!walkable(x+(u-x)*k/n,y+(v-y)*k/n))return false;
 return true
}});
assert.ok(points.length>5);
const create=Function('f',`
 const {journeyGuide,streetMovementInput,points,start,end}=f;
 class Button {
  constructor(tagName='BUTTON'){this.tagName=tagName;this.attributes=new Map();this.hidden=false}
  setAttribute(k,v){this.attributes.set(k,v)}
  getAttribute(k){return this.attributes.get(k)}
  hasAttribute(k){return this.attributes.has(k)}
  toggleAttribute(k,v){if(v)this.attributes.set(k,'');else this.attributes.delete(k)}
  getClientRects(){return [true]}
  focus(){document.activeElement=this}
  before(p){elements.set(p.id,p)}
  addEventListener(){}
  closest(selector){return selector.split(',').some(s=>s==='#'+this.id||s==='#orbit'&&['turnLeft','turnRight','north'].includes(this.id))?this:null}
 }
 const elements=new Map(['zoom','turnLeft','turnRight','north','eyeToggle'].map(id=>[id,Object.assign(new Button(),{id})]));
 const listeners=new Map(),docListeners=new Map();
 const listen=(list,name,cb)=>{if(!list.has(name))list.set(name,[]);list.get(name).push(cb)};
 const addEventListener=(name,cb)=>listen(listeners,name,cb);
 const document={activeElement:null,fullscreenElement:null,createElement:()=>new Button(),querySelector:()=>null,
  addEventListener:(n,cb)=>listen(docListeners,n,cb),exitFullscreen:async()=>{document.fullscreenElement=null}};
 const worldViewport=new Button('SECTION');worldViewport.closest=()=>null;
 worldViewport.dispatchEvent=()=>{};worldViewport.classList={contains:()=>false,add(){},remove(){}};
 worldViewport.requestFullscreen=async()=>{document.fullscreenElement=worldViewport};
 const $=id=>elements.get(id),eyeToggle=$('eyeToggle'),eye=new Button('CANVAS');
 let stick=[0,0],down=new Set(),yaw=0,railYawOffset=0,perspective=null,dir=1,lastPaint='',turns=[],walk=points.map(p=>p.slice()),marker=null,states=[];
 let [x,y]=start;let dropped=0,compasses=0,jumps=0;
 const mapEntryPainted=true,world63OwnerPlay=true,car=null,cab=null,bridgeRide=null,passage=null,waypoint={};
 const pickingDestination=false,trainRide=null,eyecam={heading:()=>0,turn:n=>turns.push(n),dispose(){}};
 const fakePerspectiveModule=async()=>({perspectiveView:()=>eyecam});
 const figure={},angle=()=>0,wrap=n=>((n%16)+16)%16,indoor=()=>false,exterior=()=>false;
 const compass=()=>{compasses++},leverInput=()=>false,paused=()=>false,tell=()=>{};
 const clearInput=()=>{down.clear();stick=[0,0]},stop=()=>{dropped++},jump=()=>{jumps++};
 const guide=journeyGuide({atPlatform:()=>Math.hypot(x-end[0],y-end[1])<16,currentPosition:()=>[x,y],
  canWalk:()=>true,startWalk:()=>walk,walkActive:v=>v===walk&&walk.length>0,stopWalk:()=>{dropped++},
  setMarker:m=>{marker=m},clearMarker:()=>{},publish:next=>states.push(next?.state)});
 const transitGuide=guide;
 guide.start({name:'石桥邮局'},'步行',{x:end[0],y:end[1]});
 ${tools}
 ${orbit}
 ${immersive}
 ${keyboard}
 function key(code,target=$('viewToolsToggle')){
  const e={key:code==='Escape'?'Escape':code,code,target,repeat:false,
   preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stopped=true}};
  for(const listener of listeners.get('keydown')??[]){listener(e);if(e.stopped)break}
 }
 function phone(id){
  const button=$(id);button.focus();
  for(const listener of docListeners.get('pointerdown')??[])listener({target:button});
  return button.onclick()
 }
 function tick(move=true){
  const manual=streetMovementInput(stick,down).some(Boolean);
  guide.tick({manual});
  if(move&&!manual&&states.at(-1)==='walking'&&walk.length)[x,y]=walk.shift();
  return manual
 }
 return {key,phone,tick,read:()=>({x,y,yaw,path:walk,marker,states,dropped,compasses,jumps,perspective,turns,
  expanded:$('viewToolsToggle').getAttribute('aria-expanded')})};
`);
const session=create({journeyGuide,streetMovementInput,points,start,end});
const base=session.read();
assert.equal(base.states.at(-1),'walking');
session.phone('viewToolsToggle');assert.equal(session.read().expanded,'true');
session.phone('turnLeft');assert.equal(session.read().yaw,15);
assert.equal(session.tick(),false);assert.notDeepEqual([session.read().x,session.read().y],start);
session.phone('turnRight');assert.equal(session.read().yaw,0);
session.key('KeyC');assert.equal(session.read().yaw,1);assert.equal(session.tick(),false);
session.key('KeyQ');session.key('KeyX');assert.equal(session.read().yaw,0);
session.key('Space');assert.equal(session.read().jumps,0);assert.equal(session.tick(),false);
session.key('Escape');assert.equal(session.read().expanded,'false');assert.equal(session.read().dropped,0);
await session.phone('eyeToggle');assert.ok(session.read().perspective);
session.key('KeyQ');session.key('KeyC');assert.deepEqual(session.read().turns,[-.36,.36]);
assert.equal(session.tick(),false);await session.phone('eyeToggle');assert.equal(session.read().perspective,null);
assert.strictEqual(session.read().path,base.path);assert.strictEqual(session.read().marker,base.marker);
assert.equal(session.read().states.at(-1),'walking');assert.equal(session.read().dropped,0);
session.key('KeyW');assert.equal(session.tick(false),true);
assert.equal(session.read().states.at(-1),'directions');assert.equal(session.read().dropped,1);
console.log(JSON.stringify({nativeControlIds:['viewToolsToggle','turnLeft','turnRight','north','eyeToggle'],
 keyboard:['Q','C','X','Space','Escape'],ordinaryPathRetained:true,manualWStillTakesOver:true,isoRenderer:'stub',nativeBrowser:false}));
