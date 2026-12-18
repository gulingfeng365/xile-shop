// Only synthetic local preview tokens. Do not load or inspect player photos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const [map,pocket,jobs]=globalThis.__xileLocalPhotoRole??['city2d.js','city2d-pocket.js','city2d-jobs.js'].map(read);
function block(source,head,tail){
 const a=source.indexOf(head),b=source.indexOf(tail,a+head.length);
 assert.ok(a>=0&&b>a,head);return source.slice(a,b)
}
const adapter=map.match(/^ photoViewScope:\(\)=>\{\n([\s\S]*?)\n \},\n state:/m)?.[1]??'return null';
const observe=new Function('society','mapEntryPainted','visualScope','document',adapter);
const frameNotify=new Function('world63Phone','gear',block(map,' world63Phone?.();',' if(officialHomeBuild'));
const mapNotify=new Function('gear',block(map,'},()=>{stop();clearInput()},(firms,projects,districts,sky,records)=>{\n','  development=records||{};').split('\n').slice(1).join('\n'));
const tools=block(jobs,'export const cabinetTools=','export const loanItemName=');
const cabinetTool=new Function(tools.replace(/^export /gm,'')+'\nreturn cabinetTool;')();
const A='a'.repeat(64),B='b'.repeat(64);
function fixture(official=true){
 const noop=()=>{};
 const field=()=>({events:{},removeAttribute(k){delete this[k]},addEventListener(k,cb){this.events[k]=cb}});
 const photo={img:field(),a:field(),open:false,events:{},querySelector(s){return this[s]},
  addEventListener(k,cb){this.events[k]=cb},showModal(){this.open=true},close(){this.open=false;this.events.close?.()}};
 const target={dataset:{},style:{},setAttribute:noop,addEventListener:noop,querySelectorAll:()=>[],
  querySelector(s){return s===':scope > p'?intro:s===':scope > form'||s===':scope > h2'?null:this},
  append:noop,after:noop,focus:noop,getContext:()=>new Proxy({}, {get:()=>()=>({addColorStop(){}})}),
  get firstElementChild(){return this}};
 const intro=Object.create(target),pad=Object.create(target);
 let role=A,visual=A,ready=true,loading=false,rejected=false,reads=0,writes=0,scene='室内甲';
 const doc={hidden:false,body:{hasAttribute:k=>k==='data-world63-map-loading'&&loading},addEventListener:noop,
  getElementById:id=>id==='useItem'?pad:id==='photo'?photo:Object.create(target),createElement:()=>Object.create(target)};
 const society={visualReturnScope:()=>role,sessionRejected:()=>rejected};
 const opts={document:doc,window:{addEventListener:noop},addEventListener:noop,localStorage:{getItem:()=>0},performance:{now:()=>10},
  cabinetTool,setTimeout:noop,createOwnerFootlightMount:()=>noop,bindOwnerDisplayCollection:()=>({clear:noop}),
  bindWornProtection:()=>({clear:noop,suspend:noop}),createOfficialBackpackUse:()=>({}),createOfficialNotebook:()=>({current:()=>false,reset:noop})};
 const make=new Function(...Object.keys(opts),pocket.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\nreturn pocket;')(...Object.values(opts));
 const q=Object.freeze({firm:11,ticket:5,tool:'camera',packed:false}),snapshot={me:{carried:official?q:null},paused:false};
 const canvas={dataset:{},toDataURL(){reads++;return 'data:image/png;base64,c3ludGhldGlj'}};
 const gear=make(canvas,()=>!photo.open,noop,noop,{official,officialIdentity:()=>role,free:()=>true,state:()=>snapshot,
  photoViewScope:()=>observe(society,ready,visual,doc),post(){writes++;}});
 gear.enable(true);gear.reconcile(snapshot.me.carried);
 return {photo,gear,press(){pad.onclick({detail:0})},reads:()=>reads,
  frame(){frameNotify(undefined,gear)},commitMap(){mapNotify(gear)},scene(name){scene=name;return scene},
  role(value){role=value;},present(value){visual=value;ready=true;loading=false},load(){loading=true},deny(){role=null;rejected=true},
  download(){let canceled=false;photo.a.events.click?.({preventDefault(){canceled=true}});return !canceled&&!!photo.a.href},
  verify(){assert.equal(writes,0);if(official)assert.equal(snapshot.me.carried,q);}
 };
}
test('same role and transient unreadable sync do not discard a legitimate local scene preview',()=>{
 const f=fixture();f.press();const from=f.photo.img.src;
 assert.equal(f.reads(),1);assert.equal(f.photo.open,true);assert.ok(from);
 f.scene('室外乙');f.frame();f.commitMap();
 assert.equal(f.photo.open,true);assert.equal(f.photo.img.src,from);
 f.role(null);f.frame();assert.equal(f.photo.open,true);
 f.role(A);f.photo.close();assert.equal(f.photo.img.src,undefined);assert.equal(f.photo.a.href,undefined);
 f.verify();
});
test('verified role change or explicit denial clears both preview and download with no new capture',()=>{
 for(const event of ['commitMap','frame','download']){
  const f=fixture();f.press();assert.equal(f.photo.open,true);
  if(event==='frame')f.deny();else f.role(B);
  const result=f[event]();
  if(event==='download')assert.equal(result,false);
  assert.equal(f.photo.open,false);assert.equal(f.photo.img.src,undefined);assert.equal(f.photo.a.href,undefined);
  assert.equal(f.reads(),1);f.verify();
 }
});
test('a newly known role cannot export the previous view before its own scene is presented',()=>{
 const f=fixture();f.role(B);f.press();assert.equal(f.reads(),0);assert.equal(f.photo.open,false);
 f.present(B);f.load();f.press();assert.equal(f.reads(),0);
 f.present(B);f.press();assert.equal(f.reads(),1);assert.equal(f.photo.open,true);f.verify();
});
