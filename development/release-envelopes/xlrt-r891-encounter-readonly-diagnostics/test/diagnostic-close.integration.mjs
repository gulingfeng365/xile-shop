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

let calls=[],position={position:[100,100],seq:18,worldVersion:10,worldMs:3000,realMs:1000,topologyHash:'c'.repeat(64),lastRequest:'prior'};
const payload=()=>({ok:true,scope:'approved-test-only-formal-motion',position,npcs:[],candidates:[],historicalNpc:{status:'historical-position-reverification-required',historicalOnly:true,formalPresence:false,canReverify:true,ordinal:11}});
let postMode='403',getMode='ready',pendingResolve=null;
const ui=install({host:h,scope:()=>scopeKey,canEnter:()=>true,paint:(canvas,pose)=>painted.push(pose),request:async(url,options)=>{
 if(options.method==='POST'){calls.push(JSON.parse(options.body));if(postMode==='pending')return new Promise(r=>{pendingResolve=r});return Response.json({ok:false,code:'npc-static-atomic-rejected'},{status:Number(postMode)})}
 if(getMode==='ready')return Response.json(payload());if(getMode==='503')return Response.json({error:'current-motion-scope-unavailable'},{status:503});return Response.json({error:'not-authorized'},{status:403});
}});
const diagnostic=all(h).find(n=>n.attributes['aria-label']==='正式互动最近中断状态'),dRetry=all(h).find(n=>n.textContent==='只读重新核对互动状态');
const open=async()=>{ui.refresh();await wait(30);ui.entry.onclick();await wait(30);return all(ui.dialog).find(n=>n.textContent==='确认原地并重新核验历史居民位置')};
try{
 let b=await open();assert.ok(ui.dialog.open&&!b.disabled);await b.onclick();assert.equal(calls.length,1);assert.equal(ui.dialog.open,false);assert.equal(ui.entry.hidden,true);assert.equal(ui.inspect().authorized,false);assert.equal(diagnostic.dataset.lastOutcome,'post-auth-http-403');assert.ok(diagnostic.textContent.includes('HTTP 403'));assert.ok(!dRetry.hidden);
 await dRetry.onclick();assert.equal(calls.length,1);assert.equal(ui.inspect().authorized,true);assert.ok(dRetry.hidden);ui.entry.onclick();await wait(30);assert.ok(ui.dialog.open);
 postMode='409';getMode='503';await b.onclick();assert.equal(calls.length,2);assert.equal(ui.dialog.open,true);assert.equal(ui.inspect().approved,false);assert.equal(ui.inspect().authorized,true);assert.ok(b.disabled);
 getMode='ready';const retryAccess=all(ui.dialog).find(n=>n.textContent==='重新核对正式互动权限与状态');retryAccess.onclick();await wait(30);assert.equal(ui.inspect().approved,true);
 postMode='409';getMode='403';await b.onclick();assert.equal(calls.length,3);assert.equal(ui.dialog.open,false);assert.equal(diagnostic.dataset.lastOutcome,'readback-http-403');assert.ok(diagnostic.textContent.includes('HTTP 409'));assert.ok(!dRetry.hidden);
 getMode='ready';await dRetry.onclick();ui.entry.onclick();await wait(30);
 postMode='pending';let p=b.onclick();await wait(20);assert.equal(calls.length,4);assert.ok(pendingResolve);
 scopeKey=null;ui.refresh();await wait(20);assert.equal(ui.dialog.open,false);assert.equal(ui.inspect().authorized,false);assert.equal(diagnostic.dataset.lastOutcome,undefined);assert.ok(diagnostic.textContent.includes('身份暂未核实'));
 pendingResolve(Response.json({ok:false,code:'npc-static-atomic-rejected'},{status:409}));await p;assert.equal(calls.length,4);assert.equal(diagnostic.dataset.lastOutcome,undefined);assert.ok(dRetry.hidden);
 scopeKey='other-role';getMode='403';ui.refresh();await wait(30);assert.equal(diagnostic.hidden,true);assert.equal(diagnostic.textContent,'');assert.equal(ui.entry.hidden,true);assert.equal(calls.length,4);
 console.log('UI 403 POST close/GET close, 503 same-scope disabled controls, interrupted scope, old response isolation, explicit GET-only recovery PASS');
}finally{if(ui.dialog.open)ui.close()}