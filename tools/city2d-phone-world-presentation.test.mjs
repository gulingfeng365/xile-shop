import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const js=read('city2d.js'),css=read('city2d.css'),transit=read('city2d-transit.js'),html=read('open-world.html');
const ctl=js.slice(js.indexOf('function phoneWorldPresentation('),js.indexOf('let closeViewTools='));
const install=vm.runInNewContext(ctl+'\nphoneWorldPresentation');

function setup({mobile=true,native=true}={}){
 const entries={},attrs=new Map(),calls=[];
 const doc={fullscreenElement:null,fullscreenEnabled:true,modal:false,
  querySelector(s){assert.equal(s,'dialog:modal');return this.modal},
  addEventListener(name,f){entries[name]=f},
  async exitFullscreen(){calls.push('exit');this.fullscreenElement=null;entries.fullscreenchange()}};
 const frame={
  requestFullscreen:async()=>{
   calls.push('native-request');
   if(!native)throw Error('unsupported');
   doc.fullscreenElement=frame;entries.fullscreenchange();
  },
  setAttribute(k,v){attrs.set(k,v)},removeAttribute(k){attrs.delete(k)}
 };
 const focus=id=>({focus:opt=>calls.push([id,opt.preventScroll])});
 const enter=focus('enter'),leave=focus('leave'),returnFocus=focus('view');
 let rotate;
 const media={matches:mobile,addEventListener(e,cb){assert.equal(e,'change');rotate=cb}};
 const state=install({frame,enter,leave,returnFocus,doc,media,notice:t=>calls.push(t)});
 return {calls,attrs,doc,frame,enter,leave,state,rotate(m){media.matches=m;rotate()},systemExit(){doc.fullscreenElement=null;entries.fullscreenchange()},
  esc(){let prevented=false,stopped=false;entries.keydown({key:'Escape',preventDefault(){prevented=true},stopPropagation(){stopped=true}});assert.equal(stopped,prevented);return prevented}};
}
test('touch phone opens a true fullscreen of the game frame and system exit restores the view toggle',async()=>{
 const f=setup();
 assert.equal(f.enter.hidden,false);assert.equal(f.leave.hidden,true);
 assert.equal(await f.enter.onclick(),true);
 assert.equal(f.doc.fullscreenElement,f.frame);assert.equal(f.attrs.get('data-map-presentation'),'native');
 assert.equal(f.state.native(),true);assert.equal(f.enter.hidden,true);assert.equal(f.leave.textContent,'退出全屏');
 f.rotate(false);assert.equal(f.leave.hidden,false,'rotation never strands the active view');
 f.systemExit();assert.equal(f.state.native(),false);assert.equal(f.attrs.size,0);assert.equal(f.leave.hidden,true);assert.equal(f.enter.hidden,true);
 assert.deepEqual(f.calls,['native-request',['leave',true],['view',true]]);
});
test('rejected fullscreen keeps a truthful in-page mode and does not dismiss modal dialogs',async()=>{
 const f=setup({native:false});
 assert.equal(await f.enter.onclick(),true);
 assert.equal(f.doc.fullscreenElement,null);assert.equal(f.attrs.get('data-map-presentation'),'immersive');
 assert.equal(f.state.native(),false);assert.equal(f.leave.textContent,'退出沉浸');
 f.doc.modal=true;assert.equal(f.esc(),false);assert.equal(f.leave.hidden,false);
 f.doc.modal=false;assert.equal(f.esc(),true);assert.equal(f.leave.hidden,true);
 assert.equal(f.calls.includes('exit'),false);
 assert.match(f.calls[1],/未进入全屏/);
});
test('fine pointer entry makes no fullscreen request; active modal or foreign fullscreen cannot be stolen',async()=>{
 const f=setup({mobile:false});
 assert.equal(f.enter.hidden,true);assert.equal(await f.enter.onclick(),false);assert.deepEqual(f.calls,[]);
 f.rotate(true);f.doc.modal=true;assert.equal(await f.enter.onclick(),false);
 f.doc.modal=false;f.doc.fullscreenElement={};assert.equal(await f.enter.onclick(),false);assert.deepEqual(f.calls,[]);
 f.doc.fullscreenElement=null;assert.equal(await f.enter.onclick(),true);assert.equal(await f.leave.onclick(),true);
 assert.deepEqual(f.calls,['native-request',['leave',true],'exit',['view',true]]);
});
test('the official frame retains route confirmation, vehicle and transit docks, and first-person remains an explicit camera action',()=>{
 assert.match(js,/frame:worldFrame,enter,leave/);
 assert.match(js,/\(pointer:coarse\) and \(max-width:680px\), \(pointer:coarse\) and \(orientation:landscape\) and \(max-height:500px\)/);
 assert.match(js,/realFullscreen=\(\)=>document.fullscreenElement===worldViewport\|\|mapPresentation\?\.native/);
 assert.match(js,/\(world63OwnerPlay&&worldFrame\|\|document.body\)\.append\(tripApproval\)/);
 assert.match(transit,/dialogHome=formalVehicles\?dialog.parentElement:document.body/);
 assert.match(transit,/dialogHome\.append\(dialog\)/);
 assert.match(css,/\.frame\[data-map-presentation\] > #world63TransitDock\{/);
 assert.match(css,/\.frame\[data-map-presentation\] > main > #play\{/);
 assert.match(css,/height:100dvh;max-width:none/);
 assert.match(html,/<body\b[^>]*\bdata-world63-owner-play\b[^>]*><div class="frame">/);
 for(const id of ['transport','inventory','armory','placeNote','travel'])assert.match(html,new RegExp('<dialog[^>]+id="'+id+'"'));
 assert.match(html,/<\/dialog>\s*<\/div><\/body>/);
});
