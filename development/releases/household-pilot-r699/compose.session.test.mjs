import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {composeR697HouseholdMain as compose} from './compose.mjs';
import * as panelModule from './city2d-household-pilot.js';

import {read,sha,pack,unpack,panel,society,manifest,pair,files,worker,prior,pins,composed,assets,installed,hook} from './compose.fixture.mjs';
const settle=()=>new Promise(r=>setImmediate(r));
const actor=(scope='a',cid='actor-a',generation=1)=>({me:{cid,generation},preview:false,readOnly:true,visualReturnScope:scope.repeat(64)});
const view=(version=37)=>({scope:'isolated-world63-household-demand-v1',ok:true,formal:false,version,householdRevision:1,lifecycleRevision:2,
 journey:{phase:'at-work',walkedMetres:1,crossedDoors:1},next:'counter',offers:[{kind:'shop',price:18,stock:4}],
 paidIncomeToday:12,paidForFoodToday:0,meals:0,energy:53,housing:{people:4,capacity:6},needs:{food:{needed:4}}});

class Element extends EventTarget{
 constructor(tag,doc){super();this.tag=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.value=''}
 get isConnected(){return this.tag==='dialog'||!!this.parentNode?.isConnected}
 setAttribute(){}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(node=>node!==this);this.parentNode=null}
 append(...nodes){for(const node of nodes){node.remove();node.parentNode=this;this.children.push(node)}}
 replaceChildren(...nodes){for(const node of this.children)node.parentNode=null;this.children=[];this.append(...nodes)}
 set textContent(value){this.replaceChildren();this.value=String(value)}
 get textContent(){return this.value+this.children.map(node=>node.textContent).join(' ')}
 nodes(){return [this,...this.children.flatMap(node=>node.nodes())]}
 contains(node){return this.nodes().includes(node)}
}
function mount({requested=true,initialActor=actor(),loader=async()=>panelModule}={}){
 const requests=[],document=new EventTarget(),window=new EventTarget();
 document.createElement=tag=>new Element(tag,document);document.body=document.createElement('body');
 if(requested)document.body.dataset.world63PopHouseholdPilot='1';
 const dialog=document.createElement('dialog');dialog.open=true;
 const fetch=(url,init)=>new Promise(resolve=>requests.push({url,init,reply:(body,status=200)=>resolve(Response.json(body,{status}))}));
 const init=new Function('document','window','dialog','fetch','loadPanel','initialActor',`
  const world63OwnerPlay=true,popPilotQuery=new URLSearchParams('pop-household-pilot=1');
  let data=initialActor,visualReturnScope=data?.visualReturnScope,sessionRejected=false,sceneWakePending=false,sceneAsleep=false;
  const roleGeneration=d=>d?.me?.generation??d?.life?.generation;
  ${hook.replace(/import\('\.\/city2d-household-pilot\.js\?v=[^']+'\)/g,'loadPanel()')}
  return {
    actor(next){data=next;visualReturnScope=next?.visualReturnScope},
    reject(){sessionRejected=true},
    render(){const box=document.createElement('div');dialog.replaceChildren(box);appendHouseholdPilot(box)}
  }`);
 const loadPanel=async()=>{
  const module=await loader();
  return {mountHouseholdPilot:(target,options)=>module.mountHouseholdPilot(target,{send:fetch,...options})};
 };
 const host=init(document,window,dialog,fetch,loadPanel,initialActor);
 const panels=()=>dialog.nodes().filter(n=>n.dataset.householdPilot);
 const action=()=>dialog.nodes().find(n=>n.dataset.householdAction);
 const hidden=value=>{document.hidden=value;document.dispatchEvent(new Event('visibilitychange'))};
 return {...host,window,document,dialog,requests,panels,action,hidden};
}

