import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';

const read=(key,path)=>readFileSync(process.env[key]??new URL(path,import.meta.url),'utf8');
const map=read('XILE_COUNTER_LANTERN_MAP','../../site/city2d.js');
const source=read('XILE_COUNTER_LANTERN_DAILY','../../site/city2d-everyday.js');
const jobs=read('XILE_COUNTER_LANTERN_JOBS','../../site/city2d-jobs.js');
const html=read('XILE_COUNTER_LANTERN_HTML','../../site/open-world.html');
assert.match(html,/<dialog id="placeNote"[\s\S]*?<form method="dialog"><button autofocus>返回<\/button>/);
assert.match(map,/visitCounter:\(\)=>daily\.counter\(\)/);
assert.match(map,/\bdaily\.update\(\);/);
const linked=/publicCabinetTools:world63OwnerPlay,\n counterScope:\(\)=>society\?\.visualReturnScope\(\),/.test(map);
const start=jobs.indexOf('export const counters='),end=jobs.indexOf('export const emotes=',start);
assert.ok(start>=0&&end>start);
const {counters,cabinetTools,loanItemName}=await import('data:text/javascript;base64,'+Buffer.from(jobs.slice(start,end)).toString('base64'));
const originalSource=source.replace(/^import [^\n]+\n/gm,'').replace(/^export /gm,'');
assert.notEqual(originalSource,source);

const A='fixture-ordinary-valid-role-a',B='fixture-ordinary-valid-role-b';
const room={room:'district-0-0:1',firm:0,x:166,y:236,counter:true};
const frame=(scope,carried)=>({visualReturnScope:scope,readOnly:true,preview:false,paused:false,now:1700000000000,
 firms:[{name:'喜乐城市政厅',sector:0,onShelf:4,loanTool:!!carried}],me:{carried,counterTrust:0}});
const lantern=(ticket=129,packed=false)=>({firm:0,tool:'lantern',ticket,packed});

function setup({initial=frame(A,lantern()),scopeAtOpen=A,configured=linked}={}){
 let current=initial,proof=scopeAtOpen,currentLocation=room;
 const posted=[],notices=[];
 const nodes={title:{},body:{},visit:{},rides:{children:[],replaceChildren(...v){this.children=v},
  append(...v){this.children.push(...v)},contains(node){return this.children.includes(node)}}};
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const doc={getElementById:id=>nodes[id],hidden:false};
 const init=new Function('document','counters','cabinetTools','loanItemName',originalSource+'\nreturn everyday;')(doc,counters,cabinetTools,loanItemName);
 const controller=init({location:()=>currentLocation,state:()=>current,post:async cmd=>{posted.push(cmd);return {error:'Fixture permits no command'};},
  modal,button:(textContent,onclick)=>({textContent,onclick,dataset:{},disabled:false}),tell:x=>notices.push(x),
  stop(){},clearInput(){},people:()=>[],publicCabinetTools:true,...(configured?{counterScope:()=>proof}:{})});
 return {open:()=>controller.counter(),update:()=>controller.update(),updateRole:(next,scope=next.visualReturnScope)=>{current=next;proof=scope;},
  view:()=>({title:nodes.title.textContent,body:nodes.body.textContent,buttons:nodes.rides.children.map(x=>x.textContent),open:modal.open}),
  modal,posted,notices}
}

test('an already returned lamp from the current-role snapshot is not left listed in the original open cabinet',()=>{
 const g=setup();g.open();
 assert.match(g.view().title,/喜乐城市政厅 · 便民柜/);
 assert.match(g.view().body,/随身携带纸灯笼/);assert.ok(g.view().buttons.includes('归还纸灯笼'));
 const after=frame(A,null);const beforeCaller=structuredClone(after);
 g.updateRole(after);g.update();
 const stale=g.view();assert.equal(stale.open,true);
 assert.match(stale.body,/领用状态待重新核对/);
 assert.doesNotMatch(stale.body,/随身携带/);assert.ok(!stale.buttons.includes('归还纸灯笼'));
 assert.deepEqual(g.posted,[]);assert.deepEqual(g.notices,[]);assert.deepEqual(after,beforeCaller);
 g.modal.close();g.open();
 assert.match(g.view().body,/纸灯笼可领用/);assert.ok(g.view().buttons.includes('登记领用纸灯笼'));
});

test('an open old cabinet shows no A lamp when B becomes the sole confirmed reader',()=>{
 const g=setup();g.open();
 const next=frame(B,null);g.updateRole(next);g.update();
 assert.match(g.view().body,/领用状态待重新核对/);
 assert.ok(!g.view().buttons.includes('归还纸灯笼'));
 assert.deepEqual(g.posted,[]);assert.deepEqual(g.notices,[]);
});

test('first paint from a mismatched or unconfirmed cached frame is neutral, not confirmation of a held item',()=>{
 for(const proof of [B,null]){
  const g=setup({scopeAtOpen:proof});g.open();
  assert.doesNotMatch(g.view().body,/随身携带/);assert.match(g.view().body,/领用状态待重新核对/);
  assert.ok(!g.view().buttons.includes('归还纸灯笼'));assert.deepEqual(g.posted,[]);
 }
});

test('confirmed same ticket remains valid when only collected/packed presentation changes',()=>{
 const g=setup();g.open();g.updateRole(frame(A,lantern(129,true)));g.update();
 assert.match(g.view().body,/随身携带纸灯笼/);assert.ok(g.view().buttons.includes('归还纸灯笼'));
 assert.deepEqual(g.posted,[]);
});

test('a loaded legacy reader without an identity callback keeps the original valid cabinet action',()=>{
 const g=setup({configured:false});g.open();
 assert.match(g.view().body,/随身携带纸灯笼/);assert.ok(g.view().buttons.includes('归还纸灯笼'));
 assert.deepEqual(g.posted,[]);
});

test('both complete source assets parse',()=>{
 assert.doesNotThrow(()=>new SourceTextModule(map));assert.doesNotThrow(()=>new SourceTextModule(source));
});
