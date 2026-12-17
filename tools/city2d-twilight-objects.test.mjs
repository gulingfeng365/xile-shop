import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY,width}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const {drawStreetLight,installStreetLights}=await import('../site/city2d-streets.js');
const {buildingSolid,perspectiveView}=await import('../site/city2d-perspective.js');
const displayHour=3_600_000;
const world=expand(region(simulate(0)),0,()=>{});
const civic=address(0,0);
const tile=world.at(civic.i*width,originY(civic.j));
const lot=tile.lots.find(l=>l.use);
const lampTile=tile; installStreetLights(lampTile);
const colors=(...entries)=>entries.map(tuple=>'rgb('+tuple.join(',')+')');
const lampColors=colors([232,215,170],[244,216,151],[255,217,132]);
const windowColors=colors([118,164,164],[183,189,160],[247,213,155]);

function record(){
 const strokes=[],rects=[];
 const methods={stroke(){strokes.push([this.strokeStyle,this.fillStyle])},
  fillRect(){rects.push(this.fillStyle)},
  createLinearGradient(){return {addColorStop(){}}}};
 const ctx=new Proxy(methods,{get(t,k){return t[k]??(()=>{})}});
 return {ctx,rects,strokes};
}

function sample(startHour){
 const c=createWorldSceneClock(), startAt=500;
 const worldMs=(startHour-8)*displayHour;
 const clock={worldMs,paused:false,protocol:'world63-dual-phase-v1',motionMs:700,rate:1.5,revision:1};
 assert.ok(c.observe(clock,null,startAt));
 return t=>nightLighting(c.preciseHour(startAt+t/1.5));
}

test('formal street pole and real first-person facade share a smooth twilight across dusk and dawn',()=>{
 const pole=lampTile.streetLights?.[0];
 assert.ok(pole&&lot&&tile.key,'a real national-map facade and rendered street lamp');
 const solid=buildingSolid(tile,lot),x=solid.x+solid.width/2,y=solid.y+solid.depth+85;
 globalThis.devicePixelRatio=1;
 function render(mix){
  const lamp=record(), glass=record();
  drawStreetLight(lamp.ctx,pole,lampTile.x+pole.x,lampTile.y+pole.y,mix);
  const canvas={getContext:()=>glass.ctx,getBoundingClientRect:()=>({width:390,height:460}),dataset:{}};
  const eye=perspectiveView(canvas,{initial:-Math.PI/2,figure(){},canSee:()=>true});
  eye.frame({x,y,room:'street',world,people:[],props:[],night:mix>=.5,nightMix:mix,t:100});
  const panes=glass.strokes.filter(([frame])=>frame==='#435d57');
  assert.ok(panes.length,'first-person frame really painted facade glass');
  assert.ok(panes.every(([,color])=>color===panes[0][1]));
  return [lamp.rects.at(-1),panes[0][1]];
 }
 assert.deepEqual(render(0),[lampColors[0],windowColors[0]]);
 assert.deepEqual(render(1),[lampColors[2],windowColors[2]]);
 const middle=.75*displayHour;
 for(const hour of [18,29]){
  const mix=sample(hour);
  const center=middle;
  const before=render(mix(center-1000)), after=render(mix(center+1000));
  // A full two seconds with the formal 1.5× clock straddles the old binary
  // threshold, but the objects are now practically the same color.
  const channels=value=>value.match(/\d+/g).map(Number);
  before.forEach((value,k)=>channels(value).forEach((v,i)=>assert.ok(Math.abs(v-channels(after[k])[i])<=1)));
  assert.deepEqual(render(mix(center)),[lampColors[1],windowColors[1]]);
 }
 const scene=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(scene,/drawStreetLight\(ctx,p,u,v,nightMix\)/);
});

test('legacy boolean lighting still paints consistent day/night endpoints',()=>{
 const pole={height:50};
 const light=record();
 drawStreetLight(light.ctx,pole,0,0,false);
 assert.equal(light.rects.at(-1),lampColors[0]);
 drawStreetLight(light.ctx,pole,0,0,true);
 assert.equal(light.rects.at(-1),lampColors[2]);
});
