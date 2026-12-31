// DOM/event and transport doubles only; actual D1 physical loop is covered
// independently in world63-isolated-continuous-walk.test.mjs (#394).
import test from 'node:test';
import assert from 'node:assert/strict';
import {installPrivateMotionUI,isolatedMotionPath,isolatedMotionDomain,isolatedContinuousWalkPath} from '../site/city2d-private-motion-ui.js';
class Element extends EventTarget{
 constructor(tag='div'){super();this.tag=tag;this.children=[];this.style={};this.dataset={};this.open=false;this.value=''}
 setAttribute(){}
 append(...els){this.children.push(...els);if(this.tag==='select'&&!this.value)this.value=els[0].value}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
const identity='a'.repeat(64),existing='b'.repeat(64),nonce='test-request-id-0001';
const signed=s=>Response.json({worldDomain:isolatedMotionDomain,pilotScope:identity,...s});
const none=()=>Response.json({ok:false,code:'walk-job-unavailable'},{status:404});
const foot=(seq=15,extra={})=>signed({ok:true,state:'walking',x:7949000+(seq-15)*12,y:8330000,seq,
 clockDomain:'isolated-independent-d1-wall-v1',pilotCapabilities:{walk:true,wait:true,board:true,advance:true,lake:true,continuousWalk:true},...extra});
const job=(state='active',completed=0,extra={})=>signed({ok:true,state,jobId:'job-123456',direction:'east',requested:4,completed,
 seq:15+completed,x:7949000+completed*12,y:8330000,waits:0,...extra});
const flush=()=>new Promise(r=>setImmediate(r));
function setup({motion=[],walk=[]}={}){
 const d=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new Element(),hidden:false});
 d.createElement=t=>Object.assign(new Element(t),{ownerDocument:d});
 const host=new Element();host.ownerDocument=d;
 let scope=existing,serial=0;const timers=new Map(),calls=[],paints=[],unexpected=[];
 const ui=installPrivateMotionUI({host,scope:()=>scope,canEnter:()=>true,paint:(_c,s)=>paints.push(s),
 makeNonce:()=>nonce,schedule:fn=>{timers.set(++serial,fn);return serial},cancel:id=>timers.delete(id),
 request:async(url,opts)=>{
  try{
   assert.ok([isolatedMotionPath,isolatedContinuousWalkPath].includes(url));assert.equal(opts.credentials,'same-origin');
   assert.equal(opts.mode,'same-origin');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
   assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');
   assert.deepEqual(Object.keys(opts.headers).sort(),(opts.method==='POST'?['Content-Type','X-Xile-Map-Mode','X-Xile-Pilot-Scope']:
    calls.length?['X-Xile-Map-Mode','X-Xile-Pilot-Scope']:['X-Xile-Map-Mode']).sort());
   if(calls.length)assert.equal(opts.headers['X-Xile-Pilot-Scope'],identity);
   calls.push({url,intent:opts.body?JSON.parse(opts.body):'GET'});
   const src=url===isolatedMotionPath?motion:walk,reply=src.shift();assert.ok(reply,'unexpected '+url);
   return typeof reply==='function'?reply():reply
  }catch(e){unexpected.push(e);throw e}
 }});
 const [entry]=host.children,[dialog]=d.body.children;
 const [title,note,canvas,position,manual,bus,close]=dialog.children;const continuous=manual.children[6];
 let controls;
 const currentControls=()=>{const [info,direction,steps,start,pause,resume,stop,check,status]=continuous.children;
  return {info,direction,steps,start,pause,resume,stop,check,status}};
 const open=async()=>{ui.refresh();await flush();assert.ok(await entry.onclick());await flush();controls=currentControls();return controls};
 const hide=()=>{d.hidden=true;d.dispatchEvent(new Event('visibilitychange'));d.defaultView.dispatchEvent(new Event('pagehide'))};
 const show=async()=>{d.hidden=false;d.defaultView.dispatchEvent(new Event('pageshow'));d.dispatchEvent(new Event('visibilitychange'));await flush()};
 const tick=async()=>{const [key,fn]=timers.entries().next().value??[];assert.ok(fn,'poll timer expected');timers.delete(key);fn();await flush()};
 return {ui,d,entry,dialog,title,canvas,manual,bus,continuous,close,open,hide,show,tick,timers,calls,paints,unexpected,
  currentControls,switchScope:()=>{scope='c'.repeat(64);ui.refresh()},verify:()=>{assert.deepEqual(unexpected,[]);assert.equal(motion.length,0);assert.equal(walk.length,0)},
  walkCalls:()=>calls.filter(c=>c.url===isolatedContinuousWalkPath).map(c=>c.intent)};
}
const exactStart={op:'walkStart',request:nonce,direction:'east',steps:4};
test('mock transport: capability strictly true; unflagged ordinary walk/bus/lake does not fetch continuous API',async()=>{
 const caps={walk:true,wait:true,board:true,advance:true,lake:true,continuousWalk:'true'};
 const h=setup({motion:[foot(15,{pilotCapabilities:caps}),foot(15,{pilotCapabilities:caps})]});
 await h.open();assert.equal(h.continuous.hidden,true);assert.doesNotMatch(h.title.textContent,/连续步行/);
 assert.equal(h.manual.children[0].disabled,false);assert.deepEqual(h.walkCalls(),[]);h.ui.close();h.verify()
});
test('mock transport: explicit no-job 404 preserves admission; exact start then background completion, no repeated start or hidden poll',async()=>{
 const h=setup({motion:[foot(),foot(),foot(19)],walk:[none(),job(),job('active',1),job('completed',4)]});
 const c=await h.open();assert.equal(h.continuous.hidden,false);assert.equal(c.start.disabled,false);assert.equal(h.manual.children[0].disabled,false);
 c.direction.value='east';c.steps.value='65';c.steps.oninput();assert.equal(c.start.disabled,true);assert.equal(await c.start.onclick(),false);
 c.steps.value='4';c.steps.oninput();assert.ok(await c.start.onclick());
 assert.equal(h.manual.children[0].disabled,true);assert.equal(await h.manual.children[0].onclick(),false);assert.equal(await c.start.onclick(),false);
 assert.equal(h.canvas.dataset.x,'7949000');await h.tick();assert.equal(h.canvas.dataset.x,'7949012');assert.match(c.status.textContent,/1\/4/);
 h.hide();assert.equal(h.timers.size,0);assert.equal(h.canvas.dataset.x,undefined);assert.equal(await c.stop.onclick(),false);
 await h.show();assert.equal(h.canvas.dataset.x,'7949048');assert.match(c.status.textContent,/已完成.*4\/4/);
 assert.equal(h.timers.size,0);assert.equal(h.manual.children[0].disabled,false);assert.equal(c.start.disabled,false);
 assert.deepEqual(h.walkCalls(),['GET',exactStart,'GET','GET']);h.ui.close();h.verify()
});
test('mock transport: pause and resume are explicit exact job intents; stop restores verified cursor to manual movement',async()=>{
 const h=setup({motion:[foot(),foot(),foot(17),Response.json({worldDomain:isolatedMotionDomain,pilotScope:identity,ok:true}),foot(18)],walk:[none(),job(),job('paused',1),job('active',1),job('stopped',2)]});
 const c=await h.open();c.direction.value='east';assert.ok(await c.start.onclick());assert.ok(await c.pause.onclick());
 assert.equal(h.timers.size,0);assert.equal(h.manual.children[0].disabled,true);assert.equal(c.resume.disabled,false);
 assert.match(c.status.textContent,/暂停/);assert.ok(await c.resume.onclick());assert.ok(await c.stop.onclick());await flush();
 assert.match(c.status.textContent,/已停止.*2\/4/);assert.equal(h.canvas.dataset.x,'7949024');
 assert.equal(h.manual.children[0].disabled,false);
 // The manual client's next sequence is the refreshed physical cursor +1,
 // not the pre-job sequence. Its POST and subsequent GET use dedicated replies.
 assert.equal(await h.manual.children[0].onclick(),true);
 assert.deepEqual(h.walkCalls(),['GET',exactStart,{op:'walkPause',jobId:'job-123456'},
  {op:'walkResume',jobId:'job-123456'},{op:'walkStop',jobId:'job-123456'}]);
 assert.deepEqual(h.calls.at(-2).intent,{op:'step',direction:'west',sequence:18});
 h.ui.close();h.verify()
});
test('mock transport: close does not stop; re-entry GET shows same awaiting-auth job and explicit resume only',async()=>{
 const h=setup({motion:[foot(),foot(),foot(16)],walk:[job('active',1),job('awaiting-auth',1),job('active',1)]});
 const c=await h.open();assert.equal(h.timers.size,1);h.close.onclick();assert.equal(h.timers.size,0);
 assert.ok(await h.entry.onclick());await flush();const fresh=h.currentControls();assert.match(fresh.status.textContent,/原会话确认/);
 assert.equal(fresh.resume.disabled,false);assert.equal(fresh.start.disabled,true);assert.ok(await fresh.resume.onclick());
 assert.deepEqual(h.walkCalls(),['GET','GET',{op:'walkResume',jobId:'job-123456'}]);h.ui.close();h.verify()
});
test('mock transport: uncertain POST rechecks once, never repeats; bad status and stale pose do not replace a committed cursor',async()=>{
 const h=setup({motion:[foot(),foot()],walk:[none(),()=>Promise.reject(new Error('connection lost')),job('active',2),
  job('active',1),Response.json({ok:false,code:'not-open'},{status:404}),job('active',3)]});
 const c=await h.open();c.direction.value='east';assert.equal(await c.start.onclick(),false);
 assert.equal(h.canvas.dataset.x,'7949024');await h.tick();assert.equal(h.canvas.dataset.x,'7949024');assert.match(c.status.textContent,/尚未确认/);
 await h.tick();assert.ok(h.ui.active());assert.equal(h.canvas.dataset.x,'7949024');assert.equal(c.start.disabled,true);
 await h.tick();assert.equal(h.canvas.dataset.x,'7949036');assert.equal(h.manual.children[0].disabled,true);
 assert.deepEqual(h.walkCalls(),['GET',exactStart,'GET','GET','GET','GET']);h.ui.close();h.verify()
});
for(const [label,response] of [['wrong scope',job('active',1,{pilotScope:'f'.repeat(64)})],['wrong domain',job('active',1,{worldDomain:'ordinary'})],
 ['401',Response.json({code:'walk-auth-required'},{status:401})],['403',Response.json({code:'pilot-scope-mismatch'},{status:403})]]){
 test('mock transport: '+label+' revokes modal, removes position and sends no subsequent action',async()=>{
  const h=setup({motion:[foot(),foot()],walk:[none(),response]});const c=await h.open();c.direction.value='east';
  assert.equal(await c.start.onclick(),false);assert.equal(h.ui.active(),false);assert.equal(h.entry.hidden,true);
  assert.equal(h.canvas.dataset.x,undefined);assert.equal(await c.start.onclick(),false);
  assert.deepEqual(h.walkCalls(),['GET',exactStart]);h.verify()
 })
}
test('mock transport: hidden in-flight START has no automatic replay; late old session reply cannot paint a new session',async()=>{
 let finish;const h=setup({motion:[foot(),foot(),foot(16)],walk:[none(),()=>new Promise(r=>finish=r),job('active',1)]});
 const c=await h.open();c.direction.value='east';const pending=c.start.onclick();h.hide();await h.show();
 assert.equal(h.canvas.dataset.x,'7949012');finish(job('active',3));assert.equal(await pending,false);
 assert.equal(h.canvas.dataset.x,'7949012');assert.deepEqual(h.walkCalls(),['GET',exactStart,'GET']);
 h.ui.close();h.verify()
});

