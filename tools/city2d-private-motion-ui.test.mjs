import test from 'node:test';
import assert from 'node:assert/strict';
import {installPrivateMotionUI} from '../site/city2d-private-motion-ui.js';
import {privateMotionPath} from '../site/city2d-confirmed-bus.js';
class Element extends EventTarget{
 constructor(tag='div'){super();this.tag=tag;this.children=[];this.style={};this.dataset={};this.open=false;this.value=''}
 setAttribute(){}
 append(...els){this.children.push(...els);if(this.tag==='select'&&!this.value)this.value=els[0].value}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
const doc=()=>{
 const d=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new Element(),hidden:false});
 d.createElement=t=>Object.assign(new Element(t),{ownerDocument:d});
 return d
};
const result=(s,status=200)=>Response.json(s,{status});
const walk={ok:true,state:'walking',x:7949000,y:8330000,seq:172};
const wait={...walk,state:'waiting',seq:174,route:'apricot-city-v2/7/5',from:'清河旧坊',to:'喜乐青峰南街',doorOpen:false};
const ride={...wait,state:'riding',x:7949032,y:8330045,leaseId:'lease',vehicleId:'bus-7',cycle:8};
function setup(...responses){
 const document=doc(),host=new Element();host.ownerDocument=document;
 let scope='a'.repeat(64),free=true,exits=0,scheduled=null;
 const calls=[],paints=[];
 const ui=installPrivateMotionUI({host,scope:()=>scope,canEnter:()=>free,paint:(_canvas,s)=>paints.push(s),onExit:()=>exits++,
 schedule:fn=>{scheduled=fn;return 9},cancel:()=>{scheduled=null},
 request:async(url,opts)=>{
  assert.equal(url,privateMotionPath);assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');assert.equal(opts.credentials,'same-origin');
  calls.push(opts.body?JSON.parse(opts.body):opts.method);
  const reply=responses.shift();assert.ok(reply,'unexpected request');return typeof reply==='function'?reply():reply
 }});
 const [entry]=host.children,[dialog]=document.body.children;
 const [title,note,canvas,position,motion,panel,close]=dialog.children;
 const [west,north,south,east,picker,waitButton]=motion.children;
 return {ui,document,entry,dialog,canvas,position,west,east,picker,waitButton,panel,close,calls,paints,
  disable:()=>{free=false},switchScope:()=>{scope='b'.repeat(64)},timer:()=>scheduled,exits:()=>exits}
}
const flush=()=>new Promise(r=>setImmediate(r));
for(const status of [404,403,503])test('ordinary missing or unauthorized pilot cannot expose entry '+status,async()=>{
 const h=setup(result({},status));assert.ok(h.entry.hidden);
 h.ui.refresh();await flush();assert.ok(h.entry.hidden);
 assert.equal(await h.entry.onclick(),false);assert.equal(h.ui.active(),false);assert.deepEqual(h.calls,['GET']);
 h.ui.refresh();await flush();assert.deepEqual(h.calls,['GET'])
});
test('map status cannot authorize a stale account or bypass an existing trip',async()=>{
 let finish;const h=setup(()=>new Promise(r=>finish=r),result(walk));
 h.ui.refresh();h.switchScope();h.ui.refresh();finish(result(walk));await flush();
 assert.equal(h.entry.hidden,false);h.disable();
 assert.equal(await h.entry.onclick(),false);assert.equal(h.ui.active(),false);
 assert.equal(h.calls.length,2)
});
test('actual server samples alone enable stepping, waiting, boarding, original ride and explicit alighting',async()=>{
 const h=setup(result(walk),result(walk),result({ok:true}),result({...walk,x:7949012,seq:173}),result(wait),
  result({...wait,doorOpen:true}),result(ride),result({...ride,x:7949050}),result({...ride,state:'awaiting-exit'}),
  result({...walk,seq:174,stop:ride.to}));
 h.ui.refresh();await flush();assert.ok(!h.entry.hidden);
 assert.ok(await h.entry.onclick());assert.ok(h.ui.active());assert.equal(h.canvas.dataset.x,String(walk.x));
 assert.ok(await h.east.onclick());assert.equal(h.canvas.dataset.x,'7949012');
 h.picker.value=wait.route;assert.ok(await h.waitButton.onclick());assert.equal(h.waitButton.disabled,true);
 const [note,board,check]=h.panel.children;
 assert.ok(board.hidden);await check.onclick();assert.equal(board.hidden,false);
 assert.ok(await board.onclick());assert.equal(h.canvas.dataset.state,'riding');assert.ok(h.west.disabled);
 const firstTimer=h.timer();assert.equal(typeof firstTimer,'function');firstTimer();await flush();
 assert.equal(h.canvas.dataset.x,'7949050');
 h.document.hidden=true;h.document.dispatchEvent(new Event('visibilitychange'));
 assert.equal(h.timer(),null);assert.equal(h.canvas.dataset.x,undefined);
 h.document.hidden=false;h.document.dispatchEvent(new Event('visibilitychange'));await flush();
 assert.equal(h.canvas.dataset.state,'awaiting-exit');
 // No position is available while the server reports waiting for safe landing.
 assert.equal(h.canvas.dataset.x,undefined);
 assert.ok(await check.onclick());assert.equal(h.canvas.dataset.state,'walking');assert.equal(h.canvas.dataset.x,String(walk.x));
 h.close.onclick();assert.equal(h.ui.active(),false);assert.equal(h.canvas.dataset.x,undefined);
 assert.equal(h.calls.filter(c=>c?.op==='board').length,1);
 assert.deepEqual(h.calls,['GET','GET',{op:'step',direction:'east',sequence:173},'GET',
  {op:'wait',route:wait.route,sequence:174},{op:'advance'},{op:'board',route:wait.route,sequence:174},'GET','GET',{op:'advance'}])
});
test('explicit server unplaced result allows only one place intent; no assumed x/y',async()=>{
 const missing=()=>result({ok:false,code:'position-not-established'},409);
 const h=setup(missing(),missing(),result({ok:true,seq:0}),result({...walk,seq:0}));
 h.ui.refresh();await flush();assert.ok(await h.entry.onclick());
 assert.equal(h.canvas.dataset.x,undefined);assert.ok(h.east.disabled);
 assert.ok(await h.panel.children[2].onclick());assert.equal(h.canvas.dataset.x,String(walk.x));
 assert.deepEqual(h.calls,['GET','GET',{op:'place'},'GET']);h.ui.close()
});
test('foreground failure removes marker and disables controls; cannot treat failure as movement',async()=>{
 const h=setup(result(walk),result(walk),result({},503));
 h.ui.refresh();await flush();await h.entry.onclick();
 assert.equal(await h.east.onclick(),false);
 assert.equal(h.canvas.dataset.x,undefined);assert.ok(h.east.disabled);
 h.close.onclick()
});
