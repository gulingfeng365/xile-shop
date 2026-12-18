// Run directly with Node and @napi-rs/canvas available; no browser or account required.

import {createRequire} from 'node:module';
import {automobile} from '../../site/city2d-vehicles.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const plate=fleetPlate(0,41);
const render=({angle,style='suv',orbit=0,show=true,beam='off',brake=false,reverse=false})=>{
 const canvas=createCanvas(320,240),raw=canvas.getContext('2d'),letters=createCanvas(320,240).getContext('2d');
 raw.fillStyle='#d3d7c6';raw.fillRect(0,0,320,240);
 raw.setTransform(2,0,0,2,160,130);
 const calls=[];
 const proxy=new Proxy(raw,{get(target,key){
  if(key==='orbit')return orbit;
  if(key==='fillText')return (s,x,y,width)=>{
   if(s===plate){
    letters.resetTransform();const {a,b,c,d,e,f}=raw.getTransform();letters.setTransform(a,b,c,d,e,f);
    letters.fillStyle='#fff';letters.font=raw.font;letters.textAlign=raw.textAlign;letters.textBaseline=raw.textBaseline;
    letters.fillText(s,x,y,width);calls.push({s,x,y,width});
   }
   return raw.fillText(s,x,y,width)
  };
  const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
 },set(target,key,value){return Reflect.set(target,key,value,target);}});
 automobile(proxy,0,0,angle,'#416c9c',brake,style,{plate:show?plate:undefined,beam,reversing:reverse,pitch:.54,time:0});
 return {calls,pixels:raw.getImageData(0,0,320,240).data,letters:letters.getImageData(0,0,320,240).data};
};
function score(f){
 const a=render(f),b=render({...f,show:false});
 let ink=0,seen=0,orange=0,orangeChanges=0;
 for(let i=0;i<a.pixels.length;i+=4){
  if(a.letters[i+3]>192){
   ink++;if(a.pixels[i]>178&&a.pixels[i+1]>178&&a.pixels[i+2]>145&&a.pixels[i]-a.pixels[i+2]<65)seen++;
  }
  const R=b.pixels[i],G=b.pixels[i+1],B=b.pixels[i+2];
  if(R>190&&R>G*1.38&&G>B*1.06){orange++;if(R!==a.pixels[i]||G!==a.pixels[i+1]||B!==a.pixels[i+2])orangeChanges++}
 }
 return {calls:a.calls,ink,seen,orange,orangeChanges};
}

import assert from 'node:assert/strict';
import test from 'node:test';
test('rear SUV registration ink stays visible in the actual renderer without covering rear lamp pixels',()=>{
 const cases=[
  {angle:-Math.PI/2},
  {angle:-Math.PI/2,beam:'low',brake:true,reverse:true},
  {angle:-.38*Math.PI,beam:'low',brake:true},
  {angle:-.38*Math.PI,orbit:.15,beam:'low',brake:true}
 ];
 for(const f of cases){
  const m=score(f);
  assert.equal(m.calls.length,1);assert.equal(m.calls[0].s,plate);
  assert.ok(m.calls[0].width>=19,'rear short plate must retain full normal width');
  assert.ok(m.ink>60&&m.seen/m.ink>=.95,'actual rear registration is overpainted');
  assert.ok(m.orange>0);
  assert.equal(m.orangeChanges,0,'painted surface covers the existing rear lamp color');
 }
});
test('do not move the SUV front or ordinary sedan plate; do not draw a side or invented plate',()=>{
 const front=score({angle:Math.PI/2});
 const sedan=score({angle:-Math.PI/2,style:'sedan',beam:'low',brake:true});
 for(const m of [front,sedan]){
  assert.equal(m.calls[0].width,23);
  assert.ok(m.seen/m.ink>=.95);
 }
 assert.ok(Math.abs(front.calls[0].y-11.351024752499512)<1e-6);
 assert.ok(Math.abs(sedan.calls[0].y-14.177684818499642)<1e-6);
 assert.equal(score({angle:0}).calls.length,0);
 assert.equal(render({angle:-Math.PI/2,show:false}).calls.length,0);
});
