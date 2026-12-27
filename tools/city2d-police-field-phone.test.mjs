import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {installWorld63Phone,normalizeMapPoliceDesk} from '../site/city2d-pocket.js';
const base={paused:false,atScene:false,revision:0};
const field={number:11,at:100,reason:'请求协助',stage:'assigned',city:62,x:7948180,y:8328836,dispatchAt:110};
const caller={at:100,reason:'请求协助',locationAttached:true};
const stages=[
 ['dispatch-assigned',{dispatchAt:110}],
 ['dispatch-departed',{dispatchAt:110,departedAt:120}],
 ['dispatch-arrived',{dispatchAt:110,departedAt:120,arrivedAt:130}],
 ['dispatch-completed',{dispatchAt:110,departedAt:120,arrivedAt:130,resolvedAt:140}],
 ['dispatch-interrupted',{dispatchAt:110,interruptedAt:115}],
 ['dispatch-interrupted',{dispatchAt:110,departedAt:120,interruptedAt:125}],
 ['dispatch-interrupted',{dispatchAt:110,departedAt:120,arrivedAt:130,interruptedAt:135}]
];
test('caller milestones require actual monotonic timestamps, and never project actor or coordinates',()=>{
 for(const [status,times] of stages){
  const call={...caller,status,...times,x:123,y:456,officer:'private'};
  assert.deepEqual(normalizeMapPoliceDesk({...base,call}).call,{...caller,status,...times});
  assert.equal(normalizeMapPoliceDesk({...base,call:{...call,locationAttached:false}}),null);
  assert.equal(normalizeMapPoliceDesk({...base,call:{...call,dispatchAt:99}}),null)
 }
 for(const call of [
  {...caller,status:'dispatch-assigned'},
  {...caller,status:'dispatch-departed',dispatchAt:110},
  {...caller,status:'dispatch-arrived',dispatchAt:110,departedAt:120,arrivedAt:119},
  {...caller,status:'dispatch-completed',dispatchAt:110,departedAt:120,arrivedAt:130},
  {...caller,status:'dispatch-completed',dispatchAt:110,departedAt:120,arrivedAt:130,resolvedAt:129},
  {...caller,status:'dispatch-interrupted',dispatchAt:110,arrivedAt:120,interruptedAt:130},
  {...caller,status:'dispatch-interrupted',dispatchAt:110,departedAt:120,interruptedAt:119},
  {...caller,status:'dispatch-assigned',dispatchAt:110,arrivedAt:120},
  {...caller,status:['dispatch-assigned'],dispatchAt:110}
 ])assert.equal(normalizeMapPoliceDesk({...base,call}),null);
 assert.equal(normalizeMapPoliceDesk({...base,call:{...caller,status:'review-completed',completedAt:101}}).call.status,'review-completed')
});
test('private field assignment validates identity number, city, exact point and all applicable timestamps',()=>{
 for(const assignment of [field,{...field,stage:'departed',departedAt:120},
  {...field,stage:'arrived',departedAt:120,arrivedAt:120}]){
  const result=normalizeMapPoliceDesk({...base,fieldAssignment:{...assignment,caller:'private',actor:'private'}});
  assert.deepEqual(result.fieldAssignment,assignment);assert.equal(result.queue,null)
 }
 for(const patch of [{number:0},{city:63},{city:'62'},{x:1.1},{y:Infinity},{dispatchAt:99},
  {stage:'departed'},{stage:'arrived',departedAt:120,arrivedAt:119},{stage:'assigned',departedAt:120},
  {stage:'completed',departedAt:120,arrivedAt:130}]){
  assert.equal(normalizeMapPoliceDesk({...base,fieldAssignment:{...field,...patch}}),null)
 }
});
class Element{
 constructor(){this.children=[];this.handlers={};this.open=false;this.hidden=false}
 setAttribute(n,v){this[n]=v}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children}
 addEventListener(n,fn){this.handlers[n]=fn}
 showModal(){this.open=true}
 close(){this.open=false;this.handlers.close?.()}
 emit(n){return this.handlers[n]?.({preventDefault(){}})}
}
const all=e=>[e,...e.children.flatMap(all)];
function setup(initial,{navigate=true}={}){
 const nodes=new Map();
 let feed=initial,actor='a',writes=[],navs=[],checks=0,unstable=false,confirmed=true,positionError=false;
 const link=new Element(),dialog=new Element();
 const beforeDoc=globalThis.document;
 globalThis.document={createElement:()=>new Element()};
 const api=installWorld63Phone({link,dialog,scope:()=>actor,
  button:(text,onclick)=>Object.assign(new Element(),{textContent:text,onclick}),
  refreshPosition:async()=>{checks++;if(unstable)actor='b';if(positionError)throw Error('position timeout');return confirmed},
  submit:async command=>{writes.push(command);return {me:true}},
  fetchDesk:async()=>feed,...(navigate?{navigateField:assignment=>navs.push(assignment)}:{})});
 const get=id=>all(dialog).find(e=>e.id===id);
 const find=text=>all(dialog).find(e=>typeof e.onclick==='function'&&e.textContent?.includes(text));
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await sleep(2)}assert.fail('UI not rendered')};
 const open=async()=>{link.emit('click');await until(()=>!get('world63PoliceReasons').children[0].disabled)};
 const refresh=async value=>{feed=value;await find('刷新接警记录').onclick()};
 return {dialog,api,get,find,open,refresh,writes,navs,checks:()=>checks,actor:id=>actor=id,
  unstable:()=>unstable=true,position:value=>confirmed=value,positionError:()=>positionError=true,cleanup:()=>{dialog.close();if(beforeDoc===undefined)delete globalThis.document;else globalThis.document=beforeDoc}}
}
test('explicit private dispatch and stage actions use only call number, never infer arrival or auto-navigate',async()=>{
 const mine={number:11,at:100,reason:'请求协助',mine:true};
 const other={number:12,at:101,reason:'财物纠纷'};
 const h=setup({...base,reviewQueue:[mine,other]});
 try{
  await h.open();assert.equal(h.writes.length,0);assert.equal(h.navs.length,0);
  assert.ok(h.find('完成来电初核 #11'));assert.ok(h.find('接手核实 #12'));assert.equal(h.find('派警并领取现场任务 #12'),undefined);
  const staleDispatch=h.find('派警并领取现场任务 #11');await staleDispatch.onclick();
  assert.deepEqual(h.writes,[{type:'legal',op:'dispatchCall',number:11}]);
  assert.equal(h.get('world63PoliceFieldAssignment'),undefined,'no local optimistic receipt');
  await h.refresh({...base,fieldAssignment:field});
  assert.ok(h.get('world63PoliceFieldAssignment'));assert.equal(h.find('派警并领取现场任务 #11'),undefined);
  assert.equal(h.find('确认已到达现场'),undefined);assert.equal(h.find('完成现场处置记录'),undefined);
  await staleDispatch.onclick();assert.equal(h.writes.length,1);
  const staleNav=h.find('导航至现场');await staleNav.onclick();assert.deepEqual(h.navs,[field]);assert.equal(h.writes.length,1);
  await h.find('确认已在室外').onclick();assert.equal(h.writes.at(-1).op,'departCall');
  assert.equal(h.find('确认已到达现场'),undefined,'submit reply alone cannot advance stage');
  const departed={...field,stage:'departed',departedAt:120};await h.refresh({...base,fieldAssignment:departed,reviewQueue:[mine]});
  assert.ok(h.find('完成来电初核 #11'));assert.equal(h.find('派警并领取现场任务 #11'),undefined);
  await staleNav.onclick();assert.equal(h.navs.length,1);
  await h.find('确认已到达现场').onclick();assert.equal(h.writes.at(-1).op,'arriveCall');
  const arrived={...departed,stage:'arrived',arrivedAt:130};await h.refresh({...base,fieldAssignment:arrived});
  await h.find('完成现场处置记录').onclick();assert.equal(h.writes.at(-1).op,'resolveCall');
  await h.find('中断现场任务').onclick();assert.equal(h.writes.at(-1).op,'releaseCall');
  assert.deepEqual(h.writes.map(c=>Object.keys(c)),h.writes.map(()=>['type','op','number']));
  assert.equal(h.checks(),4,'explicit release does not request a fresh position');
  await h.refresh({...base,call:{...caller,status:'dispatch-completed',dispatchAt:110,departedAt:120,arrivedAt:130,resolvedAt:140}});
  assert.equal(h.get('world63PoliceFieldAssignment'),undefined);
  assert.match(h.get('world63PoliceReceipt').textContent,/不等于认定违法、立案或罚款/);
  assert.doesNotMatch(h.get('world63PoliceReceipt').textContent,/7948180|8328836/)
 }finally{h.cleanup()}
});
test('scope replacement and paused state reject detached old field buttons and navigation',async()=>{
 const h=setup({...base,fieldAssignment:field});
 try{
  await h.open();const depart=h.find('确认已在室外'),nav=h.find('导航至现场');
  h.unstable();await depart.onclick();assert.equal(h.checks(),1);assert.equal(h.writes.length,0);
  await nav.onclick();assert.equal(h.navs.length,0);h.api();assert.equal(h.dialog.open,false);
  h.actor('a');await h.open();
  await h.refresh({...base,paused:true,fieldAssignment:field});
  assert.ok(h.find('确认已在室外').disabled);assert.ok(h.find('导航至现场').disabled);
  await h.find('确认已在室外').onclick();await h.find('导航至现场').onclick();
  assert.equal(h.writes.length,0);assert.equal(h.navs.length,0)
 }finally{h.cleanup()}
});
test('optional navigation does not change older consumers; no assignment hides private field controls',async()=>{
 const h=setup({...base,fieldAssignment:field},{navigate:false});
 try{await h.open();assert.equal(h.find('导航至现场'),undefined);assert.ok(h.find('确认已在室外'));
  await h.refresh({...base,call:{...caller,status:'dispatch-assigned',dispatchAt:110}});
  assert.equal(h.get('world63PoliceFieldAssignment'),undefined);assert.match(h.get('world63PoliceReceipt').textContent,/已派警，尚未确认出发/)
 }finally{h.cleanup()}
});

