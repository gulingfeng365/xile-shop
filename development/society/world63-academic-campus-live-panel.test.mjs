import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {integrateCampusHost} from '../../tools/xl32-g08-campus-live-host.mjs';
const source=readFileSync(new URL('./world63-academic-campus-live-panel.mjs',import.meta.url),'utf8').replace('export function','function');
const flush=()=>new Promise(r=>setImmediate(r));
const pilot=(n,next='teacher-start')=>({ok:true,formal:false,scope:'isolated-nonplayer-v1',title:'学校'+n,
 minutes:30,phase:'open',teacherMetres:0,doors:0,learnerMetres:0,learnerFrames:0,learnerArrived:false,
 intervals:0,paid:0,school:100,graded:null,next});
const completed={...pilot(0,null),phase:'complete',status:'paid',intervals:24,paid:14,wallet:14,school:86,settlements:1};
function mount(choice='0'){
 const window=new EventTarget(),document=new EventTarget(),dialog=new EventTarget(),calls=[];
 let active=true;
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.isConnected=true}
  setAttribute(){}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  querySelectorAll(){return this.children.filter(x=>['button','select'].includes(x.tag))}
  closest(){return dialog}
  remove(){this.isConnected=false}
 }
 const container=new Element('div');
 document.createElement=tag=>new Element(tag);document.hidden=false;document.querySelector=()=>true;
 const sessionStorage={getItem:()=>choice,setItem:(_,v)=>{choice=v}};
 const fetch=(url,init)=>new Promise(resolve=>calls.push({url,init,method:init.method??'GET',
  reply:(v,status=200)=>resolve(Response.json({pilot:v},{status}))}));
 const mount=runInNewContext(source+'\nmountCampusTeamPanel',{document,window,sessionStorage,fetch,crypto,AbortController});
 const panel=mount(container,{isActive:()=>active});const root=panel.root;
 const texts=()=>root.children.map(x=>x.textContent).join(' ');
 const pick=tag=>root.children.find(x=>x.tag===tag);
 const choose=n=>{const select=pick('select');select.value=String(n);select.onchange()};
 const hide=value=>{document.hidden=value;document.dispatchEvent(new Event('visibilitychange'))};
 const answer=async(i,v,status)=>{calls[i].reply(v,status);await flush()};
 return {panel,root,calls,answer,texts,choose,hide,pick,dialog,deactivate:()=>active=false};
}
test('switching schools removes the previous command immediately, before the next response',async()=>{
 const p=mount();await p.answer(0,pilot(0));
 const first=p.pick('button');p.choose(3);first.onclick();
 assert.equal(p.calls.length,2);assert.doesNotMatch(p.texts(),/学校0/);
 assert.match(p.calls[1].url,/campus=3$/);
 await p.answer(1,pilot(3));assert.match(p.texts(),/学校3/);
 p.pick('button').onclick();p.pick('button')?.onclick();
 assert.equal(p.calls.length,3);assert.equal(p.calls[2].method,'POST');assert.match(p.calls[2].url,/campus=3$/);
 assert.deepEqual(Object.keys(JSON.parse(p.calls[2].init.body)).sort(),['action','requestId']);
});
test('rapid switches keep only the newest school, even if the older response arrives last',async()=>{
 const p=mount();await p.answer(0,pilot(0));
 p.choose(1);p.choose(4);await p.answer(2,pilot(4));await p.answer(1,pilot(1));
 assert.match(p.texts(),/学校4/);assert.doesNotMatch(p.texts(),/学校1/);
});
test('backgrounding an action clears the view, returning only rechecks and a late denial does not replay',async()=>{
 const p=mount();await p.answer(0,pilot(0));p.pick('button').onclick();p.hide(true);
 assert.doesNotMatch(p.texts(),/学校0/);p.hide(false);
 assert.deepEqual(p.calls.map(c=>c.method),['GET','POST','GET']);
 await p.answer(2,completed);await p.answer(1,{},401);
 assert.match(p.texts(),/班次完成/);assert.equal(p.calls.length,3);
});
test('a closed dialog and a revoked session do not render a pending result or submit an old action',async()=>{
 for(const close of [p=>p.dialog.dispatchEvent(new Event('close')),p=>p.deactivate()]){
  const p=mount();close(p);await p.answer(0,pilot(0));
  assert.doesNotMatch(p.texts(),/学校0/);assert.equal(p.calls.length,1);
 }
});
test('invalid stored selection resets to zero and unverified data cannot enable commands',async()=>{
 for(const choice of ['99','-1','1.5','Infinity']){
  const p=mount(choice);assert.match(p.calls[0].url,/campus=0$/);
  await p.answer(0,{...pilot(0),formal:true});assert.doesNotMatch(p.texts(),/学校0/);
  p.pick('button')?.onclick();assert.ok(p.calls.every(r=>r.method==='GET'));
 }
});

test('the reviewed host loads the protected school panel once with a fresh asset version',()=>{
 const original=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 const hook=integrateCampusHost(original);
 assert.equal(hook.split('city2d-academic-campus-live-panel.js?v=xl32-campus-pilot-v3').length,2);
 assert.equal(hook.split('appendCampusTeam(box);').length,2);
 assert.throws(()=>integrateCampusHost(hook));
});

test('an unconfirmed choice is never sent twice and the retry button only reads',async()=>{
 const p=mount('4');await p.answer(0,{...pilot(4,'answer'),question:{title:'第 1 题',choices:['甲','乙']}});
 const first=p.pick('button');first.onclick();first.onclick();
 assert.equal(JSON.parse(p.calls[1].init.body).selection,'answer-0');
 await p.answer(1,{},401);assert.doesNotMatch(p.texts(),/第 1 题|学校4/);
 p.pick('button').onclick();assert.deepEqual(p.calls.map(r=>r.method),['GET','POST','GET']);
 await p.answer(2,pilot(4));assert.match(p.texts(),/学校4/);
});

test('a partial school read or an unpaid shift can never be shown as completed',async()=>{
 for(const bad of [
  {...pilot(0),next:undefined},
  {...completed,status:'held',paid:0,settlements:0},
  {...completed,intervals:23},
  {...completed,wallet:0},
  {...completed,settlements:0},
  {...completed,paid:null},
  {...completed,school:null},
 ]){
  const p=mount();await p.answer(0,bad);
  assert.doesNotMatch(p.texts(),/本独立班次完成|已付|学校0|undefined/);
  const retry=p.pick('button');assert.equal(retry.textContent,'重新核对');
  retry.onclick();await p.answer(1,completed);
  assert.match(p.texts(),/本独立班次完成/);
  assert.deepEqual(p.calls.map(r=>r.method),['GET','GET']);
 }
});

test('host-driven permission loss calls real panel disposal, aborts pending reads or writes, and cannot revive a discarded mount',async()=>{
 for(const pendingWrite of [false,true]){
  const p=mount('4');
  if(pendingWrite){await p.answer(0,pilot(4));p.pick('button').onclick()}
  const last=p.calls.at(-1),before=p.calls.length;
  p.deactivate();p.panel.remove();p.panel.remove();
  assert.equal(last.init.signal.aborted,true);assert.equal(p.root.isConnected,false);
  last.reply(pilot(4));await flush();p.hide(true);p.hide(false);
  assert.equal(p.calls.length,before);assert.doesNotMatch(p.texts(),/学校4|已付/);
 }
});
