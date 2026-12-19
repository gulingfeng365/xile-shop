// Native Canvas audit of original depot geometry, renderer, night and rain.
// The weather is a controlled sample; no game session or browser is opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,trees} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {blockArt,frontStamp,treeStamp,weatherLayer,motor} from '../../site/city2d-art.js';
import {camera,streetscape,streetBearing} from '../../site/city2d-orbit.js';
import {streetLightPoints} from '../../site/city2d-streets.js';
import {screenLift} from '../../site/city2d-projection.js';
import {beams,vehiclePose} from '../../site/city2d-vehicles.js';
import {vehicleLights} from '../../site/city2d-vehicle-lights.js';
import {nightLighting} from '../../site/city2d-world-calendar.js';
const {createCanvas}=createRequire(process.cwd()+'/_test.cjs')('@napi-rs/canvas');
globalThis.document={createElement:()=>createCanvas(2,2)};
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},()=>true);
const answer=chooseRegisteredDepotBay(world,title);
const p=answer.pickup,style=fleet[title.model][4],a=p.heading,center=world.at(p.x,p.y);
const blocks=[center];
const atlas=tile=>blockArt(tile,true,1);
const draw=streetscape({treeStamp,frontStamp,trees,original:()=>atlas(center)});
const main=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const start=main.indexOf('  if(!indoor()&&nightMix>0){'),end=main.indexOf('  canvas.dataset.speech=',start);
if(start<0||end<=start)throw Error('night');
const nightPaint=new Function('ctx','cam','nightMix','blocks','streetLightPoints','screenLift','yawAngle','indoor',main.slice(start,end));
function render(w,h,mode,sky){
 const canvas=createCanvas(w,h),ctx=canvas.getContext('2d'),scale=Math.min(2.15,Math.max(w/840,h/560,.93)),yawAngle=streetBearing(0),nightMix=nightLighting(23);
 const scene=camera(yawAngle,p.x,p.y,w,h,scale,w/2-p.x*scale,h/2-p.y*scale,true);
 ctx.fillStyle='#264f43';ctx.fillRect(0,0,w,h);
 scene.apply(ctx);
 ctx.drawImage(atlas(center),center.x,center.y,840,560+center.dy);
 const lights=vehicleLights(mode,{driving:true,dark:true});
 const actors=[{x:p.x,y:p.y,draw:()=>{beams(ctx,p.x,p.y,a,style,lights.beam);motor(ctx,p.x,p.y,a,'#416c9c',false,style,{...lights,plate:title.plate,time:1200})}}];
 draw(ctx,new Set(blocks),scene,p.x,p.y,true,w,h,actors,1200);
 nightPaint(ctx,scene,nightMix,blocks,streetLightPoints,screenLift,yawAngle,()=>false);
 weatherLayer(ctx,sky,1200,w,h,1);
 return ctx.getImageData(0,0,w,h).data;
}
function compare(w,h,sky,mode){
 const off=render(w,h,3,sky),on=render(w,h,mode,sky);
 let n=0,strong=0,max=0,nose=0,all=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,dt=.2126*(on[i]-off[i])+.7152*(on[i+1]-off[i+1])+.0722*(on[i+2]-off[i+2]);
  if(dt>5){n++;if(x>w/2+70)nose++;}
  if(dt>20)strong++;
  if(dt>0)all+=dt;
  max=Math.max(max,dt);
 }
 return {n,strong,max,nose,all,m:w*h};
}
assert.ok(answer.ok);
assert.equal(center.key,241573312);
assert.deepEqual([p.x,p.y,a,style],[7895433,8349728,0,'sedan']);
assert.equal(vehiclePose(a,streetBearing(0)).sa,0,'the north-up camera sees the side, not the front lamps');
test('actual heavy-rain night rendering still distinguishes enabled headlights in a 320px portrait',t=>{
 const low=compare(320,1120,'大雨',0),high=compare(320,1120,'大雨',2);
 assert.ok(low.nose>=1500&&low.strong>=400);
 assert.ok(high.strong>=300&&high.max>low.max);
 t.diagnostic(JSON.stringify({low,high}));
});
test('the same wide portrait scene retains near-light contrast with the real rain layer',t=>{
 const rainy=compare(412,915,'大雨',0),clear=compare(412,915,'晴',0);
 assert.ok(rainy.nose>=5000&&rainy.strong>=2000);
 assert.ok(clear.all>rainy.all,'the original rain effect attenuates without erasing the headlights');
 t.diagnostic(JSON.stringify({rainy,clear}));
});
