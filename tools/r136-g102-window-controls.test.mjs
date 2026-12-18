// node --experimental-vm-modules --test tools/r136-g102-window-controls.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';

const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return mods.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {railCameraControls,transitCabinLocation}=await load('city2d-rail-resume.js');
const {g102WindowApproaches,g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw}=await load('city2d-g102-cabin.js');
const {blocker}=await load('city2d-geometry.js');
const {connections}=await load('city2d-hubs.js');
const city=read('city2d.js'),t=read('city2d-transit.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const app=new Function('env',`
 const {g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw,transitCabinLocation,blocker}=env;
 const car=false,world63OwnerPlay=true,canvas={dataset:{},focus(){}},worldViewport={classList:{add(){},remove(){},toggle(){}},append(){}};
 const locNames={},guideLines={},stop=()=>{},clearInput=()=>{},closePerspective=()=>{},destinations=()=>{},refresh=()=>{},pad=()=>{},tell=()=>{},resize=()=>{};
 const paused=()=>false,button=(textContent,onclick)=>({textContent,onclick,remove(){}});
 let x=0,y=0,locationId='street',floor,room,passage,trainRide={line:'G102'},path,nav,lastPaint,lastTrainFrame;
 const walkable=(x,y)=>!blocker(locationId+':1',x,y,null,true);
 `+part(city,'function boardPassenger(leg){','// A station name or')+
 ` return {boardPassenger,canvas,point:(u,v)=>{x=u;y=v},room:()=>locationId+':1'}`);
const controls=new Function('restore','game','leg','railCameraControls','isG102CabinLeg',`
 const panel={prepend(){}},formalVehicles=true,consist={cars:8},route={};
 let turnRail,bearing=0;
 const paintRailPosition=()=>{};
 const btn=(_p,textContent,onclick)=>({textContent,onclick,disabled:false,dataset:{},setAttribute(k,v){this[k]=v}});
 `+part(t,'   const cameraControl=railCameraControls(',"  }else if(!flightHud")+
 ` return {left,right,turn,view,tail}`);
test('the three actual rail angle controls read back the active window without waiting for a clock frame',()=>{
 const line=connections.find(l=>l.name==='G102'&&l.mode==='高铁');assert.ok(line);
 const leg={line,from:line.path[0],to:line.path[1]};
 const appView=app({g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw,transitCabinLocation,blocker});
 const drv=appView.boardPassenger(leg),ui=controls(drv,appView.canvas,leg,railCameraControls,isG102CabinLeg);
 const states=v=>[v.left.disabled,v.turn.disabled,v.right.disabled];
 assert.deepEqual(states(ui),[false,false,false],'exterior is not disabled');
 ui.right.onclick();assert.match(ui.turn.textContent,/跟车 2\/16/);
 ui.view.onclick();assert.match(ui.turn.textContent,/车厢/);
 assert.deepEqual(states(ui),[false,false,false]);
 const window=g102WindowApproaches.find(p=>!blocker(appView.room(),p.x,p.y,null,true));assert.ok(window);
 appView.point(window.x,window.y);
 assert.equal(drv.window(-window.side),false,'wrong visual window cannot change HUD');
 assert.deepEqual(states(ui),[false,false,false]);
 assert.equal(drv.window(window.side),true);
 assert.deepEqual(states(ui),[true,true,true],'active window immediately locks the unavailable commands');
 assert.match(ui.turn.textContent,/正在看窗外/);
 drv.window(0);
 assert.deepEqual(states(ui),[false,false,false],'explicit window exit immediately restores controls');
 assert.ok(!ui.turn.textContent.includes('看窗外'));
 assert.equal(drv.window(window.side),true);
 ui.tail.onclick();
 assert.deepEqual(states(ui),[false,false,false],'deliberately leaving for the exterior still works');
 assert.match(ui.turn.textContent,/跟车/);
 // The old renderer/controller belongs to the old passenger. A new ride
 // receives new HUD nodes; a delayed action on the old passenger cannot lock them.
 const next=appView.boardPassenger({...leg,role:'fixture second role'}),ui2=controls(next,appView.canvas,leg,railCameraControls,isG102CabinLeg);
 ui2.view.onclick();
 appView.point(window.x,window.y);
 assert.equal(drv.window(window.side),false,'the previous passenger may not re-open a window on the current rider');
 drv.window(0);assert.deepEqual(states(ui2),[false,false,false]);
});
