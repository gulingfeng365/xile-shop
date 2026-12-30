/** Native touch, actual phone normalizer and ordinary caller UI with controlled delayed private read/submit. No live service. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const src=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const start=src.indexOf('export const mapPoliceReasons='),end=src.indexOf('// Only disclosure and UI focus.',start);assert(start>=0&&end>start);
const implementation=src.slice(start,end).replace(/\bexport\s+/g,'');
const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>button,a{display:inline-block;min-width:44px;min-height:44px}dialog{max-width:85vw}</style><a id=phone href="/phone">手机</a><dialog id=desk><form method=dialog><button id=close>关闭</button></form><iframe id=frame></iframe></dialog><script>
const $=id=>document.getElementById(id),cityNames=[];
${implementation}
let active='A',deferPosition=false,positions=[],pending=[],submissions=[],reads=[];
const deskData={A:{paused:false,atScene:false,revision:1,call:null},B:{paused:false,atScene:false,revision:7,call:{at:50,reason:'财物纠纷',status:'awaiting-review',locationAttached:false}}};
const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b};
const pump=installWorld63Phone({link:$('phone'),dialog:$('desk'),frame:$('frame'),scope:()=>active,
  button,refreshPosition:()=>deferPosition?new Promise(resolve=>positions.push(resolve)):Promise.resolve(true),
  submit:command=>new Promise((resolve,reject)=>{const who=active;submissions.push({who,command});pending.push({who,resolve,reject})}),
  fetchDesk:async()=>{reads.push(active);return structuredClone(deskData[active])}});
window.fixture={state:()=>({scope:active,submissions:structuredClone(submissions),reads:[...reads],status:$('world63PoliceStatus').textContent,receipt:$('world63PoliceReceipt').textContent,choices:[...$('world63PoliceReasons').children].map(b=>({text:b.textContent,disabled:b.disabled})),refresh:[...$('desk').querySelectorAll('button')].find(b=>b.textContent==='刷新接警记录').disabled,open:$('desk').open}),
 position(on){deferPosition=on},resolvePosition(){positions.shift()?.(true)},role(scope){active=scope;pump()},resolve(i,result){pending[i]?.resolve(result)},reject(i){pending[i]?.reject(Error('network uncertain'))},receipt(scope,at,reason){deskData[scope]={paused:false,atScene:false,revision:deskData[scope].revision+1,call:{at,reason,status:'awaiting-review',locationAttached:true}}},pump};
</script>`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let n=0,ok=0;
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2}),p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 const pause=()=>p.waitForTimeout(70),state=()=>p.evaluate(()=>fixture.state()),f=(fn,args)=>p.evaluate(([fn,args])=>fixture[fn](...args),[fn,args]),tap=id=>p.locator('#'+id).tap(),reason=()=>p.getByRole('button',{name:'请求协助',exact:true}),refresh=()=>p.getByRole('button',{name:'刷新接警记录',exact:true});
 const open=async()=>{await tap('phone');await pause();assert((await state()).open)},close=async()=>{await tap('close');await pause()};
 async function attempt(){const b=await reason().boundingBox();assert(b);await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await pause()}
 const cases=[
 ['same-role native close/reopen cannot submit a second time while first POST unresolved',async()=>{await open();await attempt();assert.equal((await state()).submissions.length,1);await close();await open();await attempt();assert.equal((await state()).submissions.length,1,'same-scope duplicate submission from reopened phone')}],
 ['position sync immediately acknowledges unsent and a close before POST cancels only that unsent request',async()=>{await f('position',[true]);await open();await attempt();let q=await state();assert.match(q.status,/核对.*位置.*尚未提交/);assert(q.choices.every(b=>b.disabled));assert.equal(q.submissions.length,0);await close();await open();await f('resolvePosition',[]);await pause();assert.equal((await state()).submissions.length,0);await f('position',[false]);await attempt();assert.equal((await state()).submissions.length,1)}],
 ['posted request across native close/reopen remains busy, read-only refresh never dispatches another',async()=>{await open();await attempt();let q=await state();assert.equal(q.submissions.length,1);assert.match(q.status,/提交.*等待|等待.*回执/);await close();await open();q=await state();assert(q.choices.every(b=>b.disabled));assert.equal(q.refresh,false);assert.match(q.status,/等待|核对/);await refresh().tap();await attempt();assert.equal((await state()).submissions.length,1);await f('receipt',['A',101,'请求协助']);await f('resolve',[0,{me:{}}]);await pause();q=await state();assert.equal(q.submissions.length,1);assert.match(q.receipt,/请求协助.*已记录/);assert(q.choices.every(b=>!b.disabled))}],
 ['unknown POST result only permits private readback until matching actual receipt',async()=>{await open();await attempt();assert.equal((await state()).submissions.length,1);await f('reject',[0]);await pause();let q=await state();assert.match(q.status,/未确认|待核对/);assert(q.choices.every(b=>b.disabled));assert.equal(q.refresh,false);await close();await open();await attempt();assert.equal((await state()).submissions.length,1);await f('receipt',['A',103,'请求协助']);await refresh().tap();await pause();q=await state();assert.match(q.receipt,/请求协助/);assert(q.choices.every(b=>!b.disabled));assert.equal(q.submissions.length,1)}],
 ['pending scope A never projects its record or blocks own authorized B view when owner changes',async()=>{await open();await attempt();await close();await f('role',['B']);await open();let q=await state();assert.match(q.receipt,/财物纠纷/);assert(q.choices.every(b=>!b.disabled));await f('receipt',['A',110,'请求协助']);await f('resolve',[0,{me:{}}]);await pause();q=await state();assert.match(q.receipt,/财物纠纷/);assert(!q.receipt.includes('请求协助'));await close();await f('role',['A']);await open();q=await state();assert.match(q.receipt,/请求协助/);assert(q.choices.every(b=>!b.disabled))}],
 ['definite rejected response allows original explicit deliberate retry after confirmed read',async()=>{await open();await attempt();await f('resolve',[0,{error:'已拒绝：原有请求尚未结束'}]);await pause();let q=await state();assert.match(q.status,/已拒绝/);assert(q.choices.every(b=>!b.disabled));assert.equal(q.submissions.length,1)}]
 ];
 for(const [name,fn] of cases){n++;try{errors.length=0;await p.goto('https://isolated.test/map');await fn();assert.deepEqual(errors,[]);ok++;console.log('PASS',viewport.width,name)}catch(e){console.log('FAIL',viewport.width,name,String(e),errors.join(';'))}}
 await ctx.close()
}
console.log('Chromium',browser.version(),ok+'/'+n);await browser.close();if(ok!==n)process.exitCode=1;
