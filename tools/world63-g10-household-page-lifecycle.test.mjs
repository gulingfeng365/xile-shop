import test from 'node:test';import assert from 'node:assert/strict';import {runInNewContext} from 'node:vm';import {createHash} from 'node:crypto';
import {reference} from './fixtures/g10-r767-household-page-reference.mjs';
import {next,patchHouseholdLifecycle,composeHouseholdLifecycle} from './world63-g10-household-page-lifecycle-compose.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const fixtureSource=[reference.render,reference.mount,reference.renderHousing,'async '+reference.housing,reference.panel].join('\n');
class El extends EventTarget{
 constructor(tag,d){super();this.tag=tag;this.ownerDocument=d;this.children=[];this._text='';this.value='';this.disabled=false;this.style={}}
 set textContent(v){this._text=String(v);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join('|')}
 append(...xs){this.children.push(...xs)}replaceChildren(...xs){this._text='';this.children=xs}setAttribute(){}
}
const paths='/api/world/world63/household-economy',cities=[{city:0,name:'甲城'},{city:1,name:'乙城'}];
const settle=async()=>{for(let i=0;i<15;i++)await Promise.resolve();await new Promise(r=>setImmediate(r))};
const pay=deposit=>({ok:true,formal:true,readOnly:true,source:'native-world63-authenticated-self',version:1,tick:1,membership:{ownFormalLife:true,namedProfileContacts:0},residence:{kind:'rented'},own:{deposit,energy:100,nutritionMeals:0,servings:0},receipts:{recentVerifiedPay:0,recentHousingPayments:0,recentProducePayments:0,recentStorePayments:0,items:[{category:'housingRent',amount:-10,worldMs:1}]},permissions:{sharedWallet:false}});
const city=(i,v,eligible)=>({ok:true,formal:true,readOnly:true,source:'native-world63-city-housing-stock',version:v,tick:v,city:cities[i],stock:{listed:30,heldByRent:1,heldByTitle:0,independentlyReservedBirthAddress:0,closedProviderUnavailable:0,offerableToEligibleUnhousedRole:29},viewer:{meetsNoCurrentHousingQuoteCondition:eligible},physical:{},planning:null,permissions:{mutations:false,personDetails:false}});
function setup({fixed=true,hidden=false}={}){
 const document=new EventTarget();document.hidden=hidden;document.createElement=tag=>new El(tag,document);const window=new EventTarget(),main=document.createElement('main'),housing=document.createElement('main');document.querySelector=s=>s==='#household-economy'?main:s==='#housing-supply'?housing:null;
 const calls=[];const fetch=(url,options)=>new Promise(resolve=>calls.push({url,options,resolve}));
 const context={document,window,fetch,AbortController,console,formalHouseholdPath:paths,housingSupplyCities:cities};
 const source=fixed?patchHouseholdLifecycle(fixtureSource).runtime:fixtureSource;
 runInNewContext(source+'\nwindow.__panel=panel;',context);
 runInNewContext(window.__panel,context);
 const find=(e,tag)=>e.tag===tag?e:e.children.map(x=>find(x,tag)).find(Boolean);
 const select=find(housing,'select'),button=find(housing,'button');
 const choose=i=>{select.value=String(i);select.dispatchEvent(new Event('change'))};
 const hide=flag=>{document.hidden=flag;document.dispatchEvent(new Event('visibilitychange'))};
 const page=(type,persisted=false)=>{const e=new Event(type);Object.defineProperty(e,'persisted',{value:persisted});window.dispatchEvent(e)};
 const reply=async(i,d,status=200)=>{calls[i].resolve({status,ok:status===200,json:async()=>d});await settle()};
 return {document,window,main,housing,calls,select,button,choose,hide,page,reply};
}
const countGet=p=>p.calls.every(c=>c.url===paths&&(!c.options.method||c.options.method==='GET')&&c.options.cache==='no-store'&&c.options.credentials==='same-origin');
const privateVisible=(p,s)=>p.main.textContent.includes(s);
const housingVisible=(p,v)=>p.housing.textContent.includes('正式账本版本 '+v);
test('actual original R767: background and cached page return leave old balance and housing viewer qualification visible',async()=>{
 const p=setup({fixed:false});assert.equal(p.calls.length,1);await p.reply(0,pay(123456));p.choose(0);await p.reply(1,city(0,1,true));assert.ok(privateVisible(p,'123,456'));assert.ok(housingVisible(p,1));
 p.hide(true);p.page('pagehide');assert.ok(privateVisible(p,'123,456'));assert.ok(housingVisible(p,1));p.hide(false);p.page('pageshow',true);assert.equal(p.calls.length,2);
});
test('both views clear on background, pagehide and blur; a single reentry GET each redraws only fresh authorized data',async()=>{
 const p=setup();await p.reply(0,pay(123456));p.choose(0);await p.reply(1,city(0,1,true));assert.ok(privateVisible(p,'123,456'));assert.ok(housingVisible(p,1));assert.ok(p.housing.textContent.includes('本人满足'));
 p.hide(true);p.page('blur');p.page('pagehide');assert.equal(privateVisible(p,'123,456'),false);assert.equal(housingVisible(p,1),false);assert.equal(p.housing.textContent.includes('本人满足'),false);assert.equal(p.select.disabled,true);
 p.hide(false);p.page('pageshow',true);p.page('focus');assert.equal(p.calls.length,4);
 await p.reply(2,pay(654321));await p.reply(3,city(0,2,false));assert.ok(privateVisible(p,'654,321'));assert.ok(housingVisible(p,2));assert.ok(p.housing.textContent.includes('本人已有'));
 assert.ok(countGet(p));p.page('blur');assert.equal(privateVisible(p,'654,321'),false);p.page('focus');assert.equal(p.calls.length,6);
});
test('late former-session body and prior city response may not restore a cleared or new view',async()=>{
 const p=setup();let resolveBody;const deferred=new Promise(r=>resolveBody=r);p.calls[0].resolve({status:200,ok:true,json:()=>deferred});await settle();p.choose(0);
 p.hide(true);assert.ok(p.calls[0].options.signal.aborted&&p.calls[1].options.signal.aborted);
 p.hide(false);assert.equal(p.calls.length,4);await p.reply(2,pay(654321));await p.reply(3,city(0,2,false));
 resolveBody(pay(123456));await settle();await p.reply(1,city(0,1,true));assert.ok(privateVisible(p,'654,321'));assert.equal(privateVisible(p,'123,456'),false);assert.ok(housingVisible(p,2));assert.equal(housingVisible(p,1),false);
});
test('401/403/404 from either fresh read revokes both views and stops further reads until actual reentry',async()=>{
 for(const status of [401,403,404]){
  const p=setup();await p.reply(0,pay(123456));p.choose(0);await p.reply(1,{},status);
  assert.equal(privateVisible(p,'123,456'),false);assert.equal(p.select.disabled,true);assert.equal(p.button.disabled,true);
  p.choose(1);p.button.dispatchEvent(new Event('click'));assert.equal(p.calls.length,2);
  p.hide(true);p.hide(false);assert.equal(p.calls.length,4);
  await p.reply(3,city(1,9,true));assert.ok(housingVisible(p,9));await p.reply(2,{},status);assert.equal(housingVisible(p,9),false);assert.equal(p.select.disabled,true);
 }
});
test('late city changes and unsuccessful non-auth GET do not display previous city or invalidate independent fresh personal data',async()=>{
 const p=setup();await p.reply(0,pay(123456));p.choose(0);p.choose(1);assert.equal(p.calls.length,3);assert.ok(p.calls[1].options.signal.aborted);
 await p.reply(2,city(1,2,false));await p.reply(1,city(0,1,true));assert.ok(housingVisible(p,2));assert.equal(housingVisible(p,1),false);assert.ok(p.housing.textContent.includes('乙城 · 正式住房供给'));
 p.button.dispatchEvent(new Event('click'));await p.reply(3,{},409);assert.equal(housingVisible(p,2),false);assert.ok(privateVisible(p,'123,456'));assert.ok(p.housing.textContent.includes('HTTP 409'));
});
test('hidden initial document performs no read; actual visibility resume reads once',async()=>{
 const p=setup({hidden:true});assert.equal(p.calls.length,0);p.choose(0);assert.equal(p.calls.length,0);p.hide(false);p.page('focus');p.page('pageshow',true);assert.equal(p.calls.length,2);assert.ok(countGet(p));
});
test('source exact anchors and rollback reject ambiguity and altered candidate, preserve original renderers',async()=>{
 const x=await composeHouseholdLifecycle(fixtureSource,sha(fixtureSource));assert.ok(x.runtime.includes(reference.render));assert.ok(x.runtime.includes(reference.renderHousing));assert.equal(x.rollback(x.runtime),fixtureSource);assert.equal(x.report.changedAnchors,3);assert.equal(x.report.serverWrites,0);
 await assert.rejects(composeHouseholdLifecycle(fixtureSource,'0'.repeat(64)));assert.throws(()=>patchHouseholdLifecycle(fixtureSource+reference.mount));assert.throws(()=>x.rollback(x.runtime+'\n'));
});
