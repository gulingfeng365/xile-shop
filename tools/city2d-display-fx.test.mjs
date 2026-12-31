import test from 'node:test';
import assert from 'node:assert/strict';
import {createDisplayCueAges,displayCueAge,drawDisplayResidue} from '../site/city2d-armory-art.js';
import {armoryUI} from '../site/city2d-armory-ui.js';
import {perspectiveView} from '../site/city2d-perspective.js';
import {drawHeavyDisplayCue} from './city2d-heavy-display-fixture.mjs';

function brush(){
 const calls=[],stack=[];
 return {calls,globalAlpha:.85,
  save(){stack.push(this.globalAlpha);calls.push(['save'])},
  restore(){assert.ok(stack.length);this.globalAlpha=stack.pop();calls.push(['restore'])},
  scale(...p){calls.push(['scale',...p])},translate(...p){calls.push(['translate',...p])},
  rotate(...p){calls.push(['rotate',...p])},
  setTransform(){},moveTo(){},lineTo(){},closePath(){},beginPath(){},ellipse(...p){calls.push(['haze',...p])},arc(...p){calls.push(['arc',...p])},
  fill(){},stroke(){},roundRect(){},
  fillRect(...p){calls.push(['rect',this.globalAlpha,...p])},
  createLinearGradient(){return {addColorStop(){}}},
  createRadialGradient(){return {addColorStop(){}}},
 }
}
const names=(control,kind)=>control.calls.filter(x=>x[0]===kind);

test('compact artwork keeps smoke after the short flash, ends, and skips ejected flecks for reduced motion',()=>{
 const input=Object.freeze({key:'synth-1',age:400}),a=brush(),b=brush(),low=brush();
 assert.equal(drawDisplayResidue(a,input),true);
 assert.equal(drawDisplayResidue(b,input),true);
 assert.deepEqual(a.calls,b.calls);
 assert.equal(names(a,'haze').length,4);
 assert.equal(names(a,'rect').length,2);
 assert.equal(a.globalAlpha,.85);
 assert.equal(drawDisplayResidue(low,input,{reduced:true}),true);
 assert.equal(names(low,'haze').length,2);
 assert.equal(names(low,'rect').length,0);
 assert.equal(drawDisplayResidue(brush(),{key:'synth-1',age:1149}),true);
 for(const age of [1150,8000,NaN,-1]){
  const ended=brush();
  assert.equal(drawDisplayResidue(ended,{key:'synth-1',age}),false);
  assert.deepEqual(ended.calls,[]);
 }
 assert.equal(drawDisplayResidue(brush(),{age:100}),false);
 assert.equal(drawDisplayResidue(brush(),input,{scale:Infinity}),false);
});

test('heavy exhibit consumes a synthetic animation event, dims after the initial light, and paints no state',()=>{
 const fx=Object.freeze({kind:'exhibit-burst',key:'studio-stand',age:130}),burst=brush(),clear=brush(),low=brush();
 assert.equal(drawHeavyDisplayCue(burst,fx),true);
 assert.equal(names(burst,'arc').length,1);
 assert.equal(names(burst,'haze').length,7);
 assert.equal(burst.globalAlpha,.85);
 assert.equal(drawHeavyDisplayCue(clear,{...fx,age:510}),true);
 assert.equal(names(clear,'arc').length,0);
 assert.equal(names(clear,'haze').length,7);
 assert.equal(drawHeavyDisplayCue(low,fx,{reduced:true}),true);
 assert.equal(names(low,'haze').length,3);
 assert.equal(drawHeavyDisplayCue(brush(),{...fx,age:1400}),false);
 assert.equal(drawHeavyDisplayCue(brush(),{...fx,kind:'world-impact'}),false);
 assert.deepEqual(Object.keys(fx),['kind','key','age']);
});

