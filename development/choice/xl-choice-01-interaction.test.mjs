import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
import {mountChoicePanel} from './xl-choice-01-panel.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const queries={shopping:'city-commodity:6',jobs:'fixture-job',housing:'fixture-rent',transport:'fixture-walk'};
const sleep=()=>new Promise(r=>setTimeout(r,0));
async function fixture(t){
 const f=createChoicePreview();await new Promise(r=>f.server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>f.server.close(r)));
 const url='http://127.0.0.1:'+f.server.address().port;
 const read=async(path,q)=>{const r=await fetch(url+path+'?q='+encodeURIComponent(JSON.stringify(q)));if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
 const api={readScope:domain=>read('/api/scope',{domain}),searchOptions:q=>read('/api/search',q),getOptionDetails:q=>read('/api/details',q),validateSelection:q=>read('/api/validate',q)};
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const deps={api,storage,storageKey:'fixture-role-key',limit:2,initialQueries:queries};
 return {...f,url,read,deps,create:(patch={})=>createChoiceInteraction({...deps,...patch})}
}
test('read-only HTTP entry and four domains through original adapters, never a transaction route',async t=>{
 const f=await fixture(t);
 for(const path of ['/','/xl-choice-01-panel.css','/xl-choice-01-panel.mjs','/xl-choice-01-interaction.mjs'])assert.equal((await fetch(f.url+path)).status,200);
 assert.equal((await fetch(f.url+'/api/confirm')).status,404);
 assert.equal((await fetch(f.url+'/api/search',{method:'POST'})).status,405);
 assert.equal((await fetch(f.url+'/api/search?q='+encodeURIComponent(JSON.stringify({domain:'shopping',scope:{...f.scope,regionId:'other'},query:queries.shopping})))).status,403);
 const c=f.create();
 await c.search();let s=c.getState();assert.equal(s.result.matched,3);assert.equal(s.result.lowestTotalCost,12);assert.equal(s.result.options.length,2);
 assert.equal(s.result.options[0].metrics.totalCost,12);
 await c.more();s=c.getState();assert.equal(s.result.options.length,3);assert.equal(s.result.nextCursor,null);
 const ids=s.result.options.map(o=>o.id);c.select(ids[0]);c.compare(ids[0]);c.compare(ids[1]);c.favorite(ids[0]);assert.equal(c.getState().comparison.length,2);
 assert.equal(c.getState().favorites.length,1);
 const restored=f.create();assert.equal(restored.getState().last.id,ids[0]);assert.equal(restored.getState().favorites.length,1);
 await restored.revisit(restored.getState().last);assert.equal(restored.getState().selected.id,ids[0]);
 c.select(ids[2]);const later=f.create();await later.revisit(later.getState().last);assert.equal(later.getState().selected.id,ids[2]);assert.equal(later.getState().result.options.length,2);assert.equal(later.getState().checked,null);
 c.configure({mode:'self',filters:{metres:50},preferences:{metres:100}});await c.search();s=c.getState();assert.equal(s.result.matched,2);assert.equal(s.result.lowestTotalCost,18);assert.equal(s.mode,'self');
 for(const domain of ['jobs','housing','transport']){c.setDomain(domain);await c.search();s=c.getState();assert(s.result.options.length);assert.equal(s.result.lowestTotalCost,null);assert(s.result.options.every(x=>x.availability!=='available'));c.select(s.result.options[0].id);await c.validate();assert.equal(c.getState().canConfirm,false)}
});
test('same quote version cannot auto-submit; changed condition displayed then explicit revalidation',async t=>{
 const f=await fixture(t),c=f.create();await c.search();
 const chosen=c.getState().result.options[0];c.select(chosen.id);f.state.prices[2]=14;f.state.version++;
 await c.validate();let s=c.getState();assert.equal(s.checked,null);assert.equal(s.selected.version,'fixture-2');assert.equal(s.selected.metrics.totalCost,14);assert.match(s.error,/改变/);
 await c.validate();s=c.getState();assert.equal(s.checked.version,'fixture-2');assert.equal(s.canConfirm,false);await c.confirm();assert.equal(c.getState().confirmed,false);
 f.state.unavailable=true;f.state.version++;await c.validate();assert.equal(c.getState().selected.availability,'unavailable');assert.equal(c.getState().checked,null);
});
test('explicit owner confirmation performs a final fresh check and duplicate clicks never retry unknown result',async t=>{
 const f=await fixture(t);let calls=0,release;
 const api={...f.deps.api,confirmSelection:async()=>{calls++;await new Promise(r=>{release=r});throw Error('response lost after owner request')}};
 const c=f.create({api});
 await c.search();c.select(c.getState().result.options[0].id);await c.validate();assert(c.getState().canConfirm);
 f.state.version++;await c.confirm();assert.equal(calls,0);assert.equal(c.getState().canConfirm,false);
 await c.validate();assert(c.getState().canConfirm);
 const confirmation=c.confirm();while(!release)await sleep();await c.confirm();assert.equal(calls,1);release();await confirmation;
 assert(c.getState().uncertainOutcome);assert.equal(c.getState().canConfirm,false);
 await c.confirm();await c.search();c.setDomain('jobs');assert.equal(calls,1);assert.equal(c.getState().domain,'shopping');
});
test('delayed old query cannot replace current domain and disconnected source does not confirm',async t=>{
 const f=await fixture(t);let release,first=true,fail=false;
 const api={...f.deps.api,searchOptions:async q=>{if(fail)throw Error('network');if(first){first=false;await new Promise(r=>{release=r})}return f.deps.api.searchOptions(q)}};
 const c=f.create({api}),old=c.search();while(!release)await sleep();c.setDomain('housing');await c.search();release();await old;
 assert.equal(c.getState().domain,'housing');assert.equal(c.getState().result.options[0].source,'public-rental-program-read');
 fail=true;await c.search();assert.equal(c.getState().result,null);assert.equal(c.getState().canConfirm,false);assert.match(c.getState().error,/网络/);
});
// Minimal DOM contract for mount wiring. Not a real browser or layout test.
class Element {
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.attrs={};this.dataset={};this.listeners={};this.textContent='';this.value='';this.disabled=false}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v)}
 append(...x){this.children.push(...x)}
 replaceChildren(...x){this.children=x}
 addEventListener(k,f){this.listeners[k]=f}
 querySelectorAll(sel){return this.children.flatMap(c=>[...(sel==='[data-choice-focus]'&&c.dataset.choiceFocus?[c]:[]),...c.querySelectorAll(sel)])}
 focus(){this.ownerDocument.activeElement=this}
 async click(){if(!this.disabled)await this.listeners.click?.({preventDefault(){}})}
}
test('DOM mount wired controls, accessible status, explicit selection and disabled preview confirmation; responsive stylesheet supplied',async t=>{
 const f=await fixture(t),doc={createElement(tag){return new Element(this,tag)},activeElement:null},root=new Element(doc,'main');
 const c=mountChoicePanel(root,f.deps);const button=k=>root.querySelectorAll('[data-choice-focus]').find(x=>x.dataset.choiceFocus===k);
 await c.search();const id=c.getState().result.options[0].id;
 await button('select-'+id).click();assert.equal(c.getState().selected.id,id);
 await button('compare-'+id).click();assert.equal(c.getState().comparison.length,1);
 await button('validate').click();while(c.getState().busy)await sleep();assert.equal(button('confirm').disabled,true);
 assert.equal(button('domain-shopping').attrs['aria-pressed'],'true');
 await button('domain-jobs').click();await c.search();assert.equal(button('domain-jobs').attrs['aria-pressed'],'true');
 assert.equal(button('domain-shopping').attrs['aria-pressed'],'false');
 const css=await readFile(new URL('./xl-choice-01-panel.css',import.meta.url),'utf8');assert.match(css,/@media\(max-width:480px\)/);assert.match(css,/min-height:44px/);
});
test('superseded search propagates abort to owner HTTP adapter and cannot clear current result',async t=>{
 const f=await fixture(t);let aborted=false,started;
 const oldReady=new Promise(r=>started=r);
 const api={...f.deps.api,searchOptions:async(q,{signal}={})=>{
  if(q.domain==='shopping'){assert(signal);started();return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{aborted=true;reject(Error('aborted'))},{once:true}))}
  return f.deps.api.searchOptions(q);
 }};
 const c=f.create({api}),old=c.search();await oldReady;c.setDomain('housing');await c.search();await old;
 assert(aborted);assert.equal(c.getState().domain,'housing');assert(c.getState().result.options.length);assert.equal(c.getState().error,null);
});
test('explicit profile stores only user-set filters, weights, public area/sort; no private result; apply reruns current owner after remount',async t=>{
 const f=await fixture(t),m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const c=f.create({storage});c.configure({sortMetric:'metres',filters:{totalCost:30},preferences:{totalCost:1,metres:100}});
 await c.search();assert.equal(c.getState().result.options[0].metrics.metres,0);assert(c.savePreferences());
 const raw=[...m.values()].join(' ');assert.match(raw,/"sortMetric":"metres"/);assert(!raw.includes('metrics'));assert(!raw.includes('quote'));assert(!raw.includes('availability'));
 f.state.prices[0]=21;f.state.version++;
 const d=f.create({storage});assert.equal(d.getState().result,null);assert.equal(d.getState().sortMetric,null);assert(d.applyPreferences());
 await d.search();assert.equal(d.getState().result.options[0].metrics.metres,0);assert.equal(d.getState().result.options[0].metrics.totalCost,21);
 assert.equal(d.getState().result.lowestTotalCost,12);assert(d.clearSavedPreferences());assert.equal(d.getState().savedProfile,null);
});
test('focusing only owner-authorized region resets cursor and selection; rejected scope never reads private candidates',async t=>{
 const f=await fixture(t);let reads=0;
 const api={...f.deps.api,readScope:async(domain,{regionId}={})=>regionId===null||regionId===f.scope.regionId?f.scope:{...f.scope,regionId:'different'},searchOptions:async q=>{reads++;return f.deps.api.searchOptions(q)}};
 const c=f.create({api});await c.search();assert(c.getState().result.nextCursor);c.select(c.getState().result.options[0].id);
 c.configure({focusRegionId:'wrong-district'});assert.equal(c.getState().selected,null);await c.search();assert.equal(c.getState().result,null);assert.equal(reads,1);
 c.configure({focusRegionId:f.scope.regionId,sortMetric:'metres'});await c.search();assert.equal(reads,2);assert(c.getState().result);
});
test('profile storage failure is explicit; poisoned stored preference and extra private fields never restored',async t=>{
 const f=await fixture(t),bad={getItem:()=>JSON.stringify({shopping:{favorites:[{id:'x',query:'q',secret:'not-user-pref'}],last:{id:'x',query:'q',secret:'not-user-pref'},profile:{mode:'self',sortMetric:['metres'],focusRegionId:null,filters:{},preferences:{},secret:'not-user-pref'}}}),setItem(){throw Error('blocked')}};
 const c=f.create({storage:bad});assert.equal(c.getState().savedProfile,null);assert(!JSON.stringify(c.getState()).includes('not-user-pref'));
 c.configure({sortMetric:'metres'});c.savePreferences();assert.match(c.getState().status,/无法跨页保存/);
});
test('saved explicit route evidence condition and no usable current feedback never mutate original options or confirm',async t=>{
 const f=await fixture(t),c=f.create();
 c.configure({routeFilter:'current-verified'});await c.search();assert.equal(c.getState().result.matched,0);assert(c.getState().result.noCurrentRoute);assert.match(c.getState().status,/当前无同时已核路线/);assert.equal(c.getState().canConfirm,false);
 c.savePreferences();const d=f.create();d.applyPreferences();assert.equal(d.getState().routeFilter,'current-verified');await d.search();assert.equal(d.getState().result.matched,0);
 d.configure({routeFilter:'any'});await d.search();assert.equal(d.getState().result.matched,3);assert.equal(d.getState().result.lowestTotalCost,12);
});

