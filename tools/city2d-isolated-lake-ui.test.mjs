import test from 'node:test';
import assert from 'node:assert/strict';
import {coreI,coreJ,streetTop} from '../site/city2d-grid.js';
import {width} from '../site/city2d-region.js';
import {installIsolatedLakeUI,isolatedLakePath,serializeIsolatedAdmission} from '../site/city2d-isolated-lake-ui.js';
class E extends EventTarget{
 children=[];style={};dataset={};open=false;
 setAttribute(){} append(...els){this.children.push(...els)}
 showModal(){this.open=true} close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
const identity='d'.repeat(64),domain='isolated-motion-v1';
const baseX=(coreI+1)*width+634,baseY=streetTop(coreJ+1)+343;
const sample={ok:true,x:baseX,y:baseY,sequence:11,zone:'dry',condition:{health:{value:6,max:100},shield:{value:4,max:30},swimTrained:false},running:false,assisting:false};
const r=(s=sample,status=200)=>Response.json({...s,worldDomain:domain,pilotScope:identity,...(s.worldDomain?{worldDomain:s.worldDomain}:{}),...(s.pilotScope?{pilotScope:s.pilotScope}:{})},{status});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(...responses){
 const d=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new E(),hidden:false});
 d.createElement=()=>Object.assign(new E(),{ownerDocument:d});const host=d.createElement();
 let scope='a'.repeat(64),canEnter=true,schedule=null,painted=null;
 const calls=[];
 const ui=installIsolatedLakeUI({host,scope:()=>scope,canEnter:()=>canEnter,paint:(_canvas,s)=>{painted=s},
  schedule:fn=>{schedule=fn;return 1},cancel:()=>{schedule=null},
  request:async(url,o)=>{
   assert.equal(url,isolatedLakePath);assert.equal(o.credentials,'same-origin');assert.equal(o.headers['X-Xile-Map-Mode'],'national-63');
   if(o.method==='POST')assert.equal(o.headers['X-Xile-Pilot-Scope'],identity);
   calls.push(o.body?JSON.parse(o.body):o.method);
   const reply=responses.shift();assert.ok(reply,'unexpected HTTP request');return typeof reply==='function'?reply():reply
  }});
 const [entry]=host.children,[dialog]=d.body.children;
 const [title,note,canvas,position,origin,stats,message,motion,help,stop,check,close]=dialog.children;
 const [health,hpBar,shield,shieldBar,stamina,training]=stats.children;
 const [west,north,south,east,hold]=motion.children;
 return {d,ui,entry,dialog,canvas,origin,health,hpBar,shield,shieldBar,stamina,training,message,west,east,hold,help,stop,check,close,calls,
 painted:()=>painted,timer:()=>schedule,change:()=>{scope='b'.repeat(64)},busyMap:()=>{canEnter=false}}
}
for(const response of [Response.json({code:'outside-park'},{status:409}),Response.json({},{status:401}),
 Response.json({},{status:503}),Response.json(sample),r({...sample,pilotScope:'bad'}),r({...sample,x:baseX+width})]){
 test('no lake entrance without actual authorized region '+response.status+' '+String(response.headers.get('content-type')),async()=>{
  const h=setup(response);h.ui.refresh();await tick();assert.ok(h.entry.hidden);assert.equal(await h.entry.onclick(),false);
  assert.equal(h.ui.active(),false);assert.deepEqual(h.calls,['GET'])
 })
}
test('202 is not movement: read actual shallow and deep coordinates, values, reject dry help, and server-confirmed rescue',async()=>{
 const wet={...sample,x:baseX-2,zone:'shore',sequence:12,running:true},deep={...wet,x:baseX-75,zone:'deep',sequence:13};
 const saving={...deep,sequence:14,assisting:true,condition:{...sample.condition,health:{value:1,max:100},shield:{value:0,max:30},waterRescue:'assisted-return'}};
 const dry={...sample,x:baseX+5,sequence:15,reason:'ashore'};
 let finish;
 const h=setup(r(),r(),()=>new Promise(resolve=>finish=resolve),r(wet),r(deep),r({ok:true,running:true,sequence:13},202),r(saving),r(dry));
 h.ui.refresh();await tick();assert.ok(await h.entry.onclick());assert.equal(h.canvas.dataset.x,String(baseX));
 assert.equal(h.hpBar.value,6);assert.equal(h.shieldBar.value,4);assert.match(h.stamina.textContent,/尚未提供/);
 assert.match(h.training.textContent,/未核实/);assert.equal(h.help.onclick(),false);
 const entering=h.east.onclick();assert.equal(h.east.onclick(),false);assert.equal(h.canvas.dataset.x,String(baseX));
 finish(r({ok:true,running:true,sequence:11},202));assert.ok(await entering);assert.equal(h.canvas.dataset.state,'shore');
 h.timer()();await tick();assert.equal(h.canvas.dataset.state,'deep');assert.ok(await h.help.onclick());
 assert.equal(h.hpBar.value,1);assert.equal(h.shieldBar.value,0);assert.ok(h.help.disabled&&h.east.disabled);
 h.timer()();await tick();assert.equal(h.canvas.dataset.state,'dry');assert.match(h.message.textContent,/已经返岸/);
 const n=h.calls.length;h.close.onclick();assert.equal(h.calls.length,n);assert.equal(h.canvas.dataset.x,undefined)
});
test('stale-control denial triggers exactly one scoped GET, never replay; missing authoritative values never filled',async()=>{
 const h=setup(r(),r(),Response.json({code:'stale-control'},{status:409}),r({...sample,sequence:12,condition:{health:null,shield:null,swimTrained:false}}));
 h.ui.refresh();await tick();await h.entry.onclick();assert.equal(await h.east.onclick(),false);
 assert.match(h.message.textContent,/未获确认/);assert.ok(h.hpBar.hidden&&h.shieldBar.hidden);
 assert.deepEqual(h.calls,['GET','GET',{op:'steer',direction:'east',sequence:11},'GET']);h.close.onclick()
});
test('paired visibility and BFCache cancel stale request, no disconnect or reissued movement',async()=>{
 let finish;const wet={...sample,zone:'deep',running:true,sequence:12};
 const h=setup(r(),r(),()=>new Promise(resolve=>finish=resolve),r(wet));
 h.ui.refresh();await tick();await h.entry.onclick();const old=h.east.onclick();
 h.d.hidden=true;h.d.dispatchEvent(new Event('visibilitychange'));h.d.defaultView.dispatchEvent(new Event('pagehide'));
 assert.equal(h.canvas.dataset.x,undefined);assert.equal(h.timer(),null);
 h.d.hidden=false;h.d.defaultView.dispatchEvent(new Event('pageshow'));h.d.dispatchEvent(new Event('visibilitychange'));
 await tick();assert.equal(h.canvas.dataset.state,'deep');finish(r({ok:true,running:true,sequence:11},202));await old;
 assert.equal(h.canvas.dataset.state,'deep');assert.deepEqual(h.calls,['GET','GET',{op:'steer',direction:'east',sequence:11},'GET']);
 h.close.onclick()
});
test('isolated session scope change or ordinary map occupation blocks entry and actions',async()=>{
 const h=setup(r(),r({...sample,pilotScope:'e'.repeat(64)}));
 h.ui.refresh();await tick();assert.equal(await h.entry.onclick(),false);assert.ok(h.entry.hidden);
 const k=setup(r());k.ui.refresh();await tick();k.busyMap();assert.equal(await k.entry.onclick(),false)
});

