import {test} from 'node:test';import assert from 'node:assert/strict';
import {oldMount,nextMount,lifecycle} from './fixtures/g10-r783-household-history-reference.mjs';
async function runHistoryCases({oldMount,nextMount,lifecycle}){
 const assert=(cond,msg)=>{if(!cond)throw Error(msg)};
 class Hub{constructor(){this.listeners={}}addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}fire(name,data={}){for(const fn of this.listeners[name]??[])fn({type:name,...data})}}
 class El extends Hub{constructor(tag,d){super();this.tag=tag;this.ownerDocument=d;this.children=[];this._text='';this.value='';this.disabled=false;this.style={};this.attrs={}}
 set textContent(s){this._text=String(s);this.children=[]}get textContent(){return this._text+this.children.map(x=>x.textContent).join('|')}
 append(...v){this.children.push(...v)}replaceChildren(...v){this._text='';this.children=v}setAttribute(k,v){this.attrs[k]=v}}
 class Abort{constructor(){this.signal={aborted:false}}abort(){this.signal.aborted=true}}
 const cities=[{city:0,name:'甲城'},{city:1,name:'乙城'}],path='/api/world/world63/household-economy';
 const settle=async()=>{for(let n=0;n<12;n++)await Promise.resolve()};
 function setup(mount){
  const d=new Hub(),w=new Hub();d.hidden=false;d.createElement=t=>new El(t,d);
  const root=d.createElement('main'),calls=[],timers=[],own={visible:false,reads:0};
  const fetch=(url,options)=>new Promise(resolve=>calls.push({url,options,resolve}));
  const render=(root,data)=>root.textContent='正式版本:'+data.version+'|城市:'+data.city.city+'|本人专属:'+data.viewer;
  new Function('document','window','fetch','AbortController','setTimeout','root','path','cities','renderHousingSupply','own',
   lifecycle+'\n'+mount+'\nconst scope=createHouseholdPageLifecycle();scope.attach({clear:()=>own.visible=false,read:()=>{own.visible=true;own.reads++}});mountHousingSupply(root,path,cities,scope);')(d,w,fetch,Abort,fn=>timers.push(fn),root,path,cities,render,own);
  const find=(e,tag)=>e.tag===tag?e:e.children.map(x=>find(x,tag)).find(Boolean);
  const select=find(root,'select'),button=find(root,'button');
  return {root,select,button,calls,timers,d,w,own,choose(city){select.value=String(city);select.fire('change')},hide(flag){d.hidden=flag;d.fire('visibilitychange')},show(persisted){w.fire('pageshow',{persisted})},flush(){while(timers.length)timers.shift()()},async reply(i,city,version,status=200){calls[i].resolve({status,ok:status===200,json:async()=>({ok:true,formal:true,readOnly:true,city:cities[city],version,permissions:{mutations:false,personDetails:false},viewer:'SYNTHETIC-'+city})});await settle()}};
 }
 const out=[];const check=async(name,body)=>{try{await body();out.push({name,pass:true})}catch(e){out.push({name,pass:false,error:e.message})}};
 const notShown=p=>!p.root.textContent.includes('本人专属:');
 const readCity=(p,i,city)=>p.calls[i].url===path&&p.calls[i].options.credentials==='same-origin'&&p.calls[i].options.cache==='no-store'&&p.calls[i].options.headers['X-Xile-Map-Mode']==='national-63'&&p.calls[i].options.headers['X-Xile-Housing-View']==='supply-v1'&&p.calls[i].options.headers['X-Xile-Housing-City']===String(city)&&!p.calls[i].options.method;
 await check('actual R783 old history restores visible dropdown but leaves internal empty',()=>{const p=setup(oldMount);p.show(false);p.select.value='0';p.flush();assert(p.select.value==='0'&&p.button.disabled&&notShown(p)&&p.calls.length===0&&p.root.textContent.includes('请先选择城市'),'old mismatch not reproduced')});
 await check('fixed late nonpersisted history restoration clears untrusted selection',()=>{const p=setup(nextMount);p.show(false);p.select.value='0';p.flush();assert(p.select.value===''&&p.button.disabled&&notShown(p)&&p.calls.length===0&&p.select.attrs.autocomplete==='off','restored old selection remains');});
 await check('background clears body; resume needs explicit city instead of silently reading another city',async()=>{const p=setup(nextMount);p.choose(0);await p.reply(0,0,1);assert(p.root.textContent.includes('正式版本:1')&&p.own.visible,'initial render');p.hide(true);p.w.fire('pagehide');assert(p.select.value===''&&p.select.disabled&&notShown(p)&&!p.own.visible,'old record retained');p.hide(false);p.show(true);p.select.value='1';p.flush();assert(p.calls.length===1&&p.own.reads===2&&p.select.value===''&&!p.select.disabled&&p.button.disabled&&notShown(p),'resume unexpectedly read city');p.choose(1);await p.reply(1,1,2);assert(readCity(p,1,1)&&p.root.textContent.includes('正式版本:2')&&!p.root.textContent.includes('正式版本:1'),'explicit second city not correct');});
 await check('old in-flight body aborted and cannot restore a city or viewer after return',async()=>{const p=setup(nextMount);p.choose(0);p.hide(true);assert(p.calls[0].options.signal.aborted,'pending request not aborted');p.hide(false);p.show(true);p.flush();await p.reply(0,0,1);assert(p.calls.length===1&&notShown(p)&&p.select.value==='','late body rendered');p.choose(1);await p.reply(1,1,3);assert(readCity(p,1,1)&&p.root.textContent.includes('正式版本:3')&&p.root.textContent.includes('本人专属:SYNTHETIC-1'),'fresh explicit read failed')});
 await check('unauthorized response clears both views and forbids new request before resume',async()=>{for(const status of [401,403,404]){const p=setup(nextMount);p.choose(0);await p.reply(0,0,1,status);assert(p.select.value===''&&p.select.disabled&&p.button.disabled&&!p.own.visible&&notShown(p),'denial not fail closed '+status);p.select.value='1';p.select.fire('change');p.button.fire('click');assert(p.calls.length===1,'disabled state triggered GET');p.hide(true);p.hide(false);p.show(true);p.flush();assert(p.own.visible&&p.select.value===''&&p.calls.length===1,'resume auto read forbidden');}});
 await check('deferred pageshow reset never overwrites a fresh explicit user choice',async()=>{const p=setup(nextMount);p.show(false);p.choose(1);p.flush();assert(p.select.value==='1'&&readCity(p,0,1),'fresh selection lost');await p.reply(0,1,4);assert(!p.button.disabled&&p.root.textContent.includes('正式版本:4'),'explicit result missing');p.button.fire('click');await p.reply(1,1,5);assert(readCity(p,1,1)&&p.root.textContent.includes('正式版本:5'),'refresh path changed');});
 await check('without explicit choice a restored value cannot cause refresh GET',()=>{const p=setup(nextMount);p.select.value='1';p.button.fire('click');assert(p.calls.length===0&&p.select.value===''&&p.button.disabled&&notShown(p),'implicit refreshed city accepted')});
 return out;
}

test('household city history selector semantics and authority',async t=>{
 const results=await runHistoryCases({oldMount,nextMount,lifecycle});
 assert.equal(results.length,7);
 for(const item of results)await t.test(item.name,()=>assert.ok(item.pass,item.error));
});
