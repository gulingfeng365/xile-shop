import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const layout=source.match(/^function phoneWorldPresentation\([\s\S]*?^}/m)[0];
const navigation=source.match(/^addEventListener\('keydown',e=>\{\n  if\(e.target===document.activeElement[\s\S]*?^}\);/m)[0];

function browser(layoutSource,{native=false,mobile=true}={}){
 const handlers={},win={},flags=new Set(),focus=[];
 const doc={fullscreenEnabled:native,fullscreenElement:null,modal:null,
  querySelector:()=>doc.modal,addEventListener:(event,cb)=>handlers[event]=cb};
 const frame={setAttribute:k=>flags.add(k),removeAttribute:k=>flags.delete(k),
  requestFullscreen:async()=>{doc.fullscreenElement=frame;}};
 const enter={},leave={focus:()=>focus.push('leave')},returnFocus={focus:()=>focus.push('return')};
 const ui=Function(layoutSource+'\nreturn phoneWorldPresentation;')()({frame,enter,leave,returnFocus,
  media:{matches:mobile,addEventListener:()=>{}},doc,notice:()=>{}});
 let path=[[10,10],[20,20]],cancelled=0,stopped=0;
 Function('addEventListener','document','canOrbit','paused','leverInput','pickingDestination','perspective','cab','car','passage','down','transitGuide','stop','indoor',navigation)(
  (event,cb)=>win[event]=cb,doc,()=>false,()=>!!doc.modal,()=>false,false,null,null,null,null,
  new Set(),{cancel:()=>cancelled++},()=>{stopped++;path=[];},()=>false);
 function esc({alreadyHandled=false,propagate=true}={}){
  const e={key:'Escape',code:'Escape',target:{tagName:'BUTTON'},defaultPrevented:alreadyHandled,stopped:false,
   preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true}};
  handlers.keydown(e);if(propagate&&!e.stopped&&!alreadyHandled)win.keydown(e);return e;
 }
 return {esc,open:enter.onclick,close:leave.onclick,doc,ui,flags,focus,
  progress:()=>({path,cancelled,stopped})};
}

test('Escape exiting the phone fallback has one result, preserving the current walk',async()=>{
 const legacy=browser(layout.replace('e.preventDefault();e.stopPropagation();exit()','e.preventDefault();exit()'));
 await legacy.open();
 assert.equal(legacy.esc().stopped,false);
 assert.deepEqual(legacy.progress(),{path:[],cancelled:1,stopped:1});
 const real=browser(layout);
 assert.equal(await real.open(),true);
 const prior=real.progress().path;
 assert.equal(real.esc().stopped,true);
 assert.equal(real.flags.has('data-map-presentation'),false);
 assert.equal(real.progress().path,prior);
 assert.deepEqual(real.progress(),{path:[[10,10],[20,20]],cancelled:0,stopped:0});
 assert.deepEqual(real.focus,['leave','return']);
 // Once ordinary map mode is restored, a new Escape can intentionally stop the route.
 assert.equal(real.esc().stopped,false);
 assert.equal(real.progress().cancelled,1);
});
test('ordinary, native fullscreen and open dialogs keep their own key handling',async()=>{
 const desktop=browser(layout,{mobile:false});assert.equal(await desktop.open(),false);
 assert.equal(desktop.esc().stopped,false);assert.equal(desktop.progress().cancelled,1);
 const full=browser(layout,{native:true});assert.equal(await full.open(),true);
 assert.equal(full.ui.native(),true);assert.equal(full.esc({propagate:false}).stopped,false);
 assert.equal(full.flags.has('data-map-presentation'),true);
 const modal=browser(layout);await modal.open();modal.doc.modal={};
 assert.equal(modal.esc().stopped,false);assert.equal(modal.progress().cancelled,0);
 assert.equal(modal.flags.has('data-map-presentation'),true);
 modal.doc.modal=null;
 assert.equal(modal.esc({alreadyHandled:true}).stopped,false);
 assert.equal(modal.flags.has('data-map-presentation'),true);
});
