import assert from 'node:assert/strict';
const {installFormalEncounterUI:install}=await import('../assets/city2d-formal-encounter.js');
let clicks=0,painted=[],scopeKey='fixture-role',contextArcs=0;
  class Node{constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.style={};this.attributes={};this.listeners={};this.open=false;this.hidden=false;this.textContent='';this.value='';}
   append(...v){this.children.push(...v)} replaceChildren(...v){this.children=v;} get options(){return this.children}
   setAttribute(k,v){this.attributes[k]=v;} addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
   showModal(){this.open=true;} close(){this.open=false;for(const f of this.listeners.close??[])f()}
   getContext(){return {save(){},restore(){},beginPath(){},arc(){contextArcs++},fill(){},stroke(){}}}
  }
  const doc={location:{origin:'https://game.invalid'},hidden:false,listeners:{},createElement(tag){return new Node(tag,this)},addEventListener(k,f){(this.listeners[k]??=[]).push(f)}};doc.body=doc.createElement('body');const h=doc.createElement('section');
  const all=n=>[n,...n.children.flatMap(all)],wait=ms=>new Promise(r=>setTimeout(r,ms));

const before={position:[100,100],seq:15,worldVersion:6569,worldMs:1804993124059,topologyHash:'a'.repeat(64),lastRequest:'static:confirmed'};
const ready=position=>({ok:true,scope:'approved-test-only-formal-motion',position,npcs:[],candidates:[],pendingEncounter:{requestId:'oldgreet',ordinal:11,receiptSaved:true,phase:'completed'}});
const find=(ui,label)=>all(ui.dialog).find(n=>n.textContent===label);
const statusOf=ui=>all(ui.dialog).find(n=>n.tagName==='output'&&n.attributes['aria-live']==='polite');
const controls=ui=>({start:find(ui,'从批准验收起点接管'),hold:find(ui,'确认原地位置'),refresh:find(ui,'核对当前场景'),retry:find(ui,'重新核对正式互动权限与状态')});
async function setup({old=false}={}){
 let calls=[],readMode='null',deferred=null,resolveDeferred=null,head=old?{...before,seq:0,lastRequest:'initial:new'}:before;
 const ui=install({host:doc.createElement('section'),scope:()=>scopeKey,canEnter:()=>true,paint:(c,p)=>painted.push(p),request:async(url,options)=>{
  if(options.method==='POST'){const q=JSON.parse(options.body);calls.push(q);readMode=old?'current':'deferred';return Response.json({ok:true,...(old?{}:{reanchored:true,actualPositionChanged:false}),head})}
  if(readMode==='deferred'){deferred=new Promise(r=>resolveDeferred=r);return deferred}
  if(readMode==='scene-changed')return Response.json({error:'scene-changed'},{status:409});
  if(readMode==='unauthorized')return Response.json({error:'not-authorized'},{status:403});
  return Response.json(ready(readMode==='current'?head:null))
 }});
 ui.refresh();await wait(10);ui.entry.onclick();await wait(10);
 return {ui,calls,controls:controls(ui),status:statusOf(ui),setMode:x=>readMode=x,getResolve:()=>resolveDeferred,head}
}
const checks=[];async function check(name,fn){try{await fn();checks.push({name,ok:true})}catch(e){checks.push({name,ok:false,error:e.message})}}
await check('original static reanchor response seq15 displayed even while readback in flight, only read refresh available',async()=>{const a=await setup();try{assert.equal(a.ui.inspect().approved,true);assert.equal(a.controls.hold.disabled,true);const run=a.controls.start.onclick();await wait(10);assert.equal(a.calls.length,1);assert.match(a.status.textContent,/服务器已确认本次位置.*15/);assert.equal(a.controls.start.disabled,true);assert.equal(a.controls.hold.disabled,true);assert.equal(a.controls.refresh.disabled,false);assert.ok(a.getResolve());a.getResolve()(Response.json(ready(null)));await run;await wait(10);assert.match(a.status.textContent,/等待当前场景读回/);assert.equal(a.controls.refresh.disabled,false);assert.equal(a.controls.hold.disabled,true);a.setMode('current');a.controls.refresh.onclick();await wait(15);assert.match(a.status.textContent,/服务器脚点已确认 · 步进 15/);assert.equal(a.ui.inspect().position.seq,15);assert.equal(a.controls.start.disabled,true);assert.equal(a.controls.hold.disabled,false);assert.equal(a.calls.length,1)}finally{a.ui.close()}});
await check('ordinary first approved anchor response seq0 retains existing behavior',async()=>{const a=await setup({old:true});try{a.controls.start.onclick();await wait(20);assert.match(a.status.textContent,/服务器脚点已确认 · 步进 0/);assert.equal(a.ui.inspect().position.seq,0);assert.equal(a.controls.hold.disabled,false);assert.equal(a.calls.length,1)}finally{a.ui.close()}});
await check('transient scene-changed remains authorized for read-only recovery; subsequent actual denial clears scope',async()=>{const a=await setup();try{a.controls.start.onclick();await wait(10);a.getResolve()(Response.json({error:'scene-changed'},{status:409}));await wait(15);assert.equal(a.ui.inspect().approved,false);assert.equal(a.ui.inspect().authorized,true);assert.equal(a.ui.dialog.open,true);assert.equal(a.controls.refresh.disabled,false);assert.equal(a.controls.hold.disabled,true);a.setMode('unauthorized');a.controls.refresh.onclick();await wait(10);assert.equal(a.ui.inspect().authorized,false);assert.equal(a.ui.dialog.open,false);assert.equal(a.calls.length,1)}finally{if(a.ui.dialog.open)a.ui.close()}});
console.log(JSON.stringify({checks,passed:checks.filter(q=>q.ok).length,nativeDomFixture:true,production:false}));if(checks.some(q=>!q.ok))process.exitCode=1;