test('static graph read-only review preserves explicit target, never enables business, and detects equal-length path changes',async()=>{
 const scope={epochId:'fixture',worldVersion:1,worldMs:100,actorScope:'isolated-role',regionId:'fixture-district'};
 const routeProof={kind:'same-district-graph',proofDigest:'1'.repeat(64),pathDigest:'2'.repeat(64),registryDigest:'3'.repeat(64),hopCount:2,crossBlockHops:1};
 const row={id:'exact-target',version:'v1',source:'fixture',label:'original target',availability:'unknown',routeStatus:'static-only',routeProof,metrics:{staticRouteMetres:24,durationMs:null}};
 let current=row,detailCalls=0,writeCalls=0;const query='fixture';
 const c=createChoiceInteraction({storageKey:'isolated-graph-unit',initialQueries:{transport:query},api:{
  readScope:async()=>scope,searchOptions:async({mode})=>({ok:true,scope,query,mode,options:[row],authorizesWrite:false}),
  getOptionDetails:async()=>{detailCalls++;return {ok:true,scope,query,option:current,authorizesWrite:false}},
  validateSelection:async()=>{throw Error('should not validate business')},confirmSelection:async()=>{writeCalls++}
 }});
 c.setDomain('transport');await c.search();c.select(row.id);await c.recheckRouteEvidence();
 assert.match(c.getState().status,/证据已复核/);assert.equal(c.getState().checked,null);assert.equal(c.getState().canConfirm,false);await c.confirm();
 current={...row,routeProof:{...routeProof,pathDigest:'4'.repeat(64)}};await c.recheckRouteEvidence();
 assert.match(c.getState().status,/证据已变化/);assert.equal(c.getState().selected.id,row.id);assert.equal(c.getState().canConfirm,false);await c.confirm();
 assert.equal(detailCalls,2);assert.equal(writeCalls,0);
});

