import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const extract=(s,a,b)=>{
 const left=s.indexOf(a), right=s.indexOf(b,left+a.length);
 if(left<0||right<0)throw Error('missing test anchor '+a);
 return s.slice(left,right)
};
function check(city,guide){
 const body=extract(guide,'export function journeyGuide','// Long travel').replace('export ','');
 const restore=extract(city,'function restoreMapPickStatus',"document.addEventListener('pointerdown'");
 const display=extract(city,' publish:update=>{','}):null;\nlet silverRide').replace(' publish:update=>{','const publish=update=>{');
 const startPick=extract(city,' const startMapPick=mode=>{'," const mark=button('地图选点'");
 return Function([
 "let wall=0, good=false, path=null, pickingDestination=false,mapPickSearch=null,mapPickPress=null;",
 "const status={textContent:''}, journeyHud={hidden:true},journeyStatus={hidden:true,textContent:''},retryJourney={hidden:true};",
 "const $=id=>id==='status'?status:null;",
 "const tell=s=>status.textContent=s; const canvas={focus(){}},finder={close(){}},canPlanAtFeet=()=>true;",
 body,restore,display+';',startPick,
 "const guideController=journeyGuide({publish,canWalk:()=>true,currentPosition:()=>[0,0],atPlatform:()=>false,startWalk:()=>{path=good?[[0,0],[1,0]]:null;return path},walkActive:o=>o===path&&path?.length>0,stopWalk:()=>{path=null},setMarker:()=>{}, clearMarker:()=>{}, now:()=>wall,blockedRetryDelay:6000,blockedRetryLimit:Infinity});",
 "const read=()=>({text:status.textContent,retryHidden:retryJourney.hidden,pick:pickingDestination,path:path?.length??0});",
 "const tick=()=>{good=true; wall=6001; guideController.tick(); return read()};",
 "const start=()=>guideController.start({name:'总统府'},'步行',{x:2,y:0},{retryObstructions:true});",
 "const end=()=>{restoreMapPickStatus(mapPickSearch);mapPickSearch=null;pickingDestination=false;return read()};",
 "return {start,read,tick,end,startMapPick,tell};"
 ].join('\n'))();
}
function verify(city,guide,ok){
 const h=check(city,guide);h.start();ok(/暂时没有可走/.test(h.read().text)&&!h.read().retryHidden,'obstruction starts visible');
 h.startMapPick('ground');const shown=h.read();ok(/按 Esc/.test(shown.text)&&shown.pick==='ground','ground picking instruction visible');
 const resumed=h.tick();ok(resumed.text===shown.text&&resumed.pick==='ground'&&resumed.retryHidden&&resumed.path===2,'underlying route resumes, preserves picker prompt');
 const out=h.end();ok(/步行导航中/.test(out.text)&&!out.pick&&out.path===2,'closing picker restores latest route status');
 const other=check(city,guide);other.start();other.startMapPick('places');other.tell('会话警告');other.tick();ok(other.end().text==='会话警告','unrelated warning not erased');
 const plain=check(city,guide);plain.start();ok(/步行导航中/.test(plain.tick().text),'without map pick normally publishes walking status');
}

test('map picker keeps its instructions while old walk resumes',()=>{
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const guide=readFileSync(new URL('../site/city2d-journey-guide.js',import.meta.url),'utf8');
 verify(city,guide,assert.ok);
});