test('two read-only entry probes share one regional admission slot; commands are never silently queued',async()=>{
 let first;
 const seen=[],q=serializeIsolatedAdmission((url,opts)=>{
  seen.push([url,opts.method]);if(url==='bus')return new Promise(r=>first=r);
  return Promise.resolve('ok')
 });
 const a=q('bus',{method:'GET',headers:{}}),abort=new AbortController();
 const b=q('lake',{method:'GET',headers:{},signal:abort.signal});await tick();
 assert.deepEqual(seen,[['bus','GET']]);abort.abort();
 // Already scoped explicit input remains an immediate call, not a queued
 // operation that could execute later on a stale world pose.
 assert.equal(await q('explicit',{method:'POST',headers:{'X-Xile-Pilot-Scope':identity}}),'ok');
 first('ok');await a;await assert.rejects(b,/canceled/);
 assert.deepEqual(seen,[['bus','GET'],['explicit','POST']]);
 assert.equal(await q('lake',{method:'GET',headers:{}}),'ok')
});

test('confirmed stopped assistance permits only explicit resume rescue, never automatic replay',async()=>{
 const stalled={...sample,x:baseX-75,zone:'deep',sequence:12,assisting:true,running:false,reason:'unconfirmed'};
 const resumed={...stalled,running:true,sequence:13};
 const h=setup(r(stalled),r(stalled),r({ok:true,running:true,sequence:12},202),r(resumed));
 h.ui.refresh();await tick();assert.ok(await h.entry.onclick());
 assert.equal(h.help.disabled,false);assert.match(h.help.textContent,/继续/);assert.equal(h.east.disabled,true);
 assert.deepEqual(h.calls,['GET','GET']);
 assert.ok(await h.help.onclick());assert.equal(h.help.disabled,true);
 assert.deepEqual(h.calls,['GET','GET',{op:'help',sequence:12},'GET']);h.close.onclick();
});

