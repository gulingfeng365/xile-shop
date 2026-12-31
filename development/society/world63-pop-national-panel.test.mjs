import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {nationalPilotJS,nationalPilotHTML} from './world63-pop-national-panel.mjs';

const flush=()=>new Promise(r=>setImmediate(r));
const base={ok:true,formal:false,synthetic:true};
function view(cursor=0,year=1){
 const counts={minor:1000,retired:500,unemployed:200,otherInactive:100,unclassified:0};
 for(let i=0;i<12;i++)counts['employed:'+i]=i?1000000:13998200;
 return {...base,population:25000000,cohorts:19000,counts,year,revision:year?(year-1)*297+cursor+1:0,
  totalDistricts:296,completedDistricts:cursor,complete:cursor===296,formalWorkersChanged:0,paid:0,
  education:{year,coverageDistricts:cursor,totalDistricts:296,complete:cursor===296,counts:{school:cursor*10},formalCredentialsCreated:0}};
}
const receipt=(cursor=1,year=1)=>({...base,replay:false,receipt:{district:'fixture-district',year,completedDistricts:cursor,revision:view(cursor,year).revision}});
class Element{
 constructor(){this.children=[];this.value=0;this.textContent=''}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
}
function mount(hidden=false){
 const window=new EventTarget(),document=new EventTarget(),calls=[];
 const ui=Object.fromEntries(Array.from(nationalPilotHTML.matchAll(/id="([^"]+)"/g),m=>[m[1],new Element()]));
 document.hidden=hidden;document.createElement=()=>new Element();document.getElementById=name=>ui[name];
 const fetch=(url,init={})=>new Promise(resolve=>calls.push({url,init,method:init.method??'GET',
  reply:(data,status=200)=>resolve(Response.json(data,{status}))}));
 runInNewContext(nationalPilotJS,{window,document,fetch,AbortController,crypto});
 const click=key=>ui[key].onclick();
 const hide=flag=>{document.hidden=flag;document.dispatchEvent(new Event('visibilitychange'))};
 const answer=async(index,data,status)=>{calls[index].reply(data,status);await flush()};
 return {window,document,calls,ui,click,hide,answer};
}
function unavailable(p){
 assert.ok(p.ui.run.disabled&&p.ui.step.disabled&&p.ui.start.disabled);
 assert.equal(p.ui.summary.textContent,'');assert.equal(p.ui.progress.value,0);
 assert.equal(p.ui.counts.children.length,0);assert.equal(p.ui['education-counts'].children.length,0);
}

test('a refresh locks writes and duplicate reads; lost permission removes all previous results and actions',async()=>{
 const p=mount();await p.answer(0,view(7));assert.equal(p.ui.step.disabled,false);
 p.click('refresh');p.click('refresh');p.click('run');
 assert.equal(p.calls.length,2);assert.ok(p.ui.run.disabled);
 await p.answer(1,{error:'fixture-only'},404);unavailable(p);assert.equal(p.ui.refresh.disabled,false);
 p.click('step');assert.equal(p.calls.length,2);
 p.click('refresh');await p.answer(2,view(8));assert.equal(p.ui.progress.value,8);
});

test('backgrounding during a batch clears the view; a late receipt cannot resume any writes or replace the new account',async()=>{
 const p=mount();await p.answer(0,view());p.click('run');p.hide(true);
 unavailable(p);p.hide(false);await flush();
 assert.deepEqual(p.calls.map(c=>c.method),['GET','POST','GET']);
 await p.answer(2,view(12));await p.answer(1,receipt());
 assert.equal(p.calls.length,3);assert.equal(p.ui.progress.value,12);
 assert.equal(p.ui.run.disabled,false);
});

test('cached-page return reads once and disregards stale denials',async()=>{
 const p=mount();p.window.dispatchEvent(new Event('pagehide'));unavailable(p);
 const event=new Event('pageshow');event.persisted=true;p.window.dispatchEvent(event);
 assert.equal(p.calls.length,2);await p.answer(1,view(24));await p.answer(0,{},401);
 assert.equal(p.ui.progress.value,24);assert.equal(p.ui.run.disabled,false);assert.equal(p.calls.length,2);
});

test('invalid totals, a formal packet and unconfirmed cursor cannot authorize any further advancement',async()=>{
 for(const invalid of [{population:24999999},{formal:true},{completedDistricts:297},{paid:1},{counts:{minor:5}}]){
  const p=mount();await p.answer(0,{...view(),...invalid});unavailable(p);p.click('step');assert.equal(p.calls.length,1);
 }
 const p=mount();await p.answer(0,view());p.click('run');await p.answer(1,receipt(3));
 assert.deepEqual(p.calls.map(c=>c.method),['GET','POST','GET']);
 await p.answer(2,view(3));assert.equal(p.ui.progress.value,3);
});

test('the 16-district action stops after the current receipt, rechecks progress and honors the end of a year',async()=>{
 const p=mount();await p.answer(0,view(294));p.click('run');p.click('stop');await p.answer(1,receipt(295));
 assert.equal(p.calls[2].method,'GET');await p.answer(2,view(295));
 p.click('run');await p.answer(3,receipt(296));await p.answer(4,view(296));
 assert.equal(p.ui.run.disabled,true);assert.equal(p.ui.start.disabled,false);
 p.click('start');await p.answer(5,receipt(0,2));await p.answer(6,view(0,2));
 assert.equal(p.ui.start.disabled,true);assert.equal(p.ui.progress.value,0);
 const posts=p.calls.filter(c=>c.method==='POST').map(c=>JSON.parse(c.init.body));
 assert.deepEqual(posts.map(c=>[c.op,c.expectedRevision]),[['step',295],['step',296],['start',297]]);
 assert.equal(new Set(posts.map(c=>c.id)).size,3);assert.ok(posts.every(c=>Object.keys(c).length===3));
});

test('each complete 16-district pass is sequential, bounded and ends with an authoritative read',async()=>{
 const p=mount();await p.answer(0,view());p.click('run');
 for(let i=1;i<=16;i++){
  assert.equal(p.calls.length,i+1);assert.equal(JSON.parse(p.calls[i].init.body).expectedRevision,i);
  await p.answer(i,receipt(i));
 }
 assert.equal(p.calls[17].method,'GET');await p.answer(17,view(16));
 assert.equal(p.calls.length,18);assert.equal(p.ui.progress.value,16);assert.equal(p.ui.counts.children.length,17);
 assert.match(p.ui['education-status'].textContent,/16\/296/);
});

test('a rejected write clears visible counts and never advances or retries in the old session',async()=>{
 for(const status of [401,403,404]){
  const p=mount();await p.answer(0,view(7));p.click('run');
  await p.answer(1,{error:'denied'},status);unavailable(p);
  assert.equal(p.ui.notice.textContent,'');assert.match(p.ui.status.textContent,/权限/);
  p.click('run');assert.deepEqual(p.calls.map(c=>c.method),['GET','POST']);
  p.click('refresh');await p.answer(2,view(9));assert.equal(p.ui.progress.value,9);
 }
});

test('hidden startup does not contact the pilot and a completed twentieth year permits reads only',async()=>{
 const p=mount(true);p.click('run');p.click('refresh');assert.equal(p.calls.length,0);
 p.hide(false);p.hide(false);assert.equal(p.calls.length,1);
 await p.answer(0,view(296,20));assert.equal(p.ui.progress.value,296);
 assert.ok(p.ui.run.disabled&&p.ui.step.disabled&&p.ui.start.disabled);
 p.click('start');p.click('run');p.click('step');assert.equal(p.calls.length,1);
 p.click('refresh');await p.answer(1,view(296,20));assert.deepEqual(p.calls.map(c=>c.method),['GET','GET']);
});