test('unconfirmed positions never submit the three desk operations',async()=>{
 const mine={number:11,at:100,reason:'请求协助',mine:true};
 const other={number:12,at:101,reason:'财物纠纷'};
 const h=setup({...base,reviewQueue:[mine,other]});
 try{
  await h.open();h.position(false);
  for(const label of ['接手核实 #12','完成来电初核 #11','派警并领取现场任务 #11']){
   await h.find(label).onclick();
   assert.equal(h.writes.length,0,label+' must wait for positive presence');
   assert.match(h.get('world63PoliceStatus').textContent,/位置.*未提交/);
  }
  assert.equal(h.checks(),3);
  h.position(true);await h.find('派警并领取现场任务 #11').onclick();
  assert.deepEqual(h.writes,[{type:'legal',op:'dispatchCall',number:11}]);
 }finally{h.cleanup()}
});

test('unconfirmed field position blocks stage changes but not ordinary calls or explicit release',async()=>{
 const h=setup({...base,fieldAssignment:field});
 try{
  await h.open();h.position(false);
  await h.find('确认已在室外').onclick();
  assert.equal(h.writes.length,0);
  const departed={...field,stage:'departed',departedAt:120};
  await h.refresh({...base,fieldAssignment:departed});
  h.position(undefined);await h.find('确认已到达现场').onclick();
  assert.equal(h.writes.length,0,'unknown acknowledgment cannot be used for arrival');
  const arrived={...departed,stage:'arrived',arrivedAt:130};
  await h.refresh({...base,fieldAssignment:arrived});
  h.position(false);await h.find('完成现场处置记录').onclick();
  assert.equal(h.writes.length,0);
  await h.find('中断现场任务').onclick();
  const call=h.get('world63PoliceReasons').children[2];
  await call.onclick();
  assert.deepEqual(h.writes,[{type:'legal',op:'releaseCall',number:11},{type:'legal',op:'call',kind:'help'}]);
  h.positionError();await h.find('完成现场处置记录').onclick();
  assert.equal(h.writes.length,2);
  assert.match(h.get('world63PoliceStatus').textContent,/位置.*未提交/);
 }finally{h.cleanup()}
});

test('explicit handover still works if position refresh would throw, for the current character only',async()=>{
 const h=setup({...base,fieldAssignment:field});
 try{
  await h.open();
  const handover=h.find('中断现场任务');
  h.actor('replacement');await handover.onclick();
  assert.equal(h.writes.length,0,'a detached button is not authority for another character');
  h.actor('a');h.positionError();
  await Promise.all([handover.onclick(),handover.onclick()]);
  assert.deepEqual(h.writes,[{type:'legal',op:'releaseCall',number:11}]);
  assert.equal(h.checks(),0,'an explicit release does not need to start a location request');
  await h.refresh({...base,paused:true,fieldAssignment:field});
  await h.find('中断现场任务').onclick();
  assert.equal(h.writes.length,1,'paused world still blocks writes')
 }finally{h.cleanup()}
});
