import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Reuse the map's actual handler and cancellation function but no browser,
// player, transport data, network, or authoritative game state.
const map=readFileSync(process.env.XILE_MAP_SOURCE||new URL('../../site/city2d.js',import.meta.url),'utf8');
function extract(start,end){
 assert.equal(map.split(start).length,2,start);
 const i=map.indexOf(start),j=map.indexOf(end,i+start.length);
 assert.ok(j>i,end);return map.slice(i,j);
}
const click=extract("const busCancel=button('取消出行',",'\nconst busLastWalk=');
const existingCancel=extract('function cancelAutoTrip(){','\nfunction startAutoWalk(');
function makeReal(f){
 return new Function('f',
 'const {document,canvas,busHud,transitGuide,tell,stop,world63OwnerPlay}=f;\n'+
 'let autoTrip=f.trip,busWait=f.wait,silverRide=null,coastRide=null;\n'+
 'let button=(label,tap)=>({label,click:tap});\n'+
 existingCancel.replace('function cancelAutoTrip(){','function currentCancel(){')+
 '\nfunction cancelAutoTrip(){return f.finishVisible?true:currentCancel()}\n'+click+
 '\nreturn {busCancel,journey:()=>({autoTrip,busWait})};')(f);
}
function run(initial={}){
 const document={hidden:!!initial.background,body:{},querySelector(s){
  assert.equal(s,'dialog:modal');return initial.modal?{}:null;
 }};
 const unrelated={id:'separate-control'},focusLog=[],effects=[];
 const canvas={dataset:{autoTrip:'wait'},getClientRects:()=>initial.invisible?[]:[{}],
  focus(opts){focusLog.push(opts);document.activeElement=canvas}};
 let hidden=false;
 const busHud={get hidden(){return hidden},set hidden(v){
  hidden=v;if(v&&initial.uaResetsToBody)document.activeElement=document.body;
 }};
 const trip=initial.automatic?{state:'wait'}:null,wait={from:'fixture-stop'};
 const f={document,canvas,busHud,trip,wait,world63OwnerPlay:!initial.legacy,
  finishVisible:!!initial.finishVisible,
  transitGuide:{cancel(){effects.push('cancel guide');
   if(initial.otherFocusDuringCancel)document.activeElement=unrelated;
  }},
  stop(){effects.push('stop path')},tell(s){effects.push(s)}
 };
 const wired=makeReal(f);
 document.activeElement=initial.unfocused?unrelated:wired.busCancel;
 wired.busCancel.click();
 return {document,canvas,busHud,focusLog,effects,unrelated,...wired};
}

test('a focused stand-alone wait cancel returns to the visible map, without other state changes',()=>{
 const a=run();
 assert.equal(a.busHud.hidden,true);assert.deepEqual(a.journey(),{autoTrip:null,busWait:null});
 assert.deepEqual(a.effects,[]);
 assert.equal(a.document.activeElement,a.canvas);assert.deepEqual(a.focusLog,[{preventScroll:true}]);
});
test('focused automatic cancellation restores the map after native-style blur to body',()=>{
 const a=run({automatic:true,uaResetsToBody:true});
 assert.deepEqual(a.journey(),{autoTrip:null,busWait:null});
 assert.deepEqual(a.effects,['cancel guide','已取消自动出行，可继续手动操作。']);
 assert.equal(a.canvas.dataset.autoTrip,undefined);
 assert.equal(a.document.activeElement,a.canvas);assert.deepEqual(a.focusLog,[{preventScroll:true}]);
});
test('no focus theft: unfocused activation, another focus during cancel, modal, hidden map/document, and legacy mode',()=>{
 for(const opt of [
  {unfocused:true},{automatic:true,otherFocusDuringCancel:true},{modal:true},
  {invisible:true},{background:true},{legacy:true}
 ]){
  const a=run(opt);
  assert.equal(a.busHud.hidden,true);
  assert.deepEqual(a.journey(),{autoTrip:null,busWait:null});
  assert.deepEqual(a.focusLog,[]);
  if(opt.unfocused||opt.otherFocusDuringCancel)assert.equal(a.document.activeElement,a.unrelated);
 }
});
test('successful cancellation that leaves the HUD visible is not a focus transfer',()=>{
 const a=run({automatic:true,finishVisible:true});
 assert.equal(a.busHud.hidden,false);
 assert.equal(a.document.activeElement,a.busCancel);
 assert.deepEqual(a.focusLog,[]);
});
