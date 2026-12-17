import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pocket} from '../site/city2d-pocket.js';
import {officialBackpackURL,officialNutritionURL} from '../site/city2d-official-backpack.js';

const scope='a'.repeat(64), take='拿出旅行笔记本', stow='收起旅行笔记本';
const row={id:'notes',name:'纸上旅行笔记本',quantity:1};
const projection=items=>Response.json({source:'official-owned-sku',access:'read-only',truncated:false,items,actorScope:scope});
const drain=()=>new Promise(resolve=>setImmediate(resolve));

function mount(t){
 const ids=new Map(),documentEvents=new Map(),windowEvents=new Map();
 const brush=new Proxy({createRadialGradient:()=>({addColorStop(){}})}, {get:(target,key)=>target[key]??(()=>{})});
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.handlers=new Map();this.dataset={};this.attrs={};this.style={};this.textContent='';this.open=false;this.hidden=false}
  get isConnected(){return this===body||!!this.parent?.isConnected}
  get firstElementChild(){return this.children[0]}
  setAttribute(key,value){this.attrs[key]=String(value)}
  append(...nodes){for(const node of nodes){node.remove();node.parent=this;this.children.push(node)}}
  after(...nodes){for(const node of [...nodes].reverse()){node.remove();node.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this)+1,0,node)}}
  remove(){if(this.parent){this.parent.children.splice(this.parent.children.indexOf(this),1);this.parent=null}}
  replaceChildren(...nodes){for(const node of [...this.children])node.remove();this.append(...nodes)}
  querySelectorAll(selector){
   const direct=selector.startsWith(':scope > ');
   const part=direct?selector.slice(9):selector;
   const matches=node=>part.startsWith('.')
    ?node.className?.split(' ').includes(part.slice(1))
    :part.startsWith('[')?(()=>{const [key,value]=part.slice(1,-1).split('=');return Object.hasOwn(node.attrs,key)&&(value===undefined||node.attrs[key]===value)})():node.tag===part;
   return this.children.flatMap(node=>[...(matches(node)?[node]:[]),...(direct?[]:node.querySelectorAll(part))])
  }
  querySelector(s){return this.querySelectorAll(s)[0]??null}
  addEventListener(event,fn){this.handlers.set(event,fn)}
  getContext(){return brush}
  focus(){}
  showModal(){this.open=true}
  close(){if(this.open){this.open=false;this.handlers.get('close')?.()}}
 }
 const body=new Element('body');
 function create(tag,id,parent=body){const node=new Element(tag);parent.append(node);if(id){node.id=id;ids.set(id,node)}return node}
 for(const id of ['kit','kitGrid','kitLoans','armoryOpen','kitNav','carnival','photo','pocket'])create('div',id);
 const dialog=create('dialog','inventory'), pad=create('button','useItem'), canvas=create('canvas','game');
 create('p','intro',dialog);create('section',null,dialog);create('span',null,pad);
 // These are the live map's initial controls; no browser or world is started.
 const doc={hidden:false,createElement:tag=>new Element(tag),getElementById:id=>ids.get(id),
  addEventListener:(event,fn)=>documentEvents.set(event,fn)};
 const original={document:globalThis.document,window:globalThis.window,addEventListener:globalThis.addEventListener};
 Object.assign(globalThis,{document:doc,window:{addEventListener:(event,fn)=>windowEvents.set(event,fn)},addEventListener(){}});
 t.after(()=>{for(const [key,value] of Object.entries(original))if(value===undefined)delete globalThis[key];else globalThis[key]=value});

 let clock=1000,eligible=true,current=scope,exactReads=0,lookup=()=>projection([row]);
 t.mock.method(performance,'now',()=>clock);
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(options?.method,undefined,'opening, taking and stowing must not write');
  if(url===officialBackpackURL)return projection([row]);
  if(url===officialBackpackURL+'?sku=notes'){exactReads++;return lookup(options.signal)}
  if(url===officialNutritionURL)return Response.json({status:{satiation:70,thirst:55,updatedAt:null},rules:{}});
  assert.fail('unrequested service: '+url)
 });
 const model=pocket(canvas,()=>true,()=>{},()=>{},{
  official:true,officialIdentity:()=>current,notebookAllowed:()=>eligible,free:()=>true,
  state:()=>({paused:false,me:{bag:{}}}),post:()=>assert.fail('notebook UI wrote to the game')
 });
 const button=async()=>{
  const shelf=dialog.children.find(node=>node.id==='officialMapBackpack');
  return shelf.querySelector('ul').querySelector('button')
 };
 const open=async()=>{ids.get('pocket').onclick();await drain();assert.ok(dialog.open);return button()};
 const click=control=>control.onclick({currentTarget:control});
 const show=hidden=>{doc.hidden=hidden;documentEvents.get('visibilitychange')()};
 return {model,dialog,canvas,pad,button,open,click,show,exactReads:()=>exactReads,
  advance:value=>{clock=value},eligible:value=>{eligible=value},scope:value=>{current=value},lookup:fn=>{lookup=fn},
  page:event=>windowEvents.get(event)({persisted:true})};
}

