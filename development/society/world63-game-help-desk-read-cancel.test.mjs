import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';

const read=(k,p)=>readFileSync(process.env[k]??new URL(p,import.meta.url),'utf8');
const pocket=read('XILE_HELP_READ_POCKET','../../site/city2d-pocket.js');
const map=read('XILE_HELP_READ_MAP','../../site/city2d.js');
const html=read('XILE_HELP_READ_HTML','../../site/open-world.html');
function cut(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);}
const code=cut(pocket,'export const mapPoliceReasons=','// Only disclosure and UI focus. Never cancel a walk').replace(/^export /gm,'');
const createPhone=doc=>new Function('document',code+'\nreturn installWorld63Phone')(doc);
const requestSource=cut(map,' fetchDesk:async','\n}):null;');
const createFetchDesk=fetch=>new Function('fetch','return ({'+requestSource+'}).fetchDesk;')(fetch);
assert.match(map, /world63OwnerPlay\?installWorld63Phone\(\{/);
assert.match(html,/<iframe id="streetPhoneFrame" title="随身手机"><\/iframe>/);

function node(tag,textContent=''){
 const reg={};return {tag,textContent,attrs:{},children:[],open:false,disabled:false,
  addEventListener(k,f){(reg[k]??=[]).push(f)},setAttribute(k,v){this.attrs[k]=v;},
  append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},remove(){this.removed=true;},
  showModal(){this.open=true},close(){this.open=false;this.emit('close')},
  emit(k,e={}){for(const f of reg[k]??[])f(e)},
  all(){return [this,...this.children.flatMap(x=>x.all())]}
 };
}
const noEvent={paused:false,atScene:false,revision:9};
const readable={...noEvent,call:{at:100,reason:'请求协助',status:'awaiting-review',locationAttached:false}};
const settle=async()=>{for(let i=0;i<3;i++)await new Promise(setImmediate)};
function rig(scopeAtOpen='fixture-game-role-a'){
 let scope=scopeAtOpen;const link=node('a'),dialog=node('dialog'),frame=node('iframe'),reads=[],sideEffects=[];
 dialog.id='streetPhoneDialog';
 const view=createPhone({createElement:node});
 const fetchDesk=createFetchDesk((path,init)=>{
  assert.equal(path,'/api/world/world63/society?feed=police');
  assert.equal(init.cache,'no-store');
  assert.equal(init.method??'GET','GET');
  return new Promise(resolve=>reads.push({signal:init.signal,deliver:value=>resolve(Response.json(value))}));
 });
 view({link,dialog,frame,scope:()=>scope,fetchDesk,button:(text,click)=>Object.assign(node('button',text),{click}),
  refreshPosition:async()=>{sideEffects.push('position');throw Error('opening/closing never updates presence')},
  submit:async()=>{sideEffects.push('submit');throw Error('No game or outside message allowed in read fixture.')}});
 const id=key=>dialog.all().find(v=>v.attrs.id===key);
 return {open:()=>{let prevented=false;link.emit('click',{preventDefault(){prevented=true}});assert.equal(prevented,true);},
  close:()=>dialog.close(),changeScope:v=>{scope=v},refresh:()=>dialog.all().find(v=>v.textContent==='刷新接警记录'),
  status:()=>id('world63PoliceStatus').textContent,receipt:()=>id('world63PoliceReceipt'),choices:()=>id('world63PoliceReasons').children,reads,dialog,frame,sideEffects}
}

test('ordinary no-event view opens the existing in-game read without posting or contacting anything outside it',async()=>{
 const f=rig();f.open();assert.equal(f.frame.removed,true);assert.equal(f.reads.length,1);
 f.reads[0].deliver(noEvent);await settle();
 assert.match(f.status(),/可按需选择下方类型/);assert.ok(f.choices().every(v=>!v.disabled));assert.equal(f.receipt().hidden,true);
 assert.deepEqual(f.sideEffects,[]);
});

test('native close aborts only a pending same-site read, and a stale response cannot overwrite a later reopen',async()=>{
 const f=rig();f.open();assert.equal(f.reads.length,1);
 assert.ok(f.reads[0].signal instanceof AbortSignal);assert.equal(f.reads[0].signal.aborted,false);
 f.close();assert.equal(f.reads[0].signal.aborted,true);
 f.open();assert.equal(f.reads.length,2);assert.equal(f.reads[1].signal.aborted,false);
 f.reads[1].deliver(noEvent);await settle();
 f.reads[0].deliver(readable);await settle();
 assert.equal(f.receipt().hidden,true);assert.match(f.status(),/暂无你的游戏内求助记录/);
 assert.deepEqual(f.sideEffects,[]);
});

test('refresh remains unavailable during the initial read; an ordinary completed request does not get retroactively cancelled',async()=>{
 const f=rig();f.open();assert.equal(f.refresh().disabled,true);
 f.reads[0].deliver(readable);await settle();assert.equal(f.refresh().disabled,false);
 assert.match(f.receipt().textContent,/待核实/);
 f.close();assert.equal(f.reads[0].signal.aborted,false);assert.deepEqual(f.sideEffects,[]);
});

test('without current role confirmation, reopening is explicit; the dialog does not imply logout or contact another service',async()=>{
 const f=rig(null);f.open();assert.equal(f.reads.length,0);
 assert.match(f.status(),/尚未核对到当前游戏角色/);assert.ok(f.choices().every(b=>b.disabled));
 f.changeScope('fixture-game-role-a');await settle();assert.equal(f.reads.length,0);
 f.close();f.open();assert.equal(f.reads.length,1);
 f.reads[0].deliver(noEvent);await settle();assert.deepEqual(f.sideEffects,[]);
});

test('both complete product modules parse',()=>{new SourceTextModule(pocket);new SourceTextModule(map)});