test('explicit current motion rollback even with new clock revision cannot reconfirm a pre-rollback selection',async()=>{
 const prior={epochId:'fixture',worldVersion:1,worldMs:100,actorScope:'isolated-role',regionId:'fixture-district',motionMs:40,clockRevision:1};
 let scope=prior,reads=0,writes=0;
 const row={id:'offer',version:'v1',source:'fixture',label:'offer',availability:'available',metrics:{totalCost:5}},query='fixture';
 const c=createChoiceInteraction({storageKey:'isolated-clock-rollback',initialQueries:{transport:query},api:{
  readScope:async()=>scope,searchOptions:async({mode})=>({ok:true,scope,query,mode,options:[row],authorizesWrite:false}),
  validateSelection:async()=>{reads++;return {ok:true,option:row,authorizesWrite:false,requiresOriginalOwnerConfirmation:true}},confirmSelection:async()=>{writes++}
 }});
 c.setDomain('transport');await c.search();c.select(row.id);await c.validate();assert(c.getState().canConfirm);assert.equal(reads,1);
 scope={...prior,worldVersion:2,clockRevision:2,motionMs:10};await c.confirm();assert.equal(c.getState().canConfirm,false);assert.equal(writes,0);assert.equal(reads,1);assert.equal(c.getState().selected,null);
});