test('only a signed bounded dry park approach can expose the adjacent entry direction',async()=>{
 const x=(coreI+1)*width-4,y=streetTop(coreJ+1)+343;
 const approach={...sample,x,y,zone:'dry',approach:{direction:'east',distance:4}};
 const inside={...sample,x:x+4,y,sequence:12,zone:'dry'};
 const h=setup(r(approach),r(approach),r({ok:true,running:true,sequence:11},202),r(inside));
 h.ui.refresh();await tick();assert.ok(await h.entry.onclick());assert.match(h.message.textContent,/尚未进入水域/);
 assert.ok(h.west.disabled&&h.help.disabled);assert.equal(await h.west.onclick(),false);
 assert.ok(await h.east.onclick());assert.equal(h.canvas.dataset.x,String(x+4));assert.equal(h.canvas.dataset.state,'dry');h.close.onclick();
 for(const wrong of [{...approach,approach:{direction:'west',distance:4}},{...approach,approach:{direction:'east',distance:13}},{...approach,zone:'shore'}]){
  const bad=setup(r(wrong));bad.ui.refresh();await tick();assert.equal(bad.entry.hidden,true);
 }
});

// The reason describes the prior server operation. It is not alone proof of
// the current position after reconnect or another scene owner progresses it.
test('only a current signed dry, stopped, unassisted frame can confirm ashore',async()=>{
 const deep={...sample,x:baseX-75,zone:'deep',sequence:12,reason:'ashore'};
 const shore={...sample,x:baseX-2,zone:'shore',sequence:13,reason:'ashore'};
 const moving={...sample,sequence:14,reason:'ashore',running:true};
 const assisting={...sample,sequence:15,reason:'ashore',assisting:true};
 const rescueMarker={...sample,sequence:16,reason:'ashore',condition:{...sample.condition,waterRescue:'assisted-return'}};
 for(const frame of [deep,shore,moving,assisting,rescueMarker]){
  const h=setup(r(frame),r(frame));h.ui.refresh();await tick();assert.ok(await h.entry.onclick());
  assert.equal(h.canvas.dataset.state,frame.zone);
  assert.doesNotMatch(h.message.textContent,/服务器确认已经返岸/,'stale reason must not contradict the current authoritative frame');
  if(!frame.assisting&&frame.condition.waterRescue!=='assisted-return')assert.match(h.message.textContent,/尚未确认本次返岸完成/);
  assert.equal(!!h.help.disabled,frame.zone==='dry'||frame.assisting&&frame.running);
  assert.deepEqual(h.calls,['GET','GET']);h.close.onclick();assert.deepEqual(h.calls,['GET','GET']);
 }
 const dry={...sample,sequence:17,reason:'ashore'};
 const h=setup(r(dry),r(dry));h.ui.refresh();await tick();assert.ok(await h.entry.onclick());
 assert.match(h.message.textContent,/服务器确认已经返岸/);assert.equal(h.canvas.dataset.state,'dry');
 h.close.onclick();assert.deepEqual(h.calls,['GET','GET']);
});