test('bounded local cue identity preserves age when the same confirmed event is polled or the tab returns',()=>{
 const age=createDisplayCueAges();
 assert.equal(age('already-seen',100),0);
 assert.equal(age('already-seen',1200),1100);
 assert.equal(age('already-seen',10000),9900);
 assert.equal(age('invalid',-1),Infinity);
 assert.equal(age(null,10100),Infinity);
 for(let i=0;i<95;i++)assert.equal(age('new-'+i,10200),0);
 assert.equal(age('already-seen',10300),10200);
 assert.equal(age('most-recent',10400),0);
 assert.equal(age('already-seen',10500),0,'very old entries may be evicted in new/high-volume scenes');
});

test('a late formal cosmetic cue does not restart light, smoke, or the cartoon fleck',()=>{
 const clock={worldMs:100_000,rate:1.5,paused:false};
 assert.equal(displayCueAge(0,99_400,clock),400);
 assert.equal(displayCueAge(700,99_400,clock),700);
 assert.equal(displayCueAge(0,97_000,clock),2000);
 assert.equal(displayCueAge(200,100_001,clock),Infinity);
 assert.equal(displayCueAge(0,100_000,{...clock,paused:true}),Infinity);
 assert.equal(displayCueAge(0,100_000,{...clock,rate:33}),Infinity);
 assert.equal(displayCueAge(0,100_000,null),Infinity);
 assert.equal(displayCueAge(400,NaN,clock),Infinity);
 assert.equal(displayCueAge(400,NaN,undefined),400);
});

test('the existing main view consumes a read-only scene cue and never triggers a gameplay write',t=>{
 const nodes=new Map(),original={document:globalThis.document,Path2D:globalThis.Path2D,addEventListener:globalThis.addEventListener};
 for(const id of ['armory','armoryOpen','useItem','orderStatus','armoryControls','armoryCases','hitNotice',
   'armoryFilters','throwMode','game','surrender']){
  nodes.set(id,{dataset:{},addEventListener(){},querySelectorAll(){return []}});
 }
 Object.assign(globalThis,{document:{getElementById:id=>nodes.get(id),addEventListener(){}},Path2D:class {},addEventListener(){}});
 t.after(()=>{for(const [key,value] of Object.entries(original))if(value===undefined)delete globalThis[key];else globalThis[key]=value});
 const armory=armoryUI({available:()=>false,submit:()=>assert.fail('painting unexpectedly wrote a game command')});
 const synth={key:'synth-remote',kind:'shot',at:3000,source:'avatar-synth'};
 let frame=armory.frameEffects([synth],1000,3300,'viewer-synth');
 assert.equal(frame.shots.get(synth.source).age,0);
 const canvas=nodes.get('game'),flash=brush(),smoke=brush(),ended=brush();
 const prop={model:'comet',finish:0,trim:false};
 armory.weapon(flash,prop,1,frame.shots.get(synth.source));armory.finishFrame(canvas);
 assert.equal(canvas.dataset.muzzleFlash,'true');
 assert.equal(names(flash,'arc').length,3);
 frame=armory.frameEffects([synth],1450,3500,'viewer-synth');
 armory.weapon(smoke,prop,1,frame.shots.get(synth.source));armory.finishFrame(canvas);
 assert.equal(canvas.dataset.muzzleFlash,'false');
 assert.equal(names(smoke,'haze').length,4);
 assert.equal(names(smoke,'rect').length,2);
 frame=armory.frameEffects([synth],11000,3500,'viewer-synth');
 armory.weapon(ended,prop,1,frame.shots.get(synth.source));armory.finishFrame(canvas);
 assert.equal(frame.shots.get(synth.source).age,10000);
 assert.equal(names(ended,'haze').length,0);
 assert.equal(canvas.dataset.muzzleFlash,'false');
 const fanout=Array.from({length:48},(_,n)=>({...synth,key:'source-'+n,source:'avatar-'+n}));
 frame=armory.frameEffects(fanout,11200,3500,'avatar-0');
 const qualified=[...frame.shots.values()].filter(q=>q.displayResidue);
 assert.equal(qualified.length,5,'maximum simultaneous extra particle groups');
 assert.equal(frame.shots.get('avatar-0').displayResidue,true,'keep the player cue during a busy frame');
 assert.ok(qualified.some(q=>q.source==='avatar-47'));
 const total=brush();
 for(const cue of frame.shots.values())armory.weapon(total,prop,1,cue);
 assert.equal(names(total,'haze').length,20,'budget applies to actual draw calls, not only data');

 // First observation after reconnect: a fresh event lights briefly, an already
 // fading event only paints its remaining haze, and an old one does not draw.
 const clock={worldMs:100_000,rate:1.5,paused:false};
 const old={...synth,key:'already-expired',source:'old-source',at:95_000};
 const fading={...synth,key:'remaining-haze',source:'fading-source',at:99_400};
 const fresh={...synth,key:'fresh-visual',source:'fresh-source',at:99_970};
 frame=armory.frameEffects([old,fading,fresh],12000,100_000,'viewer-synth',clock);
 assert.equal(frame.shots.has(old.source),false);
 assert.equal(frame.drawing.some(cue=>cue.key===old.key),false);
 const soft=brush();armory.weapon(soft,prop,1,frame.shots.get(fading.source));armory.finishFrame(canvas);
 assert.equal(canvas.dataset.muzzleFlash,'false');
 assert.equal(names(soft,'haze').length,4);
 const softAge=frame.shots.get(fading.source).age;
 assert.equal(softAge,400);
 const brief=brush();armory.weapon(brief,prop,1,frame.shots.get(fresh.source));armory.finishFrame(canvas);
 assert.equal(canvas.dataset.muzzleFlash,'true');
 assert.equal(names(brief,'arc').length,3);
 assert.equal(armory.frameEffects([fresh],12020,100_000,'viewer-synth',{...clock,paused:true}).shots.size,0);

});

