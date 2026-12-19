// Offline fixture ONLY. Inputs: decoded local R139 city2d.js, open-world.html and
// city2d-scene-condition.js. Never fetch the official society endpoint, login or write a save.
// node tools/qa/world63-lake-projection-semantic.mjs MAP HTML HUD
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [map,html,hud]=process.argv.slice(2).map(p=>readFileSync(p,'utf8'));
const section=id=>html.match(new RegExp('<section hidden id="'+id+'"[^>]*>[\\s\\S]*?</section>'))?.[0];
assert.ok(section('world63Condition')&&section('world63Lake'));
const lake=section('world63Lake');
assert.equal((lake.match(/<button\b/g)||[]).length,1);
assert.match(lake,/<button id="world63LakeAssist" type="button">辅助回岸<\/button>/);
assert.match(section('world63Condition'),/data-vital="health".*aria-label="生命值"/);
assert.match(section('world63Condition'),/data-vital="shield".*aria-label="护盾值（含防具）"/);
const slice=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+1);assert.ok(i>=0&&j>i);return map.slice(i,j)};
const lakeUI=slice('function lakeSwimAssessment(){','function steer(');
const binder=hud.split('// The backpack reads')[0].replace('export function bindSceneCondition','function bindSceneCondition');
assert.ok(lakeUI.includes("addEventListener('click'")&&lakeUI.includes('readOnly!==true'));
const run=Function('q', '"use strict";'+ `
const node=()=>({hidden:true,value:0,max:0,textContent:''}), labels={}, meters=[];
for(const key of ['health','shield','protection']){
 const count=node(),label={...node(),querySelector:()=>count}, meter={...node(),dataset:{vital:key},parentElement:label};meters.push(meter);labels[key]={count,label,meter};
}
const injury=node(),condition={...node(),querySelectorAll:()=>meters,querySelector:()=>injury};
let captured=null;const nodes={world63Condition:condition,world63Lake:node(),world63LakeStatus:node(),
 world63LakeAssist:{...node(),addEventListener:(kind,fn)=>{if(kind==='click'){if(captured)throw Error('second listener');captured=fn;}}}};
const $=id=>nodes[id],scope='a'.repeat(64),cid='fixture-only',foot=q.kind?{kind:q.kind}:null;
const snapshot=q.absent?null:{readOnly:!q.notReadOnly,visualReturnScope:q.wrongScope?'b'.repeat(64):scope,
 me:{cid,generation:1,sceneCondition:{swimTrained:!!q.trained,health:{value:76,max:100},shield:{value:40,max:100}}}};
const society={tradeSnapshot:()=>snapshot,visualReturnScope:()=>q.noScope?null:scope,
 sessionRejected:()=>!!q.rejected,pedestrianIntentIdentity:()=>({cid:q.wrongActor?'other':cid,scope}),roadClockPaused:()=>!!q.paused};
const document={hidden:false},paused=()=>false,manualLakeFooting=()=>foot;
let messages=[],stopped=0,cleared=0,requests=0;const tell=s=>messages.push(s);
const world={at:()=>({key:121})},x=0,y=0,walkable=()=>true,blocker=()=>null;
const lakeReturnPoint=()=>{requests++;return {x:1,y:2}},stop=()=>{stopped++},clearInput=()=>{cleared++};
`+binder+lakeUI+`
const ownsProjection=!!snapshot?.readOnly&&snapshot.visualReturnScope===scope&&!q.noScope&&!q.rejected&&!q.wrongActor;
// Caller simulates accepted/withheld read-only snapshots; binder is presentation, not authorization.
bindSceneCondition(condition)(ownsProjection?snapshot.me.sceneCondition:null);
showLakeStatus(foot);
if(q.activate)captured();
return {declaredViewport:[320,568],label:nodes.world63LakeStatus.textContent,waterHidden:nodes.world63Lake.hidden,
 button:{text:nodes.world63LakeAssist.textContent,disabled:nodes.world63LakeAssist.disabled},
 health:labels.health.label.hidden?null:labels.health.count.textContent,
 shield:labels.shield.label.hidden?null:labels.shield.count.textContent,
 stopped,cleared,requests,messages,handler:typeof captured==='function'};
`);
const cases=[
 ['shallow',{kind:'shore',activate:true},'湖边浅水',true,1],
 ['deep-unverified',{kind:'deep'},'湖中深水 · 游泳资格未核实，建议回岸',true,0],
 ['deep-verified',{kind:'deep',trained:true},'湖中深水 · 已核验游泳资格',true,0],
 ['foreign-scope',{kind:'deep',trained:true,wrongScope:true},'湖中深水 · 游泳资格未核实，建议回岸',false,0],
 ['foreign-actor',{kind:'deep',trained:true,wrongActor:true},'湖中深水 · 游泳资格未核实，建议回岸',false,0],
 ['denied',{kind:'deep',trained:true,rejected:true},'湖中深水 · 游泳资格未核实，建议回岸',false,0],
 ['paused',{kind:'deep',paused:true,activate:true},'湖中深水 · 游泳资格未核实，建议回岸',true,0],
 ['dry',{},'',true,0],
];
for(const [name,q,title,showBars,calls] of cases){
 const a=run(q);assert.equal(a.label,title,name);assert.equal(a.waterHidden,name==='dry');
 assert.equal(a.health,showBars?'76/100':null);assert.equal(a.shield,showBars?'40/100':null);
 assert.equal(a.requests,calls);assert.equal(a.stopped,calls);assert.equal(a.cleared,calls);assert.equal(a.handler,true);
 if(name==='paused')assert.equal(a.button.disabled,true);
}
console.log(JSON.stringify({cases:cases.length,scope:'offline synthetic projections; actual R139 DOM semantics and callbacks',declaredViewport:[320,568],cssViewportMeasured:false,networkWrites:0}));
