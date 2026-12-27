import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountFormalPopulationPanel} from '../site/city2d-formal-population-panel.js';

const settle=()=>new Promise(resolve=>setImmediate(resolve));
const fixtureEpoch={epochId:'national-initial-world.formal.v2',epochAt:1700000000000,readOnly:true};
const definition='world63-pop-index-v1';
const envelope=worldVersion=>({...fixtureEpoch,worldVersion,definition,identityBasis:'generated-frozen-baseline-not-registered-cid'});
function payload(worldVersion=7){
 const formalPopulationRegistry={...fixtureEpoch,worldVersion,schema:'world63-formal-pop-registry-v1',
  source:'official-society-entities-snapshot',model:{population:25000000,addedPopulation:0},
  formal:{players:{records:1,verifiedCivilIdentity:1,identityUnverified:0,verifiedAppointments:1,noRecordedAppointment:0,assignmentUnverified:0},
   npcs:{records:0,knownEconomicSlots:0,activeEconomicSlots:0,unverifiedEconomicSlots:0,verifiedCivilIdentity:0,identityUnverified:0},
   employers:{records:1},knownUniqueCivilIdentity:1,duplicateCidRecords:0,registeredTotal:null,nationalEmploymentTotal:null,actualDutyTotal:null},
  own:{appointment:'verified-appointment'}};
 const populationIndex={...envelope(worldVersion),index:{definition,population:25000000,cityCount:63,districtCount:296,
  districts:Array.from({length:296},(_,i)=>({district:'fixture-'+i,population:i?84000:220000}))},
  historicalC38Allocation:{population:25000000,admitted:600000,aliasOnly:true,addedPopulation:0,authorizesAssets:false,
   authorizesEmployment:false,currentRegistered:null,manifestId:'b'.repeat(64),historicalRegistered:null}};
 return [{formalPopulationRegistry},{populationIndex}];
}
function resident(ordinal){
 return {populationIndex:{...envelope(7),resident:{ordinal,definition,generatedBase:true,materialized:false,registeredCid:null,
  registeredGeneration:null,addedPopulation:0,populationReference:definition+':'+fixtureEpoch.epochId+':'+fixtureEpoch.epochAt+':'+String(ordinal).padStart(8,'0'),
  baselineDistrict:'fixture-0',baselineCity:0,initialOccupation:{actualAssignment:false,status:'unclassified'},
  household:{modelSize:1,position:0,actualHome:null}}}};
}

// Deliberately let the mock resolve even after abort, like a body that has already been buffered.
class Node extends EventTarget {
 constructor(tag,doc){super();this.tag=tag;this.ownerDocument=doc;this.style={};this.dataset={};this.children=[];this.value='';this.isConnected=true;this._text=''}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;this._text=''}
 setAttribute(){}
 get options(){return this.children}
 set textContent(value){this._text=String(value);this.children=[]}
 get textContent(){return this._text+this.children.map(node=>node.textContent).join(' ')}
 querySelectorAll(){return this.panels||[]}
}
function mount(){
 const doc=new Node('document'),outer=new Node('details',doc),host=new Node('div',doc),dialog=new Node('dialog',doc);
 doc.createElement=tag=>new Node(tag,doc);host.closest=tag=>tag==='details'?outer:dialog;outer.open=dialog.open=true;
 const requests=[];
 const fetcher=(url,options)=>new Promise(resolve=>requests.push({url,options,
  reply:(body,status=200)=>resolve({ok:status===200,status,json:async()=>body})}));
 const detail=mountFormalPopulationPanel(host,{fetcher,guard:()=>outer.open&&dialog.open&&host.isConnected});
 doc.panels=outer.panels=dialog.panels=[detail];
 const form=detail.children.filter(node=>node.tag==='form'),number=form[0].children[0],pn=form[1].children[0];
 const district=detail.children.find(node=>node.tag==='select'),reload=detail.children.find(node=>node.tag==='button');
 const toggle=open=>{detail.open=open;detail.ontoggle()};
 const submit=(v,k=0)=>{form[k].children[0].value=String(v);return form[k].onsubmit({preventDefault(){}})};
 const select=v=>{district.value=v;return district.onchange()};
 const answer=async (first,version=7)=>{payload(version).forEach((body,i)=>requests[first+i].reply(body));await settle()};
 return {doc,outer,host,dialog,detail,requests,form,number,pn,district,reload,toggle,submit,select,answer};
}

test('lazy read only, folding clears fields, history, own appointment and district before reopening',async()=>{
 const p=mount();
 assert.equal(p.requests.length,0);
 const link=p.detail.children.find(node=>node.tag==='a');
 assert.equal(link.href,'/api/world/world63/society?feed=national-statistics');
 p.toggle(true);p.reload.onclick();assert.equal(p.requests.length,2);
 await p.answer(0);
 assert.match(p.detail.textContent,/本人任职：已核证现有岗位/);
 assert.equal(p.district.options.length,297);assert.equal(p.form[1].hidden,false);
 p.pn.value='PN000000009';p.district.value='fixture-2';
 const lookup=p.submit(9);p.requests[2].reply(resident(9));await lookup;
 assert.match(p.detail.textContent,/生成基础人口 · 9/);
 p.toggle(false);
 assert.equal(p.number.value,'');assert.equal(p.pn.value,'');assert.equal(p.district.options.length,1);
 assert.doesNotMatch(p.detail.textContent,/生成基础人口 · 9|本人任职|fixture-/);
 assert.equal(p.form[1].hidden,true);
 await p.submit(10);await p.submit('PN000000010',1);await p.select('fixture-1');p.reload.onclick();
 assert.equal(p.requests.length,3);
 p.toggle(true);await p.answer(3,8);assert.match(p.detail.textContent,/正式存量 · 8 版/);
 for(const {url,options:o} of p.requests){
  assert.ok(url.startsWith('/api/world/world63/society?feed=occupation-'));
  assert.equal(o.method,'GET');assert.equal(o.credentials,'same-origin');assert.equal(o.cache,'no-store');
  assert.equal(o.headers['X-Xile-Map-Mode'],'national-63');assert.equal(o.body,undefined);
 }
});