test('mock transport: generic no-route 404 is not no-job, does not revoke or grant movement',async()=>{
 const h=setup({motion:[foot(),foot()],walk:[Response.json({code:'not-open'},{status:404}),none()]});
 const c=await h.open();assert.ok(h.ui.active());assert.equal(c.start.disabled,true);assert.equal(h.manual.children[0].disabled,true);
 assert.match(c.status.textContent,/尚未确认/);assert.ok(await c.check.onclick());assert.equal(c.start.disabled,false);
 assert.deepEqual(h.walkCalls(),['GET','GET']);h.ui.close();h.verify()
});
test('mock transport: terminal job is historical, a newer signed motion read alone determines canvas position',async()=>{
 const h=setup({motion:[foot(15),foot(15),foot(20,{x:7948964})],walk:[job('completed',4)]});
 const c=await h.open();await flush();assert.match(c.status.textContent,/已完成/);
 assert.equal(h.canvas.dataset.x,'7948964');assert.equal(h.manual.children[0].disabled,false);
 assert.equal(c.start.disabled,false);assert.deepEqual(h.walkCalls(),['GET']);h.ui.close();h.verify()
});

test('mock transport: continuous walking needs confirmed foot and both independent walk grants',async()=>{
 for (const extra of [
  {pilotCapabilities:{walk:false,continuousWalk:true}},
  {pilotCapabilities:{continuousWalk:true}},
  {clockDomain:'different'},
  {state:'waiting',route:'apricot-city-v2/7/5',from:'A',to:'B'}
 ]){
  const h=setup({motion:[foot(15,extra),foot(15,extra)]});
  const c=await h.open();assert.equal(h.continuous.hidden,true);assert.equal(await c.start.onclick(),false);
  assert.deepEqual(h.walkCalls(),[]);h.ui.close();h.verify()
 }
});
test('mock transport: no command or job probe after the resumed motion read loses authority',async()=>{
 const h=setup({motion:[foot(),foot(),Response.json({ok:false},{status:503})],walk:[job('paused',1)]});
 const c=await h.open();assert.equal(c.resume.disabled,false);h.hide();await h.show();
 assert.equal(h.continuous.hidden,true);assert.equal(await c.resume.onclick(),false);
 assert.equal(h.canvas.dataset.x,undefined);assert.deepEqual(h.walkCalls(),['GET']);h.ui.close();h.verify()
});
test('mock transport: a stale cursor after tab suspension cannot roll back the last verified active job',async()=>{
 const h=setup({motion:[foot(),foot(),foot()],walk:[job('active',2),job('active',1)]});
 const c=await h.open();assert.equal(h.canvas.dataset.x,'7949024');
 h.hide();assert.equal(h.canvas.dataset.x,undefined);await h.show();
 assert.equal(h.canvas.dataset.x,'7949024');assert.equal(c.start.disabled,true);assert.equal(c.pause.disabled,true);
 assert.deepEqual(h.walkCalls(),['GET','GET']);h.ui.close();h.verify()
});

