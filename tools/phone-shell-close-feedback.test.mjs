import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

// Only the public game phone shell is run. Never execute its inner app.
const script=readFileSync(process.env.XILE_PHONE_SHELL_JS??new URL('../site/phone.js',import.meta.url),'utf8');
const html=readFileSync(process.env.XILE_PHONE_SHELL_HTML??new URL('../site/phone.html',import.meta.url),'utf8');
assert.match(html,/<p id="phone-app-status" role="status" aria-atomic="true"><\/p>/);
assert.match(html,/id="phone-close-app"[^>]*>关闭通信应用/);
assert.match(html,/data-app="telecom" data-entry="calls"/);

function shell(){
 const nodes=new Map(),frames=[],outside=[],writes=[],sent=[],clock=[];
 class Element {
  constructor(tag,id=''){this.tag=tag;this.id=id;this.attrs={};this.handlers={};this.children=[];this.hidden=true;this.value='';this.textContent='';}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]??null}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f)}
  emit(k,v={}){for(const f of this.handlers[k]??[])f(v)}
  querySelector(){return this.child??=new Element('stub')}
  append(...v){for(const child of v)child.parentElement=this;this.children.push(...v)}
  replaceChildren(...v){this.children=[];this.append(...v)}
  focus(){}
  remove(){this.removed=true;if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(v=>v!==this);}
 }
 function get(id){if(!nodes.has(id))nodes.set(id,new Element('node',id));return nodes.get(id);}
 const actions=new Element('div');actions.hidden=false;
 actions.append(get('phone-return-app'),get('phone-close-app'));
 get('phone-running').append(get('phone-app-status'),actions);
 const callEntry=new Element('a'),notesEntry=new Element('a');
 callEntry.dataset={app:'telecom',entry:'calls'};notesEntry.dataset={app:'notes'};
 const document={getElementById:get,
  querySelectorAll:sel=>sel==='.phone-device a[data-app]'?[callEntry,notesEntry]:[],
  createElement(tag){
   const e=new Element(tag);
   if(tag==='iframe'){
    frames.push(e);
    e.contentDocument={getElementById:()=>null};
    e.contentWindow={postMessage(...m){sent.push(m);throw Error('No inner frame messages expected in this read-only fixture.')}};
   }
   return e;
  },
  addEventListener(){}
 };
 const window={setInterval(){return 1},clearInterval(){},setTimeout(f){clock.push(f);return clock.length},clearTimeout(){},addEventListener(){}};
 const location=new URL('/phone','https://offline-phone-shell.invalid');
 location.assign=()=>{outside.push('navigate');throw Error('no external navigation')};
 runInNewContext(script,{document,window,location,URLSearchParams,navigator:{onLine:true,mediaDevices:{getUserMedia(){outside.push('media');throw Error('no media access')}}},
  fetch(){outside.push('fetch');throw Error('no requests in shell fixture')},localStorage:{getItem:()=>null,setItem(){writes.push('storage');throw Error('no local storage mutation')}}},
  {filename:'declared-site-phone.js'});
 const press=id=>get('phone-'+id).emit('click');
 function enter(){
  let claimed=false;callEntry.emit('click',{button:0,preventDefault(){claimed=true}});assert.equal(claimed,true);
 }
 return {enter,press,notes:()=>notesEntry.emit('click',{button:0,preventDefault(){}}),frames,last:()=>frames.at(-1),closed:()=>get('phone-app-status').textContent,
  active:()=>!get('phone-running').hidden,actions,visible:id=>!get('phone-'+id+'-view').hidden,
  readOnly(){assert.deepEqual(outside,[]);assert.deepEqual(writes,[]);assert.deepEqual(sent,[])}};
}

test('close during a pending game dialer load removes the in-app frame and leaves a visible status on the home screen',()=>{
 const f=shell();assert.equal(f.active(),false);f.enter();
 assert.equal(f.frames.length,1);assert.equal(f.last().attrs.src,'/telecom?embed=phone#handset');
 assert.match(f.closed(),/通信应用已打开/);
 f.press('close-app');
 assert.equal(f.last().removed,true);assert.equal(f.visible('home'),true);assert.equal(f.visible('telecom'),false);
 assert.equal(f.active(),true);assert.equal(f.actions.hidden,true);
 assert.match(f.closed(),/通信应用已关闭，可从手机主页重新打开/);
 f.readOnly();
});

test('explicit home and lock retain the same game communication frame, not a false close',()=>{
 const f=shell();f.enter();const active=f.last();
 f.press('home');assert.equal(f.visible('home'),true);assert.equal(f.active(),true);
 assert.match(f.closed(),/通信应用留在后台/);assert.notEqual(active.removed,true);
 f.press('sleep');assert.equal(f.visible('lock'),true);
 assert.match(f.closed(),/通信应用留在后台/);assert.equal(f.frames.length,1);
 f.press('unlock');assert.notEqual(active.removed,true);f.readOnly();
});

test('after explicit close, a new intentional open clears that status and an old delayed load cannot replace the new value',()=>{
 const f=shell();f.enter();const old=f.last();f.press('close-app');
 assert.match(f.closed(),/已关闭/);
 f.enter();const current=f.last();assert.notEqual(current,old);assert.equal(f.frames.length,2);
 assert.equal(f.actions.hidden,false);assert.match(f.closed(),/通信应用已打开/);
 old.emit('load');assert.match(f.closed(),/通信应用已打开/);f.readOnly();
});

test('a new unrelated activity clears the dormant message without opening communication again',()=>{
 const f=shell();f.enter();f.press('close-app');f.notes();
 assert.equal(f.active(),false);assert.equal(f.visible('notes'),true);assert.equal(f.frames.length,1);
 assert.equal(f.last().removed,true);f.readOnly();
});