const shoreReceipt={kind:'QA_SHORE_START_NOT_BIRTH_NOT_TRAVEL',x:baseX,y:baseY,receipt:'qa-shore-start:12345678-1234-4abc-8123-123456789abc'};
test('scoped GET preserves verified QA origin apart from current foot, never equates it with completed travel or birth',async()=>{
 const s={...sample,x:baseX+9,scenarioOrigin:shoreReceipt},h=setup(r(),r(s),r({...s,x:baseX+12,sequence:14}));
 h.ui.refresh();await tick();assert.ok(await h.entry.onclick());assert.equal(h.origin.hidden,false);
 assert.match(h.origin.textContent,new RegExp('湖岸 '+baseX+', '+baseY));assert.match(h.origin.textContent,/不是角色出生点，也不是步行或乘车抵达记录/);
 assert.equal(h.canvas.dataset.x,String(baseX+9));assert.ok(!h.origin.textContent.includes(shoreReceipt.receipt));
 await h.check.onclick();assert.equal(h.canvas.dataset.x,String(baseX+12));assert.ok(h.origin.textContent.includes(String(baseX)));
 h.close.onclick();assert.equal(h.origin.textContent,'');assert.ok(h.origin.hidden);
});
test('matching admission or acknowledgement alone is not proof; unknown kind, missing/malformed receipt, and invalid foot never claim an origin',async()=>{
 const stamped={...sample,scenarioOrigin:shoreReceipt};
 const h=setup(r(stamped),r(),r({...stamped},202),r());h.ui.refresh();await tick();await h.entry.onclick();
 assert.ok(h.origin.hidden);assert.ok(await h.east.onclick());assert.ok(h.origin.hidden);assert.equal(h.origin.textContent,'');h.close.onclick();
 for(const partial of [{kind:'birth'},{receipt:null},{receipt:'qa-shore-start:placeholder'},{x:null},{y:baseY+10*width}]){
  const x=setup(r(),r({...sample,scenarioOrigin:{...shoreReceipt,...partial}}));x.ui.refresh();await tick();
  assert.ok(await x.entry.onclick());assert.equal(x.origin.textContent,'');assert.ok(x.origin.hidden);x.close.onclick();
 }
});
test('background clears provenance and foreground requires a new matching reply; late previous-role response cannot redisplay',async()=>{
 const stamped={...sample,scenarioOrigin:shoreReceipt};let finish;
 const h=setup(r(),r(stamped),r(),()=>new Promise(resolve=>finish=resolve),r({...sample,pilotScope:'b'.repeat(64)}));
 h.ui.refresh();await tick();await h.entry.onclick();assert.ok(!h.origin.hidden);
 h.d.hidden=true;h.d.dispatchEvent(new Event('visibilitychange'));assert.ok(h.origin.hidden);
 h.d.hidden=false;h.d.dispatchEvent(new Event('visibilitychange'));await tick();assert.ok(h.origin.hidden);
 const pending=h.check.onclick();h.change();h.ui.refresh();finish(r(stamped));await pending;await tick();
 assert.ok(h.origin.hidden);assert.equal(h.origin.textContent,'');assert.ok(!h.dialog.open);
});
test('new pilot scope in fresh GET clears the visible origin and revokes old controls',async()=>{
 const stamped={...sample,scenarioOrigin:shoreReceipt},h=setup(r(),r(stamped),r({...stamped,pilotScope:'e'.repeat(64)}));
 h.ui.refresh();await tick();await h.entry.onclick();assert.ok(!h.origin.hidden);await h.check.onclick();
 assert.ok(h.origin.hidden);assert.ok(!h.dialog.open);assert.ok(h.entry.hidden);
});