test('a stale position after a terminal job cannot replace the last verified foot',async()=>{
 const h=setup({motion:[foot(15),foot(15),foot(12)],walk:[job('completed',4)]});
 await h.open();await flush();
 assert.equal(h.canvas.dataset.x,undefined);
 assert.equal(h.manual.children[0].disabled,true);
 h.ui.close();h.verify()
});

test('terminal cursor rejects a partial catch-up and conflicting point until the actual head arrives',async()=>{
 for(const late of [foot(17),foot(19,{x:7949050})]){
  const h=setup({motion:[foot(),foot(),late,foot(19)],walk:[job('completed',4),job('completed',4)]});
  const c=await h.open();await flush();
  assert.equal(h.canvas.dataset.x,undefined);
  assert.equal(c.start.disabled,true);
  assert.equal(await h.manual.children[0].onclick(),false);
  await h.bus.children[2].onclick();await flush();
  assert.equal(h.canvas.dataset.x,'7949048');
  assert.equal(c.start.disabled,false);
  assert.equal(h.calls.every(call=>call.intent==='GET'),true);
  h.ui.close();h.verify()
 }
});
test('a terminal job cannot be reopened by an old reply at the same point',async()=>{
 const h=setup({motion:[foot(16),foot(16)],walk:[job('stopped',1),job('active',1)]});
 const c=await h.open();assert.equal(await c.check.onclick(),false);
 assert.equal(c.pause.disabled,true);assert.equal(c.stop.disabled,true);
 assert.equal(h.timers.size,0);h.ui.close();h.verify()
});

test('failed terminal recheck preserves the job floor across 503, stale GET and absent job',async()=>{
 const h=setup({motion:[foot(),foot(),new Response(null,{status:503}),foot(17),foot(19)],
  walk:[job('completed',4),none(),job('completed',4)]});
 const c=await h.open();await flush();
 assert.equal(h.continuous.hidden,true);
 for(const x of [undefined,'7949048']){
  await h.bus.children[2].onclick();await flush();
  assert.equal(h.canvas.dataset.x,x);assert.equal(h.manual.children[0].disabled,true)
 }
 assert.ok(await c.check.onclick());assert.equal(h.manual.children[0].disabled,false);
 assert.ok(h.calls.every(call=>call.intent==='GET'));h.ui.close();h.verify()
});
test('changing job ID cannot rewind the cursor or replace a confirmed point',async()=>{
 const h=setup({motion:[foot(),foot()],walk:[job('active',2),job('stopped',0,{jobId:'previous-job'}),
  job('stopped',2,{jobId:'previous-job',x:7949050})]});
 const c=await h.open();
 for(let i=0;i<2;i++){
  await h.tick();assert.equal(h.canvas.dataset.x,'7949024');
  assert.equal(c.start.disabled,true);assert.equal(h.manual.children[0].disabled,true)
 }
 h.ui.close();h.verify()
});
test('timed out START body is ignored even when JSON decoding eventually succeeds',async t=>{
 const h=setup({motion:[foot(),foot()],walk:[none(),()=>({status:200,json:()=>new Promise(r=>finish=r)}),job('active',1)]});
 let finish;const c=await h.open();c.direction.value='east';
 t.mock.timers.enable({apis:['setTimeout']});
 const pending=c.start.onclick();await flush();
 t.mock.timers.tick(10000);assert.equal(await pending,false);
 finish(await job('active',3).json());await flush();
 assert.equal(h.canvas.dataset.x,'7949012');assert.deepEqual(h.walkCalls(),['GET',exactStart,'GET']);
 h.ui.close();h.verify()
});
