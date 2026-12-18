// node --experimental-vm-modules --test tools/r134-g102-camera-click-domain.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'), modules=new Map();
function module(n){if(!modules.has(n))modules.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return modules.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {camera,rotate,hitFace}=await load('city2d-orbit.js');
const {inside,blocker}=await load('city2d-geometry.js');
const {findFootPath}=await load('city2d-journey-guide.js');
const {isG102CabinLeg,g102Rows}=await load('city2d-g102-cabin.js');
const {transitCabinLocation}=await load('city2d-rail-resume.js');
const {connections}=await load('city2d-hubs.js');
const source=read('city2d.js');
const clickOffset=source.indexOf('canvas.onclick=e=>{'),clickEnd=source.indexOf("addEventListener('keydown'",clickOffset);
const interactOffset=source.indexOf('function interact(preferStall=false){'),interactEnd=source.indexOf("  if(cab){cab.key",interactOffset);
assert.ok(clickOffset>=0&&clickEnd>clickOffset&&interactOffset>=0&&interactEnd>interactOffset);

function check(leg,angleValue){
 const inRoom=transitCabinLocation(leg.line.mode,leg.line.name,leg.from,leg.to)+':1';
 const taxi=null,cam=camera(angleValue,420,402,800,520,1,-20,-142,false,0,true);
 const canvas={getBoundingClientRect:()=>({left:0,top:0}),dataset:{cabin:'高铁'}};
 const room={service:[420,402,'车厢过道','自由行动',[379,300,80,10]]};
 let returned=0,gestures=0,forwarded=[],interior=true;
 const passage={leg,view(v){interior=v;if(v)returned++;},windowSide:()=>0};
 const clear=(x,y)=>!blocker(inRoom,x,y,null,true);
 const env={canvas,cam,passage,isG102CabinLeg,inside,hitFace,exterior:()=>!interior,near:()=> 'service',
  paused:()=>false,flatTrainCabin:()=>interior,angle:()=>angleValue,indoor:()=>true,pois:()=>room,
  inStore:()=>false,car:taxi,pointers:new Set(),armory:{aiming:()=>false},faces:[],crowd:[],
  daily:{gestures(){gestures++}},plan:(k,x,y)=>{forwarded.push({k,x,y})}};
 const click=new Function('env',`const {canvas,cam,passage,isG102CabinLeg,inside,hitFace,exterior,near,paused,flatTrainCabin,
  angle,indoor,pois,inStore,car,pointers,armory,faces,crowd,daily,plan}=env;
  const cab=null,blockTap=-1,pickingDestination=false,path=[],silverRide=false,coastRide=false,cycleRide=false,nearbyPerson=null;
  `+source.slice(interactOffset,interactEnd)+'}\n'+source.slice(clickOffset,clickEnd)+'\nreturn canvas.onclick')(env);
 const tap=(x,y)=>{
  const [u,v]=rotate(x-420,y-402,angleValue);
  click({clientX:cam.sx+u,clientY:cam.sy+v});
 };
 const seat=g102Rows.find(r=>r.number===7).seats.find(s=>s.letter==='A');
 const [seatX,seatY]=seat.box.map((p,i)=>p+(i<2?8:0));
 assert.equal(clear(seatX,seatY),false,'the physical seat stays solid after rotation');
 const steps=findFootPath([420,402],[420,506],{width:840,maxNodes:600,passable:clear,cell:5});
 assert.ok(steps.length>0,'same aisle is physically walkable toward the modeled end');
 tap(420,402);assert.equal(gestures,1,'visible cabin service works');
 tap(seatX,seatY);assert.deepEqual([forwarded.at(-1).x,forwarded.at(-1).y],[seatX,seatY],'pointer still maps to the exact same seat');
 // A real view toggle does not synchronously redraw: reuse the old indoor
 // projection exactly as the click handler sees it before the next frame.
 interior=false;delete canvas.dataset.cabin;
 tap(420,402);tap(420,506);
 assert.deepEqual({returned,interior,forwarded:forwarded.length},{returned:0,interior:false,forwarded:1});
 passage.view(true);canvas.dataset.cabin='高铁';tap(420,402);
 assert.equal(gestures,2,'explicit return preserves the original carriage interaction');
}
test('a stale G102 cabin frame does not accept aisle taps while the exterior camera is active',()=>{
 const line=connections.find(r=>r.name==='G102'&&r.mode==='高铁');assert.ok(line);
 const [a,b]=line.path;
 for(const [from,to] of [[a,b],[b,a]])for(const angle of [0,Math.PI])check({line,from,to},angle)
});
