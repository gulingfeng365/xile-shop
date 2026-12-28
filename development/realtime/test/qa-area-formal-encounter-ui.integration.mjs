import assert from 'node:assert/strict';
const {installFormalEncounterUI:install}=await import('../qa-area-formal-encounter-ui.mjs');
let clicks=0,painted=[],scopeKey='fixture-role',contextArcs=0;
  class Node{constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.style={};this.attributes={};this.listeners={};this.open=false;this.hidden=false;this.textContent='';this.value='';}
   append(...v){this.children.push(...v)} replaceChildren(...v){this.children=v;} get options(){return this.children}
   setAttribute(k,v){this.attributes[k]=v;} addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
   showModal(){this.open=true;} close(){this.open=false;for(const f of this.listeners.close??[])f()}
   getContext(){return {save(){},restore(){},beginPath(){},arc(){contextArcs++},fill(){},stroke(){}}}
  }
  const doc={location:{origin:'https://game.invalid'},hidden:false,listeners:{},createElement(tag){return new Node(tag,this)},addEventListener(k,f){(this.listeners[k]??=[]).push(f)}};doc.body=doc.createElement('body');const h=doc.createElement('section');
  const all=n=>[n,...n.children.flatMap(all)],wait=ms=>new Promise(r=>setTimeout(r,ms));

const sockets=[];globalThis.WebSocket=class{constructor(url){this.url=String(url);this.sent=[];this.bufferedAmount=0;sockets.push(this);queueMicrotask(()=>this.onopen?.())}send(v){this.sent.push(JSON.parse(v))}close(){this.closed=true}emit(q){this.onmessage?.({data:JSON.stringify(q)})}};
const ui=install({host:h,scope:()=>scopeKey,canEnter:()=>true,paint:(canvas,pose)=>painted.push(pose),request:async(url,options)=>{if(url.endsWith('/observed'))clicks++;return Response.json({ok:true,scope:'approved-test-only-formal-motion',position:{position:[100,100],seq:20},npcs:[],candidates:[]})}});
try{
ui.refresh();await wait(10);assert.equal(sockets.length,0);ui.entry.onclick();await wait(10);assert.equal(sockets.length,0);
const button=all(ui.dialog).find(n=>n.textContent==='实时区域连接（试验）'),out=all(ui.dialog).find(n=>n.attributes['aria-label']==='正式实时在场观察');
assert.ok(button&&!button.hidden);button.onclick();await wait(4);assert.equal(sockets.length,1);const ws=sockets[0];assert.equal(ws.url,'wss://game.invalid/api/world/world63/realtime');assert.equal(ws.sent[0].type,'hello');
const self={alias:'qa-observer',x:100,y:100,vehicle:false,seq:20,kind:'player'},epoch='e',generation='g';
ws.emit({type:'full',generation,version:1,epoch,base:0,number:1,ack:0,at:performance.now(),self,up:[],remove:[]});
let now=Date.now();ws.emit({type:'observed',generation,version:1,scope:'area',epoch,full:true,base:0,number:1,at:now,sentAt:now,sentMonotonic:performance.now(),until:now+500,self,up:[{alias:'npc',x:120,y:140,vehicle:false,seq:20,kind:'npc'}],remove:[],source:'formal-positive-only',complete:false,displayAuthority:false});
assert.match(out.textContent,/区域增量.*已核实 1 人/);assert.ok(contextArcs>0);assert.equal(ws.sent.some(q=>q.type==='input'),false);await wait(650);assert.match(out.textContent,/等待当前正式脚点/);
ws.emit({type:'revoke',generation,reason:'transfer'});await wait(20);assert.equal(sockets.length,2);assert.ok(ws.closed);assert.equal(sockets[1].sent[0].type,'resume');assert.equal(button.attributes['aria-pressed'],'true');
doc.hidden=true;for(const f of doc.listeners.visibilitychange)f();assert.ok(sockets[1].closed);assert.equal(button.attributes['aria-pressed'],'false');assert.equal(out.textContent,'');assert.equal(clicks,0);
console.log('QA exact modal native DOM/WebSocket fixture: no ordinary socket, explicit opt-in, positive view, TTL expiry, transfer auto-reconnect, hidden close, no input/HTTP poll PASS');
}finally{if(ui.dialog.open)ui.close()}
