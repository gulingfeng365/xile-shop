import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {stickFromDelta,stickGeometry,readStickGeometry} from '../site/city2d-map-hud.js';
const sizes=[72,88,92,96,106,112,120,168];
test('every pointer angle starts at zero, keeps direction, saturates and never overshoots the drawn ring',t=>{
 let samples=0;
 for(const sz of sizes){
  const g=stickGeometry(sz);
  for(let deg=0;deg<360;deg++){
   const theta=2*Math.PI*deg/360,cos=Math.cos(theta),sin=Math.sin(theta);
   let last=0;
   for(const r of [0,g.deadzone-.01,g.deadzone,g.deadzone+.01,(g.deadzone+g.maxTravel)/2,g.maxTravel,g.maxTravel*2,sz*4]){
    const a=stickFromDelta(r*cos,r*sin,g),v=Math.hypot(a.x,a.y);
    assert.ok(v+1e-12>=last && v<=1+1e-12);
    assert.ok(Math.abs(v-Math.min(1,Math.max(0,(r-g.deadzone)/(g.maxTravel-g.deadzone))))<1e-12);
    assert.ok(Math.abs(a.y*cos-a.x*sin)<1e-12);
    assert.ok(Math.abs(Math.hypot(a.knobX,a.knobY)-g.visualTravel*v)<1e-10);
    last=v;samples++;
   }
  }
 }
 for(const sz of [0,1,5,12,18,20])for(const v of [NaN,Infinity,-Infinity,0,6,900]){
  const m=stickFromDelta(v,0,stickGeometry(sz));
  assert.deepEqual([m.x,m.y,m.knobX,m.knobY],[0,0,0,0]);
 }
 t.diagnostic(JSON.stringify({sizes,samples,firstMovement72:stickFromDelta(6.01,0,stickGeometry(72)).x}))
});
const read=(name,path)=>readFileSync(path||new URL('../site/'+name,import.meta.url),'utf8');
const cut=(s,start,end)=>{const i=s.indexOf(start),j=s.indexOf(end,i+start.length);assert.ok(i>=0&&j>i,start);return s.slice(i,j)};
const city=read('city2d.js',process.env.STICK_CITY),practice=read('city2d-drive-practice.js',process.env.STICK_PRACTICE);
test('ordinary map and driving practice both accept only their own held pointer and release on all three endings',t=>{
 let points=0;
 for(const size of sizes)for(const end of ['pointerup','pointercancel','lostpointercapture']){
  const rect={left:12,top:43,width:size,height:size};
  const g=stickGeometry(size);
  const el={getBoundingClientRect:()=>rect,firstElementChild:{style:{}},setPointerCapture(id){this.id=id}};
  const input=(d,id=9)=>({pointerId:id,button:0,preventDefault(){},clientX:rect.left+size/2+d*.6,clientY:rect.top+size/2+d*.8});
  const map={stickPointer:null,stick:[0,0],stickEl:el,mapEntryPainted:true,stickViewport:{sync:()=>({geometry:g})},
   leverInput(){},rememberStreetView(){},stickFromDelta,readStickGeometry};
  runInNewContext(cut(city,'function release(){leverChoice=','// Follow the resident'),map);
  const drive={on:(node,event,fn)=>{node[event]=fn},stick:{...el},knob:{style:{}},stickFromDelta,stickGeometry};
  runInNewContext(cut(practice,' let pointer=null,axis=',' stick.oncontextmenu')+';globalThis.axisValue=()=>axis;',drive);
  el.onpointerdown(input(0));drive.stick.pointerdown(input(0));
  for(const d of [g.deadzone-.01,g.deadzone+.01,(g.maxTravel+g.deadzone)/2,g.maxTravel,g.maxTravel*3]){
   el.onpointermove(input(d));drive.stick.pointermove(input(d));
   const a=drive.axisValue(),x=map.stick[0],y=map.stick[1];
   assert.ok(Math.abs(a.x-x)<1e-12&&Math.abs(a.y-y)<1e-12);
   assert.ok(Math.abs(Math.hypot(x,y)-Math.min(1,Math.max(0,(d-g.deadzone)/(g.maxTravel-g.deadzone))))<1e-12);
   el['on'+end](input(0,10));drive.stick[end](input(0,10));
   assert.equal(map.stickPointer,9);assert.ok(Math.abs(drive.axisValue().x-x)<1e-12);
   points++;
  }
  el['on'+end](input(0));drive.stick[end](input(0));
  assert.equal(map.stickPointer,null);assert.equal(map.stick[0],0);assert.equal(drive.axisValue().x,0);
  assert.equal(el.firstElementChild.style.transform,'');assert.equal(drive.knob.style.transform,'');
 }
 t.diagnostic(JSON.stringify({points,consumers:2,publicMap:!!process.env.STICK_CITY,publicPractice:!!process.env.STICK_PRACTICE}))
});
