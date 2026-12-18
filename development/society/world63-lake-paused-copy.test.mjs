import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Only paint the original local lake HUD with ordinary synthetic clock
// inputs. No browser, network, character-state write or movement model.
const map=readFileSync(process.env.XILE_MAP_SOURCE||new URL('../../site/city2d.js',import.meta.url),'utf8');
const anchor='function manualLakeFooting(){';
assert.equal(map.split(anchor).length,2);
const start=map.indexOf(anchor),end=map.indexOf('function steer(a,b,manual=false){',start);
assert.ok(end>start);
const original=map.slice(start,end);
const bind=Function('p',[
 "const document={get hidden(){return p.hidden}},paused=()=>p.modal;",
 "const society={roadClockPaused:()=>p.confirmed,tradeSnapshot:()=>({paused:p.previous,me:{sceneCondition:{swimTrained:false}}})};",
 "const indoor=()=>false,car=false,cycleRide=false,cab=false,passage=false,bridgeRide=false;",
 "const trainRide=false,silverRide=false,coastRide=false,inDetention=()=>false,world63ScopedPlay=true;",
 "const x=42,y=47,tile={key:'synthetic-lake'},world={at:()=>tile};",
 "const lakeFooting=()=>({kind:'shore'}),lakeReturnPoint=()=>Object.freeze({x:42,y:59});",
 "const walkable=()=>true,blocker=()=>undefined,stop=()=>p.calls.push('stop'),clearInput=()=>p.calls.push('clearInput');",
 "const control={textContent:'辅助回岸',disabled:false,addEventListener(type,fn){this.click=fn}};",
 "const status={textContent:''},panel={hidden:true};",
 "const $=id=>({world63LakeAssist:control,world63LakeStatus:status,world63Lake:panel})[id];",
 "const tell=v=>{p.shared=v;p.calls.push(v)};",
 original,
 "return {click:()=>control.click(),target:()=>shoreAssist,paint(){showLakeStatus(manualLakeFooting());",
 "return {label:status.textContent,action:control.textContent,disabled:control.disabled,hidden:panel.hidden}}};"
].join('\n'));

function fixture(){
 const p={hidden:false,modal:false,confirmed:false,previous:false,shared:'另一项操作提示',calls:[]};
 return {p,hud:bind(p)};
}

test('on a real pause after return the wet HUD says paused rather than claiming current movement',()=>{
 const {p,hud}=fixture();hud.click();
 const target=hud.target();
 assert.ok(target);
 p.hidden=true;
 assert.equal(hud.paint().label,'湖边浅水');
 p.hidden=false;p.confirmed=true;
 assert.deepEqual(hud.paint(),{label:'湖边浅水 · 回岸暂停',action:'取消辅助',disabled:true,hidden:false});
 assert.equal(hud.target(),target);
 assert.equal(p.shared,'已开启回岸辅助。');
 assert.deepEqual(p.calls,['stop','clearInput','已开启回岸辅助。']);
});

test('an unconfirmed clock does not claim a pause where the existing local gate allows assistance',()=>{
 const {p,hud}=fixture();hud.click();
 p.hidden=true;hud.paint();
 p.hidden=false;p.confirmed=null;
 assert.deepEqual(hud.paint(),{label:'湖边浅水',action:'取消辅助',disabled:false,hidden:false});
});

test('resume clears the note without changing the target or a newer shared message; idle stays neutral',()=>{
 const idle=fixture();idle.p.confirmed=true;
 assert.deepEqual(idle.hud.paint(),{label:'湖边浅水',action:'辅助回岸',disabled:true,hidden:false});
 assert.equal(idle.p.shared,'另一项操作提示');
 const {p,hud}=fixture();hud.click();const target=hud.target();
 p.confirmed=true;hud.paint();p.shared='一条新的游戏提示';
 p.confirmed=false;
 assert.deepEqual(hud.paint(),{label:'湖边浅水',action:'取消辅助',disabled:false,hidden:false});
 assert.equal(p.shared,'一条新的游戏提示');assert.equal(hud.target(),target);
});
