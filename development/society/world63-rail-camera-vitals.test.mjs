import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
// Exercise the same admitted-frame and native vitals-rendering branches
// in the official map with inert painters, no session, and fake read data.
const map=readFileSync(process.env.XILE_MAP_SOURCE||new URL('../../site/city2d.js',import.meta.url),'utf8');
const condition=readFileSync(process.env.XILE_SCENE_CONDITION_SOURCE||new URL('../../site/city2d-scene-condition.js',import.meta.url),'utf8');
const guard=readFileSync(new URL('../../site/city2d-visual-return.js',import.meta.url),'utf8');
const model=readFileSync(new URL('./player-scene-condition.mjs',import.meta.url),'utf8');
const section=(s,a,b)=>{
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);
};
const compileBody=(s,r)=>Function(s.replace(/^export /gm,'')+'\nreturn '+r+';')();
const painter=compileBody(condition.split('\n// The backpack')[0],'bindSceneCondition');
const ready=compileBody(guard.slice(0,guard.indexOf('// Scope must come')),'streetReentryStatus');
const project=compileBody(model,'sceneCondition');
const binding="const updateSceneCondition=bindSceneCondition($('world63Condition'));";
const normal="  updateSceneCondition(society?.tradeSnapshot()?.me?.sceneCondition);";
assert.ok(map.includes(binding)&&map.includes(normal));
const admitted=section(map,' const state=streetReentryStatus({painted:',' const manual=streetMovementInput');
const camera=section(map,'  if(passage?.windowSide?.()&&trainRide?.windowPose){','  updateDetention();updateWalk(t);');

function fixture(){
 const writes=[];
 function measured(obj,k,id,start){
  let value=start;Object.defineProperty(obj,k,{get(){return value},set(next){value=next;writes.push([id,k,next])}});return obj;
 }
 const alert=measured(measured({},'hidden','alert',true),'textContent','alert','');
 const rows=Object.fromEntries(['health','shield'].map((k,i)=>{
  const count=measured({},'textContent',k+' label','');
  const label=measured({querySelector:()=>count},'hidden',k+' row',true);
  const meter=measured(measured({dataset:{vital:k},parentElement:label},'value',k+' meter',0),'max',k+' meter',i?140:100);
  return [k,{label,meter,count}];
 }));
 const region=measured({querySelectorAll:()=>Object.values(rows).map(o=>o.meter),querySelector:()=>alert},'hidden','panel',true);
 const p={camera:'aisle',locked:false,trace:[],reads:0},sameId='fixture-existing-character';
 function snapshot(health,shield){
  const actor=Object.freeze({cid:sameId,health,fitness:50,vitals:Object.freeze({natural:shield})});
  const renderData=Object.freeze(project(actor,0));
  p.snapshot=Object.freeze({me:Object.freeze({cid:sameId,sceneCondition:renderData})});
 }
 snapshot(89,26);
 const f=Function('p','bindSceneCondition','streetReentryStatus','region',[
  "let x=17,y=29,last=0,lastTrainFrame=0,drawingLandscape=false;const canvas={dataset:{}};",
  "const mapEntryPainted=true,visualReturn={locked:()=>p.locked};",
  "const trainRide={windowPose:{},x:18,y:30};",
  "const passage={windowSide:()=>p.camera==='window'?1:0},exterior=()=>p.camera==='outside';",
  "const society={sceneClockReady:()=>true,visualReturnPending:()=>false,visualReturnScope:()=>'a'.repeat(64),",
  "tradeSnapshot:()=>{p.reads++;return p.snapshot}};",
  "const $=id=>id==='world63Condition'?region:null,document={body:{hasAttribute:()=>true}};",
  "const benchPosture={stand(){}},clearInput=()=>{};let path=[],nav='',libraryReaderPage=null;",
  "const queueMainFrame=()=>p.trace.push('queue'),resumeStreetView=()=>true;",
  "const pad=()=>{},paintRailCabinWindow=()=>p.trace.push('window'),draw=()=>p.trace.push('outside'),revealStreetView=()=>{};",
  binding,
  'function frame(t){',admitted,camera,normal,"p.trace.push('ordinary');}",
  'return {frame,pos:()=>[x,y],landscape:()=>drawingLandscape};'
 ].join('\n'))(p,painter,ready,region);
 const show=()=>Object.fromEntries(Object.entries(rows).map(([k,r])=>[k,r.label.hidden?null:r.count.textContent]));
 f.frame(100);
 assert.deepEqual(show(),{health:'89/100',shield:'26/30'});
 return {p,f,writes,show,snapshot};
}

test('a same-character zero shield snapshot appears from the cabin window even when no scenery frame is due',()=>{
 const {p,f,writes,show,snapshot}=fixture();
 p.camera='window';f.frame(150);
 const draws=p.trace.filter(x=>x==='window').length;
 snapshot(89,0);f.frame(155);
 assert.deepEqual(show(),{health:'89/100',shield:'0/30'});
 assert.equal(p.trace.filter(x=>x==='window').length,draws);
 writes.length=0;snapshot(89,0);f.frame(160);
 assert.deepEqual(writes,[],'same valid values do not produce extra HUD writes');
});

test('the exterior camera keeps both confirmed values and ordinary visual position restoration',()=>{
 const {p,f,show,snapshot}=fixture();
 p.camera='outside';f.frame(150);
 snapshot(83,0);f.frame(155);
 assert.deepEqual(show(),{health:'83/100',shield:'0/30'});
 assert.deepEqual(f.pos(),[17,29]);assert.equal(f.landscape(),false);
 assert.ok(p.trace.includes('outside'));
});

test('the existing role-change gate prevents both rail paths from presenting a different read',()=>{
 const {p,f,show,snapshot}=fixture();
 p.locked=true;snapshot(83,0);
 const reads=p.reads;
 for(const mode of ['window','outside']){p.camera=mode;f.frame(150);}
 assert.equal(p.reads,reads);
 assert.deepEqual(show(),{health:'89/100',shield:'26/30'});
 assert.ok(!p.trace.includes('window')&&!p.trace.includes('outside'));
});
