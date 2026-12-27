import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {nationalDemandJS,nationalDemandHTML} from './world63-pop-catalog-demand-panel.mjs';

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
function mount(){
 const calls=[],document=new EventTarget(),window=new EventTarget();
 const ui=Object.fromEntries(Array.from(nationalDemandHTML.matchAll(/id="([^"]+)"/g),m=>[m[1],new Element(['district','sector'].includes(m[1])?'select':'div')]));
 document.getElementById=id=>ui[id];document.createElement=tag=>new Element(tag);
 const fetch=(url,init)=>new Promise(resolve=>calls.push({url,init,reply:(data,status)=>resolve(Response.json(data,{status}))}));
 runInNewContext(nationalDemandJS,{window,document,fetch,AbortController});
 const answer=async(i,d,status=200)=>{calls[i].reply(d,status);await flush()};
 const select=n=>{ui.district.value='S-'+n;ui.district.onchange()};
 const hide=flag=>{document.hidden=flag;document.dispatchEvent(new Event('visibilitychange'))};
 return {ui,calls,answer,select,hide};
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
 assert.ok(p.calls.every(c=>!c.init.body&&(!c.init.method||c.init.method==='GET')));
});

test('a stale year, mismatched district or paid or formal payload never enters a read-only quote',async()=>{
 for(const change of [{year:2},{nationalRevision:298},{city:1},{district:'S-2'},{formal:true},{paid:1},{commitAllowed:true}]){
  const p=mount();await p.answer(0,directory);await p.answer(1,{...details(0),...change});
  assert.equal(p.ui.summary.textContent,'');assert.equal(p.ui.budgets.children.length,0);
  assert.equal(p.ui.roles.children.length,0);
 }
});

test('lost authorization clears selectors and forces a new directory read',async()=>{
 const p=await ready();p.select(2);await p.answer(2,{error:'not-for-display'},404);
 assert.equal(p.ui.district.children.length,0);assert.equal(p.ui.sector.children.length,0);
 assert.doesNotMatch(p.ui.status.textContent,/not-for-display/);
 p.ui.refresh.onclick();assert.equal(p.calls[3].url,'/occupation-national-demand-pilot/api');
});

test('hidden and restored pages never keep stale suggestions or authorize new writes',async()=>{
 const p=await ready();p.select(4);p.hide(true);
 assert.equal(p.ui.budgets.children.length,0);assert.equal(p.ui.district.children.length,0);
 p.hide(false);await p.answer(3,directory);await p.answer(4,details(0));await p.answer(2,{},401);
 assert.match(p.ui.summary.textContent,/示例地区 0/);assert.equal(p.ui.budgets.children.length,1);
 assert.equal(p.calls.length,5);
});
