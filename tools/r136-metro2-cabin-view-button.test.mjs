import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {metro2Name,metro2Link,metro2SampleAtMotion,railways} from '../site/city2d-corridors.js';
import {camera,rotate} from '../site/city2d-orbit.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {transitCabinLocation} from '../site/city2d-rail-resume.js';
import {isG102CabinLeg,nextG102CabinYaw} from '../site/city2d-g102-cabin.js';
import {cabinScene} from '../site/city2d-terminal.js';

const src=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),city=src('city2d.js'),transit=src('city2d-transit.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const build=new Function('env',`
 const {leg,metroRide,metro2Name,metro2Link,transitSize,transitCabinLocation,isG102CabinLeg,nextG102CabinYaw}=env;
 const {line}=leg,game={dataset:{},focus(){}},canvas=game,car=false,world63OwnerPlay=true,flightHud=null,railRide=false,trainRide=null;
 const locNames={},guideLines={},stop=()=>{},clearInput=()=>{},closePerspective=()=>{},destinations=()=>{},refresh=()=>{},pad=()=>{},tell=()=>{},labelOrbit=()=>{},resize=()=>{};
 const worldViewport={classList:{add(){},remove(){},toggle(){}},append(){}};
 const paused=()=>env.paused;
 let x=0,y=0,yaw=0,locationId='street',floor,room,passage,path,nav,lastPaint,lastTrainFrame,bearing=0;
 const indoor=()=>locationId!=='street',streetBearing=r=>r;
 `+part(city,'const flatTrainCabin=', 'const worldViewport=')+
 part(city,'function boardPassenger(leg,{','// A station name or')+`
 const passenger=boardPassenger,panel={controls:[]};
 const btn=(p,textContent,onclick)=>{const b={textContent,onclick,dataset:{}};p.controls.push(b);return b};
 `+part(transit,'  const restore=passenger(leg,{metroCabinView:', '  if(!railRide)dock.classList')+
 '\nif(false){'+part(transit,'  }else if(metroRide&&restore.turnCabin){','  let journey,')+
 `return {panel,game,angle,flatTrainCabin,leave:restore,room:()=>({x,y,locationId,passage})}`);

function realAnchor(leg,t){
 const rows=[];const ctx=new Proxy({orbit:0,fillText:(s,x,y)=>rows.push({s,x,y})},{get:(o,k)=>o[k]??(()=>{})});
 cabinScene(ctx,leg,t);
 return rows.find(r=>r.s.includes(leg.to))
}
test('physical Metro 2 existing aboard control turns the actual local map and never shifts the rider seat, same two destinations',()=>{
 for(const phase of [1000,10000]){
  const ride=metro2SampleAtMotion(phase),line={mode:'地铁',name:metro2Name},leg={line,from:ride.from,to:ride.to};
  const env={leg,metroRide:ride,transitSize,metro2Name,metro2Link,transitCabinLocation,isG102CabinLeg,nextG102CabinYaw};
  const app=build(env),[view]=app.panel.controls,loc=app.room(),banner=realAnchor(leg,phase);
  assert.ok(banner);assert.equal(app.game.dataset.cabin,'地铁');
  assert.ok(app.flatTrainCabin());assert.equal(app.angle(),0);
  assert.match(view.textContent,/0°/);assert.equal(view.dataset.metroCabinTurn,'');
  view.onclick();assert.match(view.textContent,/90°/);
  assert.equal(app.angle(),Math.PI/2);assert.equal(app.room().passage,loc.passage);
  const cam=camera(app.angle(),loc.x,loc.y,840,560,1,0,0,false,0,app.flatTrainCabin());
  const [u,v]=rotate(banner.x-loc.x,banner.y-loc.y,cam.a);
  assert.ok(u>0&&Math.abs(v)<1e-8,'actual next-station sign now rotated to the right of the rider');
  assert.deepEqual(cam.point(cam.sx+u,cam.sy+v).map(Math.round),[banner.x,banner.y]);
  env.paused=true;view.onclick();assert.equal(app.angle(),Math.PI/2);
  env.paused=false;view.onclick();view.onclick();view.onclick();assert.equal(app.angle(),0);
  assert.deepEqual(app.room(),loc,'no change to room/feet/current passage');
  app.leave();view.onclick();assert.equal(app.angle(),0);assert.equal(app.flatTrainCabin(),false);
  const unverified=build({...env,metroRide:null});assert.equal(unverified.panel.controls[0].textContent,'车辆视角 1/16');
  assert.equal(unverified.flatTrainCabin(),false);
 }
 const tl=railways.find(r=>r.name==='杏林 T1');
 const older=build({leg:{line:tl,from:tl.path[0],to:tl.path[1]},metroRide:null,transitSize,
  metro2Name,metro2Link,transitCabinLocation,isG102CabinLeg,nextG102CabinYaw});
 older.panel.controls[0].onclick();assert.equal(older.panel.controls[0].textContent,'车辆视角 2/16');assert.equal(older.angle(),0);
});