test('an open backpack button follows expired same-role notebook permission, without remounting or spending an item',async t=>{
 const f=mount(t);
 await f.click(await f.open());assert.equal(f.canvas.dataset.item,'owned-notebook');
 const control=await f.open();
 assert.equal(control.textContent,stow);assert.equal(f.exactReads(),1);
 f.advance(18_001);f.model.syncOwnerEquipment();
 assert.equal(f.canvas.dataset.item,undefined);assert.equal(f.pad.hidden,true);
 assert.equal(await f.button(),control,'stay on the same focused control');
 assert.equal(control.textContent,take);
 assert.equal(control.disabled,false);
 await f.click(control);
 assert.equal(f.canvas.dataset.item,'owned-notebook','click re-verifies and takes instead of trying to stow twice');
 assert.equal(f.exactReads(),2);
});

test('temporary ineligibility updates a visible control in place, and scope loss disables that old control',async t=>{
 const f=mount(t);
 const control=await f.open();assert.equal(control.textContent,take);
 f.eligible(false);f.model.syncOwnerEquipment();assert.equal(control.disabled,true);
 await f.click(control);assert.equal(f.exactReads(),0);
 f.eligible(true);f.model.syncOwnerEquipment();assert.equal(control.disabled,false);
 f.scope(null);f.model.syncOwnerEquipment();
 assert.equal(control.disabled,true);assert.equal(control.hidden,true);
 await f.click(control);assert.equal(f.exactReads(),0);
});

test('background clears the hand, then the same role is offered a fresh take; it is not automatically equipped',async t=>{
 const f=mount(t);
 await f.click(await f.open());assert.equal(f.canvas.dataset.item,'owned-notebook');
 const before=await f.open();assert.equal(before.textContent,stow);
 f.show(true);assert.equal(f.canvas.dataset.item,undefined);assert.equal(before.isConnected,false);
 f.show(false);await drain();
 assert.equal((await f.button()).textContent,take);
 assert.equal(f.exactReads(),1);
 assert.equal(f.canvas.dataset.item,undefined);
 await f.click(await f.button());assert.equal(f.canvas.dataset.item,'owned-notebook');
 assert.equal(f.exactReads(),2);
});

test('a read begun before backgrounding cannot override a new explicit same-role take after return',async t=>{
 const f=mount(t);
 let finish,started;
 f.lookup(signal=>{started=signal;return new Promise(resolve=>{finish=resolve})});
 const previous=f.click(await f.open());assert.ok(started);
 f.show(true);assert.equal(started.aborted,true);
 f.lookup(()=>projection([row]));f.show(false);await drain();
 const next=await f.button();
 await f.click(next);assert.equal(f.canvas.dataset.item,'owned-notebook');
 finish(projection([row]));await previous;
 assert.equal(f.canvas.dataset.item,'owned-notebook','the expired read must not clear the new hand state');
 assert.equal(f.exactReads(),2);
});

test('restoring the same page keeps the already mounted control honest without restoring an unchecked hand',async t=>{
 const f=mount(t);
 await f.click(await f.open());
 const control=await f.open();assert.equal(control.textContent,stow);
 f.page('pagehide');f.page('pageshow');
 assert.equal(f.canvas.dataset.item,undefined);
 assert.equal(await f.button(),control);
 assert.equal(control.textContent,take);
 assert.equal(f.exactReads(),1);
});
