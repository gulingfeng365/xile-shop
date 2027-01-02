import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {stageR1263OrdinaryBrakePointer,originalBrakeSpan,candidateBrakeSpan} from './stage-r1263-ordinary-brake-pointer.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');assert.equal(sha(entry),'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d');
const pull=n=>{const r=[...entry.matchAll(/"([^"]+\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].filter(m=>m[1]===n);assert.equal(r.length,1);return zlib.gunzipSync(Buffer.from(r[0][2],'base64')).toString('utf8')};
const city=pull('/city2d.js'),steering=pull('/city2d-steering.js'),staged=stageR1263OrdinaryBrakePointer(city);
assert.equal(staged.city.replace(candidateBrakeSpan,originalBrakeSpan),city);assert.equal(sha(steering),'853c9e93d1f3e6e9956e9eab344ffdf0d20b706092ca991f4e9313770cbcaa16');
assert.throws(()=>stageR1263OrdinaryBrakePointer(city+'\n'));assert.throws(()=>stageR1263OrdinaryBrakePointer(staged.city));
for(const text of [city,staged.city,steering])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:text}).status,0);
// Only the exact ordinary brake listener source is evaluated. No DOM, controller loop, rendering, game or network.
function seam(s,mode='true',car=true){
 const marker="if(world63OwnerPlay){\n const pedal=$('jump');\n pedal.style.touchAction='none';";
 const i=s.indexOf(marker),j=s.indexOf("\n$('jump').onclick=",i);assert(i>=0&&j>i&&s.indexOf(marker,i+1)<0);
 const block=s.slice(i,j);let prevented=0,pulses=[],captureCalls=[],listeners=new Map();
 const pedal={style:{},addEventListener:(n,fn)=>listeners.set(n,fn),setPointerCapture:id=>{captureCalls.push(id);if(mode==='throw')throw Error('inactive pointer')},hasPointerCapture:()=>mode==='true'};
 if(mode==='missing')delete pedal.hasPointerCapture;
 const state=new Function('pedal','applyStreetBrake','car',`const world63OwnerPlay=true,$=()=>pedal;let brakePointer=null;${block};return{read:()=>brakePointer,clear:()=>{brakePointer=null}};`)(pedal,ms=>pulses.push(ms),car);
 return{state,pulses,captureCalls,prevented:()=>prevented,emit:(n,id=1,button=0)=>listeners.get(n)({pointerId:id,button,preventDefault:()=>{prevented++}})}
}
let old=seam(city,'throw');assert.throws(()=>old.emit('pointerdown'));assert.equal(old.state.read(),1);
for(const mode of ['throw','false','missing']){const s=seam(staged.city,mode);assert.doesNotThrow(()=>s.emit('pointerdown'));assert.equal(s.state.read(),null);assert.deepEqual(s.pulses,mode==='throw'?[]:[130]);s.emit('pointerdown',2);assert.equal(s.state.read(),null);}
for(const end of ['pointerup','pointercancel','lostpointercapture']){
 const s=seam(staged.city),o=seam(city);for(const t of [s,o]){
  t.emit('pointerdown',1);assert.equal(t.state.read(),1);assert.deepEqual(t.pulses,[130]);t.emit('pointerdown',2);assert.deepEqual(t.captureCalls,[1]);assert.equal(t.state.read(),1);t.emit(end,2);assert.equal(t.state.read(),1);t.emit(end,1);assert.equal(t.state.read(),null);t.emit('pointerdown',3);assert.equal(t.state.read(),3);t.emit('pointerup',3);assert.equal(t.state.read(),null);assert.deepEqual(t.pulses,[130,130]);}
}
for(const [car,button] of [[false,0],[true,2]]){let x=seam(staged.city,'true',car);x.emit('pointerdown',1,button);assert.deepEqual(x.captureCalls,[]);assert.equal(x.state.read(),null)}
// Test the original automatic D/R math directly in isolation from every game runtime. Exact streetMotion and all automatic input code are unchanged.
const start=steering.indexOf('function touchAxis('),end=steering.indexOf('// The original highway driver');const math=steering.slice(start,end).replace(/^export /gm,'');
const controller=new Function('roadMotion',`const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));${math};return createStreetTransmission()`)(()=>{throw Error('not a motion test')});
const req=(brake,reverse,speed,t,y)=>controller.frame({mode:'auto',enabled:true,keys:new Set(),a:0,b:0,heading:0,reverse,speed,dt:.016,brake,inputX:0,inputY:y,touchWheelbase:84,touchTime:t});
assert.equal(req(true,false,0,0,1).shiftTo,null);assert.equal(req(false,false,100,20,1).shiftTo,null);assert.equal(req(false,false,0,100,1).shiftTo,null);assert.equal(req(false,false,0,141,1).shiftTo,true);assert(req(false,true,0,142,1).input.strength>0);assert.equal(req(false,true,0,143,0).input.strength,0);
const {city:ignored,...proof}=staged;console.log(JSON.stringify({...proof,actualOldStickyReproduced:true,sourceSyntax:3,staticChecks:'capture failure/no hold, three release events, wrong pointer, repeat, noncar/nonprimary and original D/R'}));
