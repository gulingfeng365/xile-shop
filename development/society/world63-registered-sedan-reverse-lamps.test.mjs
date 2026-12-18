// R136 native pixel audit; requires @napi-rs/canvas. No browser or account.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {automobile,models} from '../../site/city2d-vehicles.js';
import {vehicleLights} from '../../site/city2d-vehicle-lights.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const plate=fleetPlate(0,41);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate,purchased:12000,insuredUntil:50000}}},i=>i===0);
const registered=chooseRegisteredDepotBay(world,title);
assert.ok(registered.ok);assert.equal(fleet[title.model][4],'sedan');
const pose=registered.pickup;
const width=320,height=240;
function render({relative=-Math.PI/2,style='sedan',reg=true,reverse=false,brake=false,mode=3}={}){
 const canvas=createCanvas(width,height),raw=canvas.getContext('2d'),ink=createCanvas(width,height).getContext('2d');
 const captions=[];
 raw.fillStyle='#3e4b56';raw.fillRect(0,0,width,height);
 raw.setTransform(2,0,0,2,160,130);
 const snap=new Proxy(raw,{get(target,key){
  if(key==='orbit')return relative-pose.heading;
  if(key==='fillText')return (s,x,y,maxWidth)=>{
   if(s===plate){
    const {a,b,c,d,e,f}=target.getTransform();ink.setTransform(a,b,c,d,e,f);ink.fillStyle='#fff';ink.font=target.font;
    ink.textBaseline=target.textBaseline;ink.textAlign=target.textAlign;ink.fillText(s,x,y,maxWidth);captions.push([s,x,y,maxWidth]);
   }
   return target.fillText(s,x,y,maxWidth)
  };
  const v=Reflect.get(target,key,target);return typeof v==='function'?v.bind(target):v;
 },set(target,key,v){return Reflect.set(target,key,v,target);}});
 const lighting=vehicleLights(mode,{driving:true,reverse,brake,dark:true});
 automobile(snap,0,0,pose.heading,'#416c9c',lighting.brake,style,{...lighting,plate:reg?plate:undefined,pitch:.54,time:0});
 return {caps:captions,data:raw.getImageData(0,0,width,height).data,text:ink.getImageData(0,0,width,height).data};
}
function metric(input){
 const off=render({...input,reverse:false}),on=render({...input,reverse:true});
 let white=0,lit=0,ink=0,kept=0,brake=0,stillBrake=0,touchedText=0;
 for(let i=0;i<on.data.length;i+=4){
  const delta=Math.max(...[0,1,2].map(j=>Math.abs(off.data[i+j]-on.data[i+j])));
  if(delta>=20){
   lit++;
   if(Math.min(on.data[i],on.data[i+1],on.data[i+2])>=235)white++;
  }
  if(on.text[i+3]>=192){ink++;if(Math.min(on.data[i],on.data[i+1],on.data[i+2])>=170)kept++;if(delta>0)touchedText++}
  if(off.data[i]>185&&off.data[i]>off.data[i+1]*1.45&&off.data[i+1]>off.data[i+2]*1.1){
   brake++;if(on.data[i]>185&&on.data[i]>on.data[i+1]*1.45&&on.data[i+1]>on.data[i+2]*1.1)stillBrake++;
  }
 }
 return {white,lit,ink,kept,brake,stillBrake,touchedText,caps:off.caps,capsOn:on.caps};
}
const rear=[{relative:-Math.PI/2},{relative:-.38*Math.PI},{relative:-.62*Math.PI,brake:true,mode:1}];
test('a genuine registered sedan shows its white reversing lamps at rear and oblique angles without obscuring the plate',()=>{
 const a=rear.map(x=>({withPlate:metric(x),withoutPlate:metric({...x,reg:false})}));
 console.log(JSON.stringify(a.map(x=>[x.withPlate.white,x.withoutPlate.white,x.withPlate.ink,x.withPlate.kept,x.withPlate.touchedText,x.withPlate.brake,x.withPlate.stillBrake])));
 for(const [i,{withPlate:m,withoutPlate:n}] of a.entries()){
  assert.ok(m.white>=35,'adequate bright reverse-lamp area remains visible behind the real car');
  if(!rear[i].brake)assert.ok(n.white>=35);
  assert.deepEqual(m.caps,m.capsOn);
  assert.ok(m.ink>55&&m.kept>=m.ink*.91);
  assert.equal(m.touchedText,0,'reverse lamp does not paint over plate glyphs');
  assert.ok(m.stillBrake>=m.brake*.85,'rear red lamps are retained');
 }
});
test('front and side do not receive rear reverse lamps',()=>{
 for(const relative of [0,Math.PI/2]){
  assert.equal(metric({relative,mode:2}).lit,0);
 }
});