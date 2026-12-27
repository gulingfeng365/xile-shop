import test from 'node:test';
import assert from 'node:assert/strict';
import {installPrivateMotionUI,isolatedMotionPath,isolatedMotionDomain} from '../site/city2d-private-motion-ui.js';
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
const id='d'.repeat(64),result=(s,status=200)=>Response.json({worldDomain:isolatedMotionDomain,pilotScope:id,...s},{status});
const walk={ok:true,state:'walking',x:7949000,y:8330000,seq:172};
const wait={...walk,state:'waiting',seq:174,route:'apricot-city-v2/7/5',from:'清河旧坊',to:'喜乐青峰南街',doorOpen:false};
const ride={...wait,state:'riding',x:7949032,y:8330045,leaseId:'lease',vehicleId:'bus-7',cycle:8};
function setup(...responses){
 const document=doc(),host=new Element();host.ownerDocument=document;
 let scope='a'.repeat(64),free=true,exits=0,scheduled=null;
 const calls=[],paints=[],headers=[];
 const ui=installPrivateMotionUI({host,scope:()=>scope,canEnter:()=>free,paint:(_canvas,s)=>paints.push(s),onExit:()=>exits++,
 schedule:fn=>{scheduled=fn;return 9},cancel:()=>{scheduled=null},
 request:async(url,opts)=>{
  assert.equal(url,isolatedMotionPath);assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');assert.equal(opts.credentials,'same-origin');
  headers.push(opts.headers['X-Xile-Pilot-Scope']);if(opts.method==='POST')assert.equal(headers.at(-1),id);
  calls.push(opts.body?JSON.parse(opts.body):opts.method);
  const reply=responses.shift();assert.ok(reply,'unexpected request');return typeof reply==='function'?reply():reply
 }});
 const [entry]=host.children,[dialog]=document.body.children;
 const [title,note,canvas,position,motion,panel,close]=dialog.children;
 const [west,north,south,east,picker,waitButton]=motion.children;
 return {ui,document,entry,dialog,canvas,position,west,east,picker,waitButton,panel,close,calls,paints,headers,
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

test('the same-origin legacy or unmarked response is not a separate simulation admission',async()=>{
 for(const wrong of [Response.json(walk),result({...walk,pilotScope:'invalid'}),result({...walk,worldDomain:'formal-world'})]){
  const h=setup(wrong);h.ui.refresh();await flush();assert.equal(h.entry.hidden,true);assert.equal(await h.entry.onclick(),false)
 }
});
test('scope changes on initial modal GET revoke, despite valid ordinary login and coordinates',async()=>{
 const h=setup(result(walk),result({...walk,pilotScope:'e'.repeat(64)}));
 h.ui.refresh();await flush();assert.equal(await h.entry.onclick(),false);
 assert.equal(h.entry.hidden,true);assert.equal(h.canvas.dataset.x,undefined);
 assert.deepEqual(h.headers,[undefined,id])
});
test('late click must send expected isolated scope and rejection closes without replay',async()=>{
 const h=setup(result(walk),result(walk),Response.json({code:'pilot-scope-mismatch'},{status:403}));
 h.ui.refresh();await flush();await h.entry.onclick();
 assert.equal(await h.east.onclick(),false);assert.equal(h.ui.active(),false);assert.equal(h.entry.hidden,true);
 assert.deepEqual(h.calls,['GET','GET',{op:'step',direction:'east',sequence:173}]);
 assert.deepEqual(h.headers,[undefined,id,id])
});
test('hidden request and paired visibility/BFCache events cannot double-send, reenter or paint a stale state',async()=>{
 let finish;
 const h=setup(result(walk),result(walk),()=>new Promise(r=>finish=r),result({...walk,x:7949024,seq:173}),
  result({...walk,x:7949024,seq:173}));
 h.ui.refresh();await flush();assert.ok(await h.entry.onclick());
 const moving=h.east.onclick();assert.equal(await h.east.onclick({detail:2}),false);
 assert.equal(await h.east.onclick(),false);
 h.document.hidden=true;h.document.dispatchEvent(new Event('visibilitychange'));h.document.defaultView.dispatchEvent(new Event('pagehide'));
 assert.equal(h.canvas.dataset.x,undefined);assert.ok(h.east.disabled);
 h.document.hidden=false;h.document.defaultView.dispatchEvent(new Event('pageshow'));h.document.dispatchEvent(new Event('visibilitychange'));
 await flush();assert.equal(h.canvas.dataset.x,'7949024');finish(result({...walk,x:1,y:1}));await moving;
 assert.equal(h.canvas.dataset.x,'7949024');
 h.close.onclick();assert.equal(h.ui.active(),false);assert.equal(h.canvas.dataset.x,undefined);
 // Explicit re-entry performs exactly one new GET of the same isolated seat/foot;
 // leaving has no POST, browser storage or regular-map position callback.
 assert.ok(await h.entry.onclick());assert.equal(h.canvas.dataset.x,'7949024');h.close.onclick();
 assert.deepEqual(h.calls,['GET','GET',{op:'step',direction:'east',sequence:173},'GET','GET'])
});
test('revoked isolated session on foreground GET clears view and entry; despite unchanged ordinary identity',async()=>{
 const h=setup(result(ride),result(ride),Response.json({code:'unauthorized'},{status:401}));
 h.ui.refresh();await flush();await h.entry.onclick();assert.equal(h.canvas.dataset.state,'riding');
 h.document.hidden=true;h.document.dispatchEvent(new Event('visibilitychange'));
 h.document.hidden=false;h.document.dispatchEvent(new Event('visibilitychange'));await flush();
 assert.equal(h.ui.active(),false);assert.equal(h.entry.hidden,true);assert.equal(h.timer(),null);
 assert.equal(h.canvas.dataset.x,undefined);assert.deepEqual(h.calls,['GET','GET','GET'])
});

test('opening while a page is hidden is canceled; the fresh foreground admission cannot be overwritten by the late opening reply',async()=>{
 let finish;
 const h=setup(result(walk),()=>new Promise(r=>finish=r),result(walk),result(walk));
 h.ui.refresh();await flush();const opening=h.entry.onclick();
 h.document.hidden=true;h.document.dispatchEvent(new Event('visibilitychange'));
 h.document.hidden=false;h.document.defaultView.dispatchEvent(new Event('pageshow'));await flush();
 assert.equal(h.entry.hidden,false);assert.ok(await h.entry.onclick());
 finish(result({...walk,x:999,y:999}));assert.equal(await opening,false);
 assert.equal(h.canvas.dataset.x,String(walk.x));assert.deepEqual(h.calls,['GET','GET','GET','GET']);
 h.close.onclick()
});

test('independent signed walking-only state does not offer unimplemented wait or boarding',async()=>{
 const independent={...walk,clockDomain:'isolated-independent-d1-wall-v1',
  pilotCapabilities:{walk:true,wait:false,board:false,advance:false,place:false,lake:false}};
 const h=setup(result(independent),result(independent),result({...independent,seq:173,x:7949012}),result({...independent,seq:173,x:7949012}));
 h.ui.refresh();await flush();assert.ok(await h.entry.onclick());
 assert.equal(h.picker.hidden,true);assert.equal(h.waitButton.hidden,true);
 assert.equal(await h.waitButton.onclick(),false);
 assert.ok(await h.east.onclick());assert.equal(h.canvas.dataset.x,'7949012');
 assert.match(h.dialog.children[0].textContent,/步行/);assert.doesNotMatch(h.dialog.children[0].textContent,/上车|候车/);
 assert.deepEqual(h.calls,['GET','GET',{op:'step',direction:'east',sequence:173},'GET']);
});

test('real untagged mutation conflict does not move or revoke; freshly scoped GET restores only confirmed foot',async()=>{
 const blocked=Response.json({ok:false,code:'isolated-step-blocked'},{status:409});
 const h=setup(result(walk),result(walk),blocked,result(walk),result({ok:true}),result({...walk,x:7949012,seq:173}));
 h.ui.refresh();await flush();assert.ok(await h.entry.onclick());
 assert.equal(await h.east.onclick(),false);assert.ok(h.ui.active());
 assert.equal(h.canvas.dataset.x,String(walk.x));
 assert.match(h.panel.children[0].textContent,/重新核对当前位置/);assert.equal(h.east.disabled,false);
 assert.ok(await h.east.onclick());assert.equal(h.canvas.dataset.x,'7949012');
 assert.deepEqual(h.calls,['GET','GET',{op:'step',direction:'east',sequence:173},'GET',{op:'step',direction:'east',sequence:173},'GET']);
});

test('independent boarding explicitly attempts secure server door proof even before open-door status; original seat remains invariant',async()=>{
 const caps={walk:true,wait:true,board:true,advance:false,place:false,lake:true};
 const waiting={...wait,clockDomain:'isolated-independent-d1-wall-v1',pilotCapabilities:caps};
 const boarded={...ride,clockDomain:waiting.clockDomain,pilotCapabilities:caps,seatId:'v-city:3'};
 const conflict=Response.json({ok:false,code:'isolated-board-not-at-stopped-door'},{status:409});
 const h=setup(result(waiting),result(waiting),conflict,result(waiting),result(waiting),result(boarded),result({...boarded,x:7949050,seatId:'v-city:4'}));
 h.ui.refresh();await flush();assert.ok(await h.entry.onclick());
 const [note,board,check]=h.panel.children;
 assert.equal(board.hidden,false);assert.match(board.textContent,/尝试/);
 assert.equal(await board.onclick(),false);assert.match(note.textContent,/重新核对/);
 assert.ok(await check.onclick());assert.equal(board.hidden,false);
 assert.ok(await board.onclick());
 // Next read must not silently accept a different original seat.
 assert.match(note.textContent,/座位 v-city:3/);
 assert.equal(await check.onclick(),false);assert.equal(h.canvas.dataset.state,'unconfirmed');
});
