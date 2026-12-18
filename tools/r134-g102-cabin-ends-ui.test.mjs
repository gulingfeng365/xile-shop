import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const clean=s=>s.replace(/^import .*;\n/mg,'').replace(/^export /mg,'');
function fields(path,expr,params={}){
 return new Function(...Object.keys(params),clean(source(path))+'\nreturn '+expr)(...Object.values(params))
}
const rail=fields('site/city2d-rail-resume.js','{transitCabinLocation,railCameraControls,g102JourneyNeighbor,g102RestSeat}');
const g102=fields('site/city2d-g102-cabin.js','{g102Rows,g102WindowApproaches,isG102CabinLeg,isG102CabinRoom,nextG102CabinYaw,g102NearbyWindow}',rail);
const ends=fields('site/city2d-g102-cabin-ends.js','{g102CabinEndKey,g102CabinEndYaw}',{...rail,...g102});
const orbit=source('site/city2d-orbit.js');
const cameraPiece=orbit.slice(orbit.indexOf('export function rotate('),orbit.indexOf('export function hitFace('));
const camera=new Function('skylineReach',clean(cameraPiece)+'\nreturn camera')(0);
const city=source('site/city2d.js'),transit=source('site/city2d-transit.js');
const cityBody=city.slice(city.indexOf('function boardPassenger(leg){'),city.indexOf('// A station name or the nearest city'));
const keyStart=transit.indexOf(" document.addEventListener('keydown',e=>{",transit.indexOf(' let turnRail;'));
const keyboard=transit.slice(keyStart,transit.indexOf(' let frame,trip',keyStart));
const railStart=transit.indexOf('  if(railRide){\n   const alignment=railAxes.find');
const railHudBody=transit.slice(railStart,transit.indexOf('else if(!flightHud&&transitSize',railStart));

class FixtureElement extends EventTarget{
 constructor(tagName='BUTTON'){super();this.tagName=tagName;this.dataset={};this.attributes={};this.children=[];this.classList={add(){},remove(){},toggle(){}}}
 setAttribute(k,v){this.attributes[k]=v}
 removeAttribute(k){delete this.attributes[k]}
 append(...nodes){this.children.push(...nodes)}
 prepend(node){this.children.unshift(node);this.children=this.children.filter((q,i)=>q!==node||i===0)}
 contains(node){return node===this||this.children.some(q=>q.contains(node))}
 focus(){}
}
function setup([from,to]){
 const vars={
  game:new FixtureElement('CANVAS'),hud:new FixtureElement('ASIDE'),panel:new FixtureElement('SECTION'),
  worldViewport:new FixtureElement('DIV'),stops:new Map([[from,{}]]),leg:{line:{mode:'高铁',name:'G102',color:'#fff'},from,to},
  railAxes:[{name:'G102'}],consist:{cars:8,pitch:11},...rail,...g102,...ends
 };
 vars.canvas=vars.game;
 vars.hud.append(vars.panel);
 const state={activeModal:false,paints:0,plan:0},doc=new EventTarget();doc.querySelector=()=>state.activeModal?new FixtureElement():null;
 const mockButton=(label,fn)=>{const b=new FixtureElement();b.textContent=label;b.onclick=fn;b.remove=()=>{};return b};
 const params={...vars,document:doc,railHud:{show(){}},formalVehicles:true,world63OwnerPlay:true,
  no:()=>{},button:mockButton,btn:(parent,label,fn)=>{const b=mockButton(label,fn);parent.append(b);return b},state};
 const code=`
  let car=null,path=[],nav='',passage=null,room,locationId='street',floor=1,x=0,y=0,lastPaint='',trainRide=true;
  const locNames={},guideLines={},paused=()=>state.paused===true,walkable=()=>true,roomKey=()=>locationId+':'+floor;
  const stop=no,clearInput=no,closePerspective=no,destinations=no,refresh=no,pad=no,tell=no,resize=no;
  ${cityBody}
  const restore=boardPassenger(leg),trip=[leg],line=leg.line,ordinary=false,railRide=true;
  let bearing=0,route,turnRail;
  const paintRailPosition=()=>state.paints++;
  ${keyboard}
  ${railHudBody}
  return {restore,state,
   stateOf:()=>({room:roomKey(),x,y,route,bearing,cabin:canvas.dataset.cabin,travelHeading:canvas.dataset.heading,yaw:restore.cabinYaw()}),
   move:(a,b)=>{x=a;y=b}
  }
 `;
 const runtime=new Function(...Object.keys(params),code)(...Object.values(params));
 return {...vars,doc,...runtime}
}
function press(doc,target,code,more={}){
 const e=new Event('keydown',{cancelable:true});
 Object.assign(e,{code,key:code,target0:target,...more});
 Object.defineProperty(e,'target',{get:()=>target});
 doc.dispatchEvent(e);return e.defaultPrevented
}
const stations=['喜乐西站','松泽湖站'];

test('R134 original G102 row geometry: 1 and 8 are the opposite visible screen directions',()=>{
 const first=g102.g102Rows[0].seats[0].box[1],last=g102.g102Rows.at(-1).seats[0].box[1];
 assert.deepEqual([first,last],[105,477]);
 for(const [angle,row] of [[0,first],[Math.PI,last]]){
  const c=camera(angle,420,290,400,320,1,-220,-130,false,0,true);
  assert.ok(c.point(200,30)[1]<290=== (row===first))
 }
});

test('existing same-ride HUD buttons and keys turn only inside; exterior controls retain original follow',()=>{
 for(const pair of [stations,[...stations].reverse()]){
  const f=setup(pair);
  f.game.dataset.heading='physical-angle';
  const [extCar,extTail]=f.panel.children.filter(q=>/车头|车尾/.test(q.textContent));
  assert.equal(extCar.textContent,'车头 · 1/8');
  assert.equal(extTail.textContent,'看车尾');
  assert.equal(press(f.doc,f.game,'Home'),false);
  extTail.onclick();assert.equal(f.stateOf().route.focus,7);
  extCar.onclick();assert.equal(f.stateOf().route.focus,0);
  f.restore.view(true);
  const before=f.stateOf(),paintCount=f.state.paints;
  assert.deepEqual([extCar.textContent,extTail.textContent],['看第 1 排端','看第 8 排端']);
  extTail.onclick();assert.equal(f.stateOf().yaw,180);
  assert.equal(press(f.doc,f.game,'Home'),true);assert.equal(f.stateOf().yaw,0);
  assert.equal(press(f.doc,extTail,'End'),true);assert.equal(f.stateOf().yaw,180);
  extCar.onclick();assert.equal(f.stateOf().yaw,0);
  assert.deepEqual(f.stateOf(),before);assert.equal(f.state.paints,paintCount);
  const input=new FixtureElement('INPUT');f.hud.append(input);
  assert.equal(press(f.doc,input,'End'),false);
  assert.equal(press(f.doc,new FixtureElement('BODY'),'End'),false);
  f.state.activeModal=true;assert.equal(press(f.doc,f.game,'End'),false);f.state.activeModal=false;
  const window=f.g102WindowApproaches[0];f.move(window.x,window.y);
  assert.equal(f.restore.window(window.side),true);assert.equal(press(f.doc,f.game,'End'),false);
  extTail.onclick();assert.equal(f.stateOf().yaw,0);assert.equal(f.stateOf().cabin,'高铁');
  f.restore.window(0);
  f.restore.view(false);assert.equal(extTail.textContent,'看车尾');assert.equal(press(f.doc,extTail,'Home'),false)
 }
});