test('exact #530 archived panel and 13 runtime parts, three changed assets, untouched bytes preserved',async()=>{
 const encoded=manifest.runtime.parts.map(p=>read(p.split('/').at(-1))).join('');
 assert.equal(sha(encoded),manifest.runtime.encodedSha256);
 assert.equal(sha(gunzipSync(Buffer.from(encoded,'base64'))),manifest.runtime.sha256);
 assert.equal(sha(panel),manifest.panel.sha256);assert.equal(sha(read('compose.mjs')),manifest.composer.sha256);
 assert.equal(unpack(assets['/city2d-household-pilot.js']),panel);assert.equal(assets['/untouched.js'],files['/untouched.js']);
 assert.equal(composed.restore(composed.body),prior);
 assert.throws(()=>composed.restore(composed.body+' '),/candidate changed/);
 assert.equal(composed.report.prior,sha(prior));assert.equal(composed.report.exactRollback,true);
 assert.deepEqual(Object.keys(composed.report.changed).sort(),['/city2d-society.js','/city2d.js','/open-world.html']);
 assert.match(unpack(assets['/open-world.html']),/retain-statistics-xl32-household/);
 assert.match(unpack(assets['/city2d.js']),/prior742-xl32-household/);
 for(const wrong of [{expectedMain:'wrong'},{expectedSociety:'wrong'}])await assert.rejects(compose(prior,panel,{...pins,...wrong}));
 await assert.rejects(compose(prior,panel+' ',pins));
 await assert.rejects(compose(prior,panel+' ',{...pins,expectedPanel:sha(panel+' ')}));
 await assert.rejects(compose(composed.body,panel,{expectedMain:sha(composed.body),expectedSociety:sha(installed)}));
 const removed=society.replace('    appendOccupationMarketPilot(box);',''),broken=worker({...files,[pair]:pack(removed)});
 await assert.rejects(compose(broken,panel,{expectedMain:sha(broken),expectedSociety:sha(removed)}));
});

test('the same actor can redraw a dialog while loading and in flight with one panel, one read and no writes',async()=>{
 const h=mount();h.render();h.render();await settle();h.render();await settle();
 assert.equal(h.panels().length,1);assert.equal(h.requests.length,1);
 h.requests[0].reply(view());await settle();h.render();
 assert.equal(h.panels()[0].dataset.version,'37');assert.equal(h.requests.length,1);
 h.reject();h.render();assert.equal(h.panels().length,0);
});

test('unmarked pages, missing scope, previews, stale POST snapshots and inactive actors never mount',async()=>{
 for(const options of [{requested:false},{initialActor:null},{initialActor:{...actor(),visualReturnScope:null}},
  {initialActor:{...actor(),preview:true}},{initialActor:{...actor(),readOnly:false}},{initialActor:{...actor(),me:null}}]){
  const h=mount(options);h.render();await settle();assert.equal(h.panels().length,0);assert.equal(h.requests.length,0);
 }
});

test('scope, actor and generation changes each require a fresh read; a late former 401 cannot remove the new panel',async()=>{
 const h=mount();h.render();await settle();
 for(const next of [actor('b'),actor('b','owner-b'),actor('b','owner-b',2)]){h.actor(next);h.render();await settle()}
 assert.equal(h.requests.length,4);assert.equal(h.panels().length,1);
 h.requests[3].reply(view(41));await settle();
 h.requests[2].reply(view(40));h.requests[1].reply(view(39));h.requests[0].reply({},401);await settle();
 assert.equal(h.panels()[0].dataset.version,'41');assert.equal(h.requests.length,4);
});

test('background removes rendered controls and requires a new owner snapshot before a retry',async()=>{
 const h=mount();h.render();await settle();h.requests[0].reply(view());await settle();
 const old=h.action();h.hidden(true);assert.equal(h.panels().length,0);
 old.onclick();h.render();h.hidden(false);h.render();await settle();
 assert.equal(h.requests.length,1);assert.equal(h.panels().length,0);
 h.actor(actor());h.render();await settle();assert.equal(h.requests.length,2);
 h.window.dispatchEvent(new Event('pagehide'));assert.equal(h.panels().length,0);
});

