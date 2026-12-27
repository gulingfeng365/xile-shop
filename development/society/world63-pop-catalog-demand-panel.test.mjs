import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {nationalDemandJS,nationalDemandHTML} from './world63-pop-catalog-demand-panel.mjs';

// Exercise the actual exact-route adapter, with only its unchanged permissioned
// gateway replaced by a local presentation fixture. Real server authorization
// and SQLite projection are already independently covered by the native suite.
const adapterSource=readFileSync(new URL('./world63-pop-catalog-demand-exact.mjs',import.meta.url),'utf8')
 .replace(/^import [^\r\n]*;\n/gm,'').replace(/^export /gm,'');
const exactGateway=runInNewContext(adapterSource+'\nfetchExactNationalCatalogDemand',{URL,Request,Response,Headers,
 fetchNationalCatalogDemand:async()=>new Response(nationalDemandJS,{headers:{'Content-Type':'application/javascript'}})});
const exactResponse=await exactGateway(new Request('https://fixture.invalid/occupation-national-catalog-demand/panel.js'),{},()=>null);
assert.equal(exactResponse.status,200);assert.equal(exactResponse.headers.get('cache-control'),'private, no-store');
assert.match(exactResponse.headers.get('vary'),/X-Xile-Catalog-District/);
const exactJS=await exactResponse.text();
const flush=()=>new Promise(r=>setImmediate(r));
const common={ok:true,formal:false,synthetic:true,year:1,nationalRevision:297};
const districts=Array.from({length:296},(_,i)=>({city:i%63,district:'S-'+i,label:'示例地区 '+i,quoteAvailable:i===0}));
const directory={...common,districts,defaultDistrict:'S-0'};
function details(n){
 const quoted=!n;
 return {...common,...districts[n],commitAllowed:false,paid:0,formalWorkersChanged:0,confirmedFormalWorkers:null,
  quoteRevision:quoted?1:null,population:5000,modelUnemployed:120,projectedPlacements:quoted?3:null,predictedUnemployed:quoted?117:null,
  supply:{age:[],education:[],qualifiedAnonymous:3,unassignedAge:2},sectors:[{sector:0,label:'行业'}],
  roles:[{sector:0,title:'岗位',approvedWageOffers:quoted?[18]:null}],units:quoted?[{sector:0,sharedApprovedSeats:3,conservativeWageBudget:54}]:null};
}
class Element{
 constructor(tag){this.tag=tag;this.value='';this.children=[];this.textContent=''}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;if(this.tag==='select')this.value=String(nodes[0]?.value??'')}
}
function mount(hidden=false){
 const calls=[],document=new EventTarget(),window=new EventTarget();
 document.hidden=hidden;
 const ui=Object.fromEntries(Array.from(nationalDemandHTML.matchAll(/id="([^"]+)"/g),m=>[m[1],new Element(['district','sector'].includes(m[1])?'select':'div')]));
 document.getElementById=id=>ui[id];document.createElement=tag=>new Element(tag);
 const fetch=(url,init)=>new Promise(resolve=>calls.push({url,init,reply:(data,status)=>resolve(Response.json(data,{status}))}));
 runInNewContext(exactJS,{window,document,fetch,AbortController});
 const answer=async(i,d,status=200)=>{calls[i].reply(d,status);await flush()};
 const select=n=>{ui.district.value='S-'+n;ui.district.onchange()};
 const hide=flag=>{document.hidden=flag;document.dispatchEvent(new Event('visibilitychange'))};
 return {ui,calls,answer,select,hide,window};
}
async function ready(){
 const p=mount();await p.answer(0,directory);await p.answer(1,details(0));
 assert.equal(p.ui.budgets.children.length,1);assert.equal(p.ui.roles.children.length,1);
 return p;
}

test('changing districts clears old wages synchronously; late replies cannot overwrite another selection',async()=>{
 const p=await ready();p.select(1);assert.equal(p.ui.budgets.children.length,0);assert.equal(p.ui.summary.textContent,'');
 p.select(2);await p.answer(3,details(2));await p.answer(2,details(1));
 assert.match(p.ui.summary.textContent,/示例地区 2/);assert.equal(p.ui.budgets.children.length,0);
 assert.deepEqual(p.calls.map(c=>c.init.method),['GET','GET','GET','GET']);
 assert.equal(p.calls[0].init.body,undefined);
 for(const {url,init} of p.calls){
  assert.equal(url,'/occupation-national-catalog-demand/api');assert.equal(init.credentials,'same-origin');
  assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');
 }
 for(const [i,{init}] of p.calls.slice(1).entries()){
  assert.equal(init.headers['X-Xile-Catalog-District'],'S-'+i);
  assert.equal(init.body,undefined);
 }
 assert.equal(p.calls[2].init.signal.aborted,true);
});

test('a stale year, mismatched district or paid or formal payload never enters a read-only quote',async()=>{
 for(const change of [{year:2},{nationalRevision:298},{city:1},{district:'S-2'},{formal:true},{paid:1},{commitAllowed:true},{confirmedFormalWorkers:1},{quoteAvailable:false}]){
  const p=mount();await p.answer(0,directory);await p.answer(1,{...details(0),...change});
  assert.equal(p.ui.summary.textContent,'');assert.equal(p.ui.budgets.children.length,0);
  assert.equal(p.ui.roles.children.length,0);
 }
});

test('lost authorization clears selectors and forces a new directory read',async()=>{
 const p=await ready();p.select(2);await p.answer(2,{error:'not-for-display'},404);
 assert.equal(p.ui.district.children.length,0);assert.equal(p.ui.sector.children.length,0);
 assert.doesNotMatch(p.ui.status.textContent,/not-for-display/);
 p.ui.refresh.onclick();assert.equal(p.calls[3].url,'/occupation-national-catalog-demand/api');
});

test('hidden and restored pages never keep stale suggestions or authorize new writes',async()=>{
 const p=await ready();p.select(4);p.hide(true);
 assert.equal(p.ui.budgets.children.length,0);assert.equal(p.ui.district.children.length,0);
 p.hide(false);await p.answer(3,directory);await p.answer(4,details(0));await p.answer(2,{},401);
 assert.match(p.ui.summary.textContent,/示例地区 0/);assert.equal(p.ui.budgets.children.length,1);
 assert.equal(p.calls.length,5);
});

test('a hidden startup waits for one directory load; cache restoration never reuses a pending district',async()=>{
 const p=mount(true);assert.equal(p.calls.length,0);p.hide(false);p.hide(false);assert.equal(p.calls.length,1);
 await p.answer(0,directory);p.window.dispatchEvent(new Event('pagehide'));
 assert.equal(p.calls[1].init.signal.aborted,true);assert.equal(p.ui.district.children.length,0);
 const e=new Event('pageshow');e.persisted=true;p.window.dispatchEvent(e);p.hide(false);
 await p.answer(2,directory);await p.answer(3,details(0));await p.answer(1,{ok:false},401);
 assert.deepEqual(p.calls.map(c=>c.init.method),['GET','GET','GET','GET']);
 assert.equal(p.ui.budgets.children.length,1);
});
test('invalid directory identifiers and unlisted selections never become request headers',async()=>{
 for(const district of [['S-0'],'S-0&operation=hire','S-0'+'X'.repeat(40)]){
  const p=mount();await p.answer(0,{...directory,districts:[{...districts[0],district},...districts.slice(1)]});
  assert.equal(p.calls.length,1);assert.equal(p.ui.district.children.length,0);
 }
 const p=await ready();p.select(296);await flush();assert.equal(p.calls.length,2);
 assert.equal(p.ui.budgets.children.length,0);assert.equal(p.ui.district.children.length,0);
});

test('fixed exact route selection remains GET-only with one district header and no query or body',async()=>{
 const p=await ready();assert.equal(p.calls[0].url,'/occupation-national-catalog-demand/api');assert.equal(p.calls[0].init.method,'GET');assert.equal(p.calls[0].init.headers,undefined);
 const req=p.calls[1];assert.equal(req.url,p.calls[0].url);assert.equal(req.init.method,'GET');assert.equal(req.init.body,undefined);assert.deepEqual(Object.keys(req.init.headers),['X-Xile-Catalog-District']);
 assert.equal(req.init.headers['X-Xile-Catalog-District'],'S-0');assert.doesNotMatch(exactJS,/method:'POST'|\/occupation-national-demand-pilot|\?view=/);
});
