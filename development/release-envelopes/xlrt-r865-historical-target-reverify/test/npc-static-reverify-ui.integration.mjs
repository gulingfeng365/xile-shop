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

let calls=[],position={position:[100,100],seq:15,worldVersion:10,worldMs:3000,realMs:1000,topologyHash:'c'.repeat(64),lastRequest:'prior'},historical=true;
const payload=()=>({ok:true,scope:'approved-test-only-formal-motion',position,npcs:historical?[]:[{ordinal:11,position:[120,140],formalPresence:true}],candidates:[],...(historical?{historicalNpc:{status:'historical-position-reverification-required',historicalOnly:true,formalPresence:false,canReverify:true,ordinal:11}}:{})});
const ui=install({host:h,scope:()=>scopeKey,canEnter:()=>true,paint:(canvas,pose)=>painted.push(pose),request:async(url,options)=>{
 if(url.endsWith('/observed'))throw Error('no observation poll');
 if(options.method==='POST'){const q=JSON.parse(options.body);calls.push(q);if(q.op==='step'&&q.direction==='hold'){position={...position,seq:16,lastRequest:q.requestId};return Response.json({ok:true,head:position})}if(q.op==='place-npc'&&q.ordinal===11){historical=false;return Response.json({ok:true,reanchored:true,actualPositionChanged:false})}throw Error('unexpected action')}
 return Response.json(payload())
}});
try{ui.refresh();await wait(15);ui.entry.onclick();await wait(15);const b=all(ui.dialog).find(n=>n.textContent==='确认原地并重新核验历史居民位置');assert.ok(b&&!b.hidden&&!b.disabled);assert.equal(calls.length,0);await b.onclick();assert.deepEqual(calls.map(q=>q.op),['step','place-npc']);assert.deepEqual(Object.keys(calls[0]).sort(),['direction','expectedSeq','op','requestId']);assert.deepEqual(Object.keys(calls[1]).sort(),['op','ordinal','requestId']);assert.equal(calls[0].expectedSeq,15);assert.equal(calls[1].ordinal,11);assert.ok(b.hidden);assert.equal(ui.inspect().npcs,1);console.log('exact UI historical-only explicit hold then place original target, no coords/no auto write, original target shown PASS')}finally{if(ui.dialog.open)ui.close()}
