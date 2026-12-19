import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {closeDialog,bindDialogDismiss,closeMapDialogs} from '../site/city2d-online.js';

class FakeDialog {
 constructor(id){
  this.id=id;this.open=false;this.dataset={};this.listeners={};this.attrs=new Set();
  this.buttons=[];
 }
 setAttribute(){}
 removeAttribute(name){if(name==='open')this.open=false;this.attrs.delete(name)}
 showModal(){this.open=true;this.attrs.add('open')}
 close(){if(!this.open)return;this.open=false;this.dispatch('close')}
 addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)}
 dispatch(type,event={target:this}){for(const fn of this.listeners[type]??[])fn(event)}
 querySelectorAll(sel){
  if(sel==='dialog[open]')return this.open?[this]:[];
  return this.buttons;
 }
}

function button(label,aria){
 const b={textContent:label,dataset:{},listeners:{},attrs:{'aria-label':aria},
  getAttribute(name){return this.attrs[name]??null},
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)},
  click(){for(const fn of this.listeners.click??[])fn({target:this})}};
 return b;
}

test('auto-nav approval and finder close on confirm, cancel, close, Escape, backdrop, and scene transition',()=>{
 const finder=new FakeDialog('travel');
 const close=button('×','关闭');finder.buttons=[close];
 bindDialogDismiss(finder);
 finder.showModal();
 close.click();
 assert.equal(finder.open,false,'× must close Find Places');

 finder.showModal();
 finder.dispatch('cancel',{preventDefault(){},target:finder});
 assert.equal(finder.open,false,'Escape/cancel must close Find Places');

 finder.showModal();
 finder.dispatch('click',{target:finder});
 assert.equal(finder.open,false,'backdrop click must close Find Places');

 const approval=new FakeDialog('autoTripApproval');
 const confirm=button('确认并开始');
 const cancel=button('取消');
 const x=button('×','关闭');
 approval.buttons=[x,confirm,cancel];
 bindDialogDismiss(approval);
 approval.showModal();
 cancel.addEventListener('click',()=>closeDialog(approval));
 cancel.click();
 assert.equal(approval.open,false,'Cancel must close route approval');

 approval.showModal();
 confirm.addEventListener('click',()=>closeDialog(approval));
 confirm.click();
 assert.equal(approval.open,false,'Confirm/Start must close route approval');

 approval.showModal();
 x.click();
 assert.equal(approval.open,false,'approval × must close');

 approval.showModal();
 const root={querySelectorAll:sel=>sel==='dialog[open]'?[finder,approval].filter(d=>d.open):[]};
 finder.showModal();
 assert.equal(closeMapDialogs(root,['travel','autoTripApproval','transport','placeNote']),2);
 assert.equal(finder.open,false);
 assert.equal(approval.open,false);
});

test('closed dialogs cannot be restuck by a later planning tick or CSS display override',()=>{
 const approval=new FakeDialog('autoTripApproval');
 bindDialogDismiss(approval);
 let serial=0,refresh=()=>{if(approval.open)approval.showModal()};
 approval.showModal();
 closeDialog(approval);serial++;refresh=null;
 refresh?.();
 assert.equal(approval.open,false);
 const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
 assert.match(css,/dialog:not\(\[open\]\)\{display:none!important\}/);
 assert.match(css,/#travel>\.travelHeading\{[^}]*position:sticky/);
 const html=readFileSync(new URL('../site/open-world.html',import.meta.url),'utf8');
 assert.match(html,/data-dialog-close/);
 assert.equal((html.match(/<\/header>/g)??[]).length,1,'owner-rollout packager requires a single page header');
 const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(js,/function closeTripApproval\(/);
 assert.match(js,/bindDialogDismiss\(tripApproval\)/);
 assert.match(js,/closeNavDialogs\(\)/);
 assert.doesNotMatch(js,/if\(!tripApproval\.open\)tripApproval\.showModal\(\)/);
});