test('rejected GET or POST removes the panel, clears action handlers and never automatically replays a command',async()=>{
 for(const status of [401,403,404]){
  const h=mount();h.render();await settle();h.requests[0].reply(view());await settle();
  const old=h.action();old.onclick();old.onclick();await settle();assert.equal(h.requests.length,2);
  h.requests[1].reply({ok:false},status);await settle();assert.equal(h.panels().length,0);
  old.onclick();h.render();await settle();assert.equal(h.requests.length,2);
  const read=mount();read.render();await settle();read.requests[0].reply({},status);await settle();
  assert.equal(read.panels().length,0);
 }
});

test('late POST acknowledgement after closing can never trigger a follow-up GET on a new session',async()=>{
 const h=mount();h.render();await settle();h.requests[0].reply(view());await settle();
 h.action().onclick();await settle();assert.equal(h.requests.length,2);
 h.dialog.open=false;h.dialog.dispatchEvent(new Event('close'));h.dialog.open=true;h.actor(actor('b'));h.render();await settle();
 h.requests[2].reply(view(40));h.requests[1].reply({...view(38),operation:'counter'});await settle();
 assert.deepEqual(h.requests.map(q=>q.init.method),['GET','POST','GET']);
 assert.equal(h.panels()[0].dataset.version,'40');
});

test('a late module import cannot claim the target of a subsequent dialog',async()=>{
 const wait=[];const h=mount({loader:()=>new Promise(done=>wait.push(done))});
 h.render();h.render();assert.equal(wait.length,1);
 h.dialog.open=false;h.dialog.dispatchEvent(new Event('close'));h.dialog.open=true;h.render();
 assert.equal(wait.length,2);
 wait[0](panelModule);await settle();h.render();assert.equal(wait.length,2);assert.equal(h.requests.length,0);
 wait[1](panelModule);await settle();assert.equal(h.requests.length,1);assert.equal(h.panels().length,1);
});

test('a first-generation owner can have no CID only with a verified scope and explicit generation',async()=>{
 const h=mount({initialActor:actor('a',null,1)});h.render();await settle();
 assert.equal(h.requests.length,1);
 for(const next of [actor('a',null,2),actor('a','',1),actor('a','id',0),actor('z','id',1)]){
  h.actor(next);h.render();await settle();assert.equal(h.panels().length,0);
 }
 assert.equal(h.requests.length,1);
 assert.ok(h.requests[0].init.signal.aborted);
});

test('uncertain receipt keeps the original request on deliberate retry and never auto-submits on redraw',async()=>{
 const h=mount();h.render();await settle();h.requests[0].reply(view());await settle();
 h.action().onclick();await settle();h.requests[1].reply({},503);await settle();h.render();
 assert.equal(h.requests.length,2);
 const retry=h.dialog.nodes().find(n=>n.tag==='button'&&n.textContent==='重试原操作');
 assert.ok(retry);retry.onclick();await settle();
 assert.equal(h.requests[2].init.body,h.requests[1].init.body);
 h.requests[2].reply({...view(38),operation:'counter'});await settle();
 h.requests[3].reply(view(38));await settle();assert.equal(h.panels()[0].dataset.version,'38');
 assert.deepEqual(h.requests.map(r=>r.init.method),['GET','POST','POST','GET']);
 for(const r of h.requests){
  assert.equal(r.url,manifest.route);assert.equal(r.init.headers['X-Xile-Map-Mode'],'national-63');
  assert.equal(r.init.redirect,'error');assert.equal(r.init.credentials,'same-origin');assert.equal(r.init.cache,'no-store');
 }
});

test('malformed or missing owner anchors fail closed even with an exact supplied hash',async()=>{
 const changed=society.replace('const roleGeneration=result=>','const anotherGeneration=result=>');
 const input=worker({...files,[pair]:pack(changed)});
 await assert.rejects(compose(input,panel,{expectedMain:sha(input),expectedSociety:sha(changed)}),/owner context changed/);
});
