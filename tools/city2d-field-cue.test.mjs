import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawFieldCue,fieldCueVisual,gameFieldVariants} from '../site/city2d-field-cue.js';

test('four fictional families have five visibly different silhouettes, not merely different colors',()=>{
 assert.equal(new Set(gameFieldVariants.map(v=>v.id)).size,20);
 for(const kind of ['burst','haze','discomfort','alert']){
  const rows=gameFieldVariants.filter(v=>v.kind===kind);
  assert.equal(rows.length,5);
  assert.equal(new Set(rows.map(v=>v.geometry)).size,5);
  const visual=new Set();
  for(const v of rows){
   const {canvas,calls}=paintSpy();
   assert.equal(drawFieldCue(canvas,v.id,0,0,{age:80,reduced:false}),true);
   assert.equal(calls.at(-1)[0],'restore');
   assert.ok(calls.some(p=>['stroke','strokeRect','fill'].includes(p[0])));
   visual.add(JSON.stringify(calls));
  }
  assert.equal(visual.size,5);
 }
});

test('warning samples dim monotonically without repeated flashes or strong overlays',()=>{
 for(const {kind,id} of gameFieldVariants){
  let prior=1;
  for(let age=0;age<710;age+=19){
   const p=fieldCueVisual(id,{age,reduced:true});
   assert.ok(p);
   assert.ok(p.opacity<=.34&&p.opacity<=prior);
   assert.equal(p.radius,19);
   assert.equal(p.softened,false);
   prior=p.opacity;
  }
  if(kind==='alert')assert.ok(fieldCueVisual(id,{age:0})?.opacity<.3);
 }
});

test('the authoritative cue age never replays old visuals after tab resume, and accessibility disables a cue safely',()=>{
 const clock={paused:false,rate:1.5,worldMs:90_000};
 assert.equal(fieldCueVisual('haze-low',{age:0,eventAt:50_000,clock}),null);
 assert.equal(fieldCueVisual('alert-frame',{age:0,eventAt:89_900,clock:{...clock,paused:true}}),null);
 assert.equal(fieldCueVisual('alert-frame',{age:0,eventAt:99_000,clock}),null);
 assert.equal(fieldCueVisual('haze-low',{age:22,eventAt:89_900,clock})?.kind,'haze');
 assert.equal(fieldCueVisual('discomfort-leaf',{age:5,enabled:false}),null);
 assert.equal(fieldCueVisual('discomfort-leaf',{age:5,reduced:false})?.softened,true);
});

test('disabled, invalid and expired cue requests render nothing; no movement, targeting or damage API',()=>{
 const {canvas,calls}=paintSpy();
 for(const [id,x,y,options] of [
  ['none',0,0,{age:0}],['haze-low',Infinity,0,{age:0}],
  ['haze-low',0,0,{age:5000}],['alert-frame',0,0,{age:1,enabled:false}]
 ])assert.equal(drawFieldCue(canvas,id,x,y,options),false);
 assert.deepEqual(calls,[]);
 assert.equal(gameFieldVariants.every(item=>Object.keys(item).sort().join(',')==='geometry,id,kind,label,tone'),true);
});

function paintSpy(){
 const calls=[],canvas={filter:'none'};
 for(const name of ['fill','stroke','moveTo','lineTo','closePath','beginPath','strokeRect','ellipse','translate','rotate','save','restore'])
 canvas[name]=(...args)=>calls.push([name,...args]);
 return {canvas,calls}
}