test('the fullscreen perspective consumes the same event without allocating a simulation or enabling input',t=>{
 const oldPath=Object.getOwnPropertyDescriptor(globalThis,'Path2D');
 if(!oldPath||oldPath.configurable&&globalThis.Path2D==null){
  Object.defineProperty(globalThis,'Path2D',{value:class {},configurable:true});
  t.after(()=>{if(oldPath)Object.defineProperty(globalThis,'Path2D',oldPath);else delete globalThis.Path2D})
 }
 const original=globalThis.devicePixelRatio;
 Object.defineProperty(globalThis,'devicePixelRatio',{value:1,configurable:true});
 t.after(()=>{if(original===undefined)delete globalThis.devicePixelRatio;else
  Object.defineProperty(globalThis,'devicePixelRatio',{value:original,configurable:true})});
 const ctx=brush(),canvas={dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:360,height:640})};
 const scene=perspectiveView(canvas,{initial:0,figure:()=>assert.fail('unexpected real character'),canSee:()=>false});
 const args={x:0,y:0,room:'street',world:{at:()=>null},people:[],props:[],night:false,item:{model:'comet'}};
 scene.frame({...args,t:300,shot:{age:70,key:'same-visual-event',displayResidue:true}});
 assert.equal(canvas.dataset.flash,'true');
 assert.equal(names(ctx,'haze').length,4);
 ctx.calls.length=0;
 scene.frame({...args,t:800,shot:{age:570,key:'same-visual-event',displayResidue:true}});
 assert.equal(canvas.dataset.flash,'false');
 assert.equal(names(ctx,'arc').length,0);
 assert.equal(names(ctx,'haze').length,4);
 ctx.calls.length=0;
 scene.frame({...args,t:2400,shot:{age:2170,key:'same-visual-event',displayResidue:true}});
 assert.equal(names(ctx,'haze').length,0);
 scene.dispose();
});
