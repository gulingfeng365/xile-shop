import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {integrateAcademicHost} from '../../tools/xl32-g08-academic-host.mjs';
import {mountAcademicService} from './world63-academic-service-panel.mjs';

const flush=()=>new Promise(r=>setImmediate(r));
const step={action:'advance-work',role:'教师',selection:'fixture',label:'核对工时'};
const packet=(school='合成大学')=>({ok:true,formal:false,synthetic:true,clock:'private-discrete-test-clock',
 worldMs:10000,phase:'lecture',student:{school},staffing:{assigned:4,offers:4},
 resources:{seats:1,notebooks:1,placements:1},settled:0,paidWages:0,choices:[step],next:step,
 capabilities:[step.action],records:[{operation:'advance-work',at:1000,role:'教师',label:'试验到课'}]});

function fixture(hidden=false){
 const doc=new EventTarget(),calls=[];
 doc.defaultView=new EventTarget();doc.hidden=hidden;
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.textContent='';this.isConnected=true;this.ownerDocument=doc}
  setAttribute(){}
  appendChild(el){this.children.push(el)}
  replaceChildren(...nodes){this.children=nodes}
  remove(){this.isConnected=false}
  all(){return [this,...this.children.flatMap(c=>c.all())]}
 }
 doc.createElement=tag=>new Element(tag);
 const host=new Element('div');
 const fetcher=(url,init)=>new Promise(resolve=>calls.push({url,init,method:init.method,
  answer:(v,status=200)=>resolve(Response.json({pilot:v},{status}))}));
 const panel=mountAcademicService(host,{admitted:true,fetcher});
 const root=host.children[0];
 return {panel,calls,root,doc,
  button:name=>root.all().find(x=>x.tag==='button'&&x.textContent===name),
  text:()=>root.all().map(x=>x.textContent).join(' '),
  hide:v=>{doc.hidden=v;doc.dispatchEvent(new Event('visibilitychange'))},
  answer:async(i,data,status)=>{calls[i].answer(data,status);await flush()}};
}
test('suspending a continuous shift drops old records and returning never restarts a batch',async()=>{
 const p=fixture();await p.answer(0,packet('甲大学'));
 const old=p.button('继续至本段结束');old.onclick();p.hide(true);
 assert.doesNotMatch(p.text(),/甲大学|试验到课/);
 p.hide(false);await p.answer(2,packet('乙大学'));await p.answer(1,packet('甲大学'));old.onclick();
 assert.match(p.text(),/乙大学/);assert.doesNotMatch(p.text(),/甲大学/);
 assert.deepEqual(p.calls.map(r=>r.method),['GET','POST','GET']);
});
test('page cache return and removal ignore old responses without duplicate server operations',async()=>{
 const p=fixture();p.doc.defaultView.dispatchEvent(new Event('pagehide'));
 const e=new Event('pageshow');e.persisted=true;p.doc.defaultView.dispatchEvent(e);
 assert.equal(p.calls.length,2);await p.answer(1,packet('乙大学'));await p.answer(0,{},401);
 assert.match(p.text(),/乙大学/);p.panel.refresh();p.panel.remove();
 await p.answer(2,packet('甲大学'));p.hide(true);p.hide(false);
 assert.equal(p.calls.length,3);assert.doesNotMatch(p.text(),/乙大学|甲大学|试验到课/);
});
test('no background reads, and a rejected step removes records without auto-retrying',async()=>{
 const p=fixture(true);p.panel.refresh();assert.equal(p.calls.length,0);
 p.hide(false);p.hide(false);await p.answer(0,packet());p.button('推进一步').onclick();
 await p.answer(1,{},401);assert.equal(p.calls.length,2);assert.doesNotMatch(p.text(),/合成大学|试验到课/);
 p.panel.refresh();await p.answer(2,packet());assert.match(p.text(),/合成大学/);
});
test('manual pause after the current action still obtains its authoritative read',async()=>{
 const p=fixture();await p.answer(0,packet());p.button('继续至本段结束').onclick();p.button('暂停').onclick();
 await p.answer(1,packet());await p.answer(2,packet('已确认大学'));
 assert.deepEqual(p.calls.map(r=>r.method),['GET','POST','GET']);
 assert.match(p.text(),/已确认大学/);assert.equal(p.calls[1].init.credentials,'same-origin');
 assert.deepEqual(Object.keys(JSON.parse(p.calls[1].init.body)).sort(),['action','requestId','selection']);
});

test('an old control cannot issue its command after a refresh, and the host uses a new asset version',async()=>{
 const p=fixture();await p.answer(0,packet());
 const old=p.button('推进一步');p.panel.refresh();await p.answer(1,packet('乙大学'));
 old.onclick();assert.deepEqual(p.calls.map(c=>c.method),['GET','GET']);
 const body=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 const host=integrateAcademicHost(body);
 assert.equal(host.split('city2d-academic-service-panel.js?v=xl32-academic-v2').length,2);
 assert.throws(()=>integrateAcademicHost(host));
});

test('a missing payroll read after an action does not announce a settled class or keep the old record',async()=>{
 const settled={...packet(),phase:'completed',completed:true,choices:[],capabilities:[],next:null,settled:4,paidWages:58};
 for(const bad of [{...settled,paidWages:null},{...settled,settled:3},{...settled,paidWages:0},{...settled,phase:'lecture'}]){
  const p=fixture();await p.answer(0,packet());p.button('推进一步').onclick();
  await p.answer(1,packet());await p.answer(2,bad);
  assert.match(p.text(),/尚未确认/);
  assert.doesNotMatch(p.text(),/本班已结算|试验到课|合成大学/);
  p.panel.refresh();await p.answer(3,settled);
  assert.match(p.text(),/本班已结算/);
  assert.deepEqual(p.calls.map(c=>c.method),['GET','POST','GET','GET']);
 }
});
