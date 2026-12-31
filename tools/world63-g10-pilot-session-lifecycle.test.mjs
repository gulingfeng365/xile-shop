import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sources=['market','retail'].map(kind=>readFileSync(new URL('../site/city2d-occupation-'+kind+'-pilot.js',import.meta.url),'utf8'));
class Node extends EventTarget {
 constructor(doc,tag){super();this.ownerDocument=doc;this.tag=tag;this.parentNode=null;this.children=[];this.dataset={};this.disabled=false;this.textContent='';}
 get isConnected(){return this.tag==='document'||!!this.parentNode?.isConnected}
 append(...nodes){for(const n of nodes){n.remove();n.parentNode=this;this.children.push(n)}}
 appendChild(n){this.append(n);return n}
 setAttribute(){}
 replaceChildren(...ns){for(const n of this.children)n.parentNode=null;this.children=[];this.textContent='';this.append(...ns)}
 remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null}}
 closest(tag){return this.tag===tag?this:this.parentNode?.closest(tag)}
}
class Document extends EventTarget {constructor(){super();this.visibilityState='visible';this.root=new Node(this,'document');this.dialog=this.createElement('dialog');this.dialog.open=true;this.root.append(this.dialog);this.container=this.createElement('div');this.dialog.append(this.container)}createElement(t){return new Node(this,t)}}
let reconcile;
globalThis.MutationObserver=class{constructor(f){this.f=f}observe(){reconcile=this.f}disconnect(){reconcile=null}};
const wait=()=>new Promise(r=>setTimeout(r,0));
const fixture=(retail,which='a')=>retail?{ok:true,formal:false,synthetic:true,clock:'private-discrete-test-clock',selection:'local-'+which,career:{roleLabel:'收银员',name:which,state:'eligible-offer',actualWagesPaid:0},capabilities:['seek-work']}:{ok:true,formal:false,synthetic:true,stage:0,workers:[{label:which}],offers:[],population:2,unemployed:2,wagesPaid:0,capabilities:['hire-a']};
for(let i=0;i<2;i++){
 const retail=i===1,kind=retail?'retail':'market';
 const mod=await import('data:text/javascript;base64,'+Buffer.from(sources[i]).toString('base64'));
 const mount=retail?mod.mountRetailPilot:mod.mountNamedMarketPilot;
 test(kind+' session/close/hide/late GET, stale action, no retry, allowed role recovery',async()=>{
  const doc=new Document();let approved=true;const pending=[];const seen=[];
  const fetcher=(path,o)=>{seen.push({path,o});return new Promise(res=>pending.push(()=>res({ok:true,json:async()=>({pilot:fixture(retail,'a')})})))};
  const panel=mount(doc.container,{admitted:()=>approved,fetcher}); assert(panel);const box=doc.container.children[0],detail=box.children[1],buttons=box.children[2];
  assert.equal(seen.length,1);pending.shift()();await wait();const stale=buttons.children[0].onclick;
  doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));assert.equal(buttons.children.length,0);
  stale();assert.equal(seen.length,1);
  doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));assert.equal(seen.length,2);assert.equal(seen[1].o.method,undefined);
  doc.dialog.open=false;doc.dialog.dispatchEvent(new Event('close'));assert(seen[1].o.signal.aborted);pending.shift()();await wait();assert.equal(buttons.children.length,0);
  doc.dialog.open=true;reconcile();assert.equal(seen.length,3);pending.shift()();await wait();let action=buttons.children[0].onclick;action();assert.equal(seen.length,4);assert.equal(seen[3].o.method,'POST');if(retail)assert.equal(JSON.parse(seen[3].o.body).selection,'local-a');
  approved=false;reconcile();assert(seen[3].o.signal.aborted);pending.shift()();await wait();assert.equal(buttons.children.length,0);action();assert.equal(seen.length,4);
  approved=true;reconcile();assert.equal(seen.length,5);assert.equal(seen[4].o.method,undefined);pending.shift()();await wait();assert.equal(buttons.children.length,1);stale();assert.equal(seen.length,5);panel.remove();assert.equal(doc.container.children.length,0);panel.refresh();assert.equal(seen.length,5);
 });
 test(kind+' failed write only one POST, requires explicit refresh',async()=>{
  const doc=new Document();let calls=[];const panel=mount(doc.container,{admitted:true,fetcher:async(p,o)=>{calls.push(o);if(o.method==='POST')throw Error('lost');return {ok:true,json:async()=>({pilot:fixture(retail)})}}});
  await wait();const box=doc.container.children[0];box.children[2].children[0].onclick();await wait();assert.equal(calls.length,2);assert.match(box.children[1].textContent,/不会自动重发/);assert.equal(box.children[2].children.length,0);await panel.refresh();assert.equal(calls.length,3);assert.equal(calls[2].method,undefined);panel.remove();
 });
}