test('a stalled summary never blocks a reopened session or replaces its newer snapshot',async()=>{
 const p=mount();p.toggle(true);p.toggle(false);p.toggle(true);
 assert.equal(p.requests.length,4);
 assert.ok(p.requests.slice(0,2).every(r=>r.options.signal.aborted));
 await p.answer(2,12);await p.answer(0,7);
 assert.match(p.detail.textContent,/正式存量 · 12 版/);
 assert.doesNotMatch(p.detail.textContent,/正式存量 · 7 版/);
 assert.equal(p.requests.length,4);
});

test('switching numbers, clearing the district, manual refresh and late responses cannot restore a stale lookup',async()=>{
 const p=mount();p.toggle(true);await p.answer(0);
 const a=p.submit(11),b=p.submit(12);p.requests[3].reply(resident(12));await b;p.requests[2].reply(resident(11));await a;
 assert.match(p.detail.textContent,/生成基础人口 · 12/);assert.doesNotMatch(p.detail.textContent,/生成基础人口 · 11/);
 const district=p.select('fixture-1');await p.select('');
 p.requests[4].reply({populationIndex:{...envelope(7),district:{district:'fixture-1',population:84000}}});await district;
 assert.doesNotMatch(p.detail.textContent,/正在查询地区|fixture-1 · 基准人口/);
 const old=p.submit(13);p.reload.onclick();await p.answer(6,8);p.requests[5].reply(resident(13));await old;
 assert.doesNotMatch(p.detail.textContent,/生成基础人口 · 13|正在查询稳定/);
 assert.match(p.detail.textContent,/正式存量 · 8 版/);
});

test('outer directory collapse suspends reads, re-expanding an open panel fetches once, closed child stays lazy',async()=>{
 const p=mount();p.toggle(true);p.outer.open=false;p.outer.dispatchEvent(new Event('toggle'));
 await p.answer(0);
 p.outer.open=true;p.outer.dispatchEvent(new Event('toggle'));assert.equal(p.requests.length,4);
 await p.answer(2,9);assert.match(p.detail.textContent,/正式存量 · 9 版/);
 p.toggle(false);p.outer.open=false;p.outer.dispatchEvent(new Event('toggle'));
 p.outer.open=true;p.outer.dispatchEvent(new Event('toggle'));assert.equal(p.requests.length,4);
});

test('an expired session clears current results, an old 401 cannot clear the next session',async()=>{
 const p=mount();p.toggle(true);await p.answer(0);const old=p.submit(20);
 p.toggle(false);p.toggle(true);await p.answer(3,8);p.requests[2].reply(null,401);await old;
 assert.match(p.detail.textContent,/正式存量 · 8 版/);
 const query=p.submit('PN000000019',1);p.requests[5].reply(null,403);await query;
 assert.equal(p.pn.value,'');assert.equal(p.form[1].hidden,true);
 assert.doesNotMatch(p.detail.textContent,/正式存量 · 8 版|本人任职/);assert.match(p.detail.textContent,/登录/);
 p.reload.onclick();p.requests[6].reply(null,401);await settle();
 assert.ok(p.requests[7].options.signal.aborted);p.requests[7].reply(payload(7)[1]);await settle();
 assert.doesNotMatch(p.detail.textContent,/生成基础人口 · 7 版/);
});

test('backgrounding discards the open panel and stops a late identity request',async()=>{
 const p=mount();p.toggle(true);await p.answer(0);
 const lookup=p.submit(17);p.doc.hidden=true;p.doc.dispatchEvent(new Event('visibilitychange'));
 p.requests[2].reply(resident(17));await lookup;
 assert.equal(p.detail.open,false);assert.equal(p.number.value,'');assert.doesNotMatch(p.detail.textContent,/本人任职|生成基础人口 · 17/);
 p.doc.hidden=false;p.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(p.requests.length,3);
});

test('losing the host while a response body is pending clears it and blocks detached reads',async()=>{
 const p=mount();p.toggle(true);await p.answer(0);
 const old=p.submit(41);
 p.host.isConnected=false;p.requests[2].reply(resident(41));await old;
 assert.equal(p.number.value,'');assert.doesNotMatch(p.detail.textContent,/本人任职|生成基础人口 · 41/);
 const detached=p.submit(42);
 assert.equal(p.requests.length,3);await detached;
 p.host.isConnected=true;p.reload.onclick();await p.answer(3,10);
 assert.match(p.detail.textContent,/正式存量 · 10 版/);
});

test('closing the dialog aborts a stalled read; a delayed finalizer cannot unblock a second live refresh',async()=>{
 const p=mount();p.toggle(true);
 p.dialog.open=false;p.doc.dispatchEvent(new Event('close'));
 assert.equal(p.detail.open,false);
 assert.ok(p.requests.every(r=>r.options.signal.aborted));
 p.dialog.open=true;p.toggle(true);await p.answer(0);
 p.reload.onclick();assert.equal(p.requests.length,4);
 await p.answer(2,11);assert.match(p.detail.textContent,/正式存量 · 11 版/);
});
