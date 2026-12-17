import assert from 'node:assert/strict';
import test from 'node:test';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {observeCase} from '../development/society/statutes.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {hash} from '../development/society/worker.mjs';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';
import {installWorld63Phone,normalizeMapPoliceDesk} from '../site/city2d-pocket.js';
import {neighborhood} from '../site/city2d-online.js';

const origin='https://map-handle-fixture.invalid',path='/api/world/world63/society',at=1762000000000;
const viewer='fixture-ordinary',other='fixture-other';
const nearby={room:'street',x:1100,y:1200,alias:'fixture-other-fictional-alias'};
const place={room:'street',x:1140,y:1200,alias:'fixture-private-alias'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function fixture(){
 const tokens={[viewer]:'fixture-ordinary-session',[other]:'fixture-other-session'};
 const keys=new Map(await Promise.all(Object.entries(tokens).map(async([who,token])=>[await hash(token),who])));
 const state=create(at);
 state.people[viewer]={...newBlankPlayer(),cid:'fictional-role-ordinary',generation:2};
 state.people[other]={...newBlankPlayer(),cid:'fictional-role-other',generation:1};
 const exhibit='这个虚构目击叙述不应显示在随身手机';
 const actionable=observeCase(state,other,nearby,'theft',exhibit);
 const own=observeCase(state,viewer,place,'theft','本人的游戏事件不应列为报案');
 const far=observeCase(state,other,{...nearby,x:5000},'theft','不可读的远处场景');
 const unsupported=observeCase(state,other,nearby,'redLight','非本轮类别的现场');
 const disabled=observeCase(state,other,nearby,'discrimination','未有生效规则的言语事件');
 const positions=new Map([[viewer,place],[other,{...nearby,x:5000}]]),receipts=new Map();
 let saved=state,version=10;
 const single=fn=>({bind(...args){return {first:async()=>fn(...args),all:async()=>({results:fn(...args)})}}});
 const app=world63CutoverRouter(world63OwnerEntry({}));
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_OWNER_UID:'another-fixture-admin',
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:at,motionMs:3210,paused:false,rate:1.5,protocol:dualPhaseV1,revision:4})},
  XILE_DB:{
   batch(){assert.fail('the read path cannot create a call, case, presence or balance write')},
   prepare(sql){
    assert.match(sql,/^\s*(?:SELECT|WITH)\b/);
    if(sql.includes('FROM sessions s JOIN users'))return single(digest=>{
     const user_id=keys.get(digest);return user_id?{user_id}:null
    });
    if(sql.includes('u.id AS uid, b.deposit, b.frozen, w.version'))return single(uid=>({
     uid,deposit:null,frozen:null,version,processed_ms:at,law_revision:0
    }));
    if(sql.includes('FROM society_world UNION ALL SELECT revision'))return {all:async()=>({
     results:[{version,body:JSON.stringify(saved)}]
    })};
    if(sql.includes('SELECT room,x,y,alias FROM society_presence'))return single(who=>positions.get(who)??null);
    if(sql.includes('WITH player(body) AS'))return single(who=>state.people[who]?{
     kind:'object',generation_type:'integer',generation:state.people[who].generation
    }:null);
    if(sql.includes('SELECT r.command FROM society_receipts r'))return single((who,id)=>{
     const command=receipts.get(who+id);return command?{command:JSON.stringify(command)}:null
    });
    if(sql.includes('SELECT delta,world_ms FROM society_receipts'))return single(()=>[]);
    if(sql.includes('command,world_ms FROM society_receipts'))return {first:async()=>({
     request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:at-1000
    })};
    assert.fail('unexpected read: '+sql)
   }
  }};
 const get=(who,feed='')=>{
  const headers={'X-Xile-Map-Mode':'national-63'};
  if(tokens[who])headers.Cookie='__Host-xile_session='+tokens[who];
  return app.fetch(new Request(origin+path+feed,{headers}),env);
 };
 return {get, async desk(who){
  const result=await get(who,'?feed=police');
  assert.equal(result.headers.get('Cache-Control'),'private, no-store');
  return result.ok?await result.json():null
 },async scope(who){const r=await get(who);return r.ok?(await r.json()).visualReturnScope??null:null},
  actionable,own,far,unsupported,disabled,exhibit,
  preparedReceipt(who,command){
   saved={...state,legalEvents:state.legalEvents.map(e=>e.number===actionable?{...e,reported:'fixture-saved'}:e)};version++;
   if(who&&command)receipts.set(who+command.request,command);
  },
  async receipt(who,id){const result=await get(who,'?feed=own-scene-report-receipt&request='+encodeURIComponent(id));
   return result.ok?await result.json():null},
  leaveScene(who){positions.delete(who)}
 };
}

function handset(t,fixture,{actor,scope,check,submit}){
 const ids=new Map();
 class Node{
  constructor(){this.children=[];this.listeners={};this.open=false}
  setAttribute(k,v){this[k]=v;if(k==='id')ids.set(v,this)}
  append(...args){this.children.push(...args)}
  replaceChildren(...args){this.children=args}
  addEventListener(k,handler){this.listeners[k]=handler}
  showModal(){this.open=true}
  close(){this.open=false;this.listeners.close?.()}
 }
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,writable:true,value:{createElement:()=>new Node(),getElementById:id=>ids.get(id)??null,hidden:false,addEventListener(){}}});
 t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document});
 const dialog=new Node(),link=new Node();
 const button=(text,onclick)=>Object.assign(new Node(),{textContent:text,onclick});
 const reconcile=installWorld63Phone({dialog,link,button,scope,refreshPosition:check,submit,
  fetchDesk:()=>fixture.desk(actor()),fetchReportReceipt:key=>fixture.receipt(actor(),key)});
 const text=node=>node?[node.textContent??'',...node.children.map(text)].join(' '):'';
 const buttons=(node,acc=[])=>{if(node?.onclick)acc.push(node);for(const item of node?.children??[])buttons(item,acc);return acc};
 return {dialog,reconcile,open(){link.listeners.click({preventDefault(){}})},scene:()=>ids.get('world63PoliceReports'),
  text:()=>text(ids.get('world63PoliceReports')),reportButtons:()=>buttons(ids.get('world63PoliceReports')),
  status:()=>ids.get('world63PoliceStatus').textContent,
  refresh:()=>buttons(dialog).find(el=>el.textContent==='刷新接警记录')};
}
async function waitFor(f){
 for(let i=0;i<60;i++){if(f())return;await tick()}
 assert.fail('map phone read did not settle')
}

test('the official ordinary role can open and submit a nearby existing non-violent game report without exposing raw scene data',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const f=await fixture(),scope=await f.scope(viewer);
 assert.match(scope,/^[0-9a-f]{64}$/);
 const raw=await f.desk(viewer);
 assert.ok(raw.reports.some(r=>r.number===f.actionable));
 assert.ok(raw.reports.some(r=>r.number===f.unsupported));
 assert.ok(!raw.reports.some(r=>r.number===f.own||r.number===f.far));
 const read=normalizeMapPoliceDesk(raw);
 assert.deepEqual(read.reports,[
  {number:f.actionable,label:'财物事件',canReport:true,reported:false,returned:false},
  {number:f.disabled,label:'言语事件',canReport:false,reported:false,returned:false}
 ]);
 assert.doesNotMatch(JSON.stringify(read.reports),/fixture-private|1100|1200|虚构目击叙述/);
 const commands=[];let checks=0;
 const phone=handset(t,f,{actor:()=>viewer,scope:()=>scope,check:async()=>{checks++;return true},submit:async command=>{
  commands.push(command);f.preparedReceipt();return {me:{history:[]}}
 }});
 phone.open();await waitFor(()=>phone.reportButtons().length===1);
 assert.equal(commands.length,0);assert.equal(checks,0,'opening/reading does not write or change presence');
 assert.deepEqual(phone.reportButtons().map(b=>b.textContent),['报案 #'+f.actionable]);
 assert.doesNotMatch(phone.text(),/虚构目击叙述|不可读的远处场景|本人的游戏事件/);
 await phone.reportButtons()[0].onclick();
 assert.equal(checks,1);
 assert.equal(commands.length,1);
 assert.deepEqual(commands.map(({type,op,number})=>({type,op,number})),[{type:'legal',op:'report',number:f.actionable}]);
 assert.match(commands[0].request,/^[0-9a-f-]{36}$/);
 assert.match(phone.text(),/财物事件 .*已受理/);
 assert.equal(phone.reportButtons().length,0);
});

test('unregistered/absent views never show report actions and old controls cannot report after switching game role',async t=>{
 const f=await fixture(),a=await f.scope(viewer),b=await f.scope(other);
 const signedOut=await f.get(null,'?feed=police');assert.equal(signedOut.status,401);
 assert.equal((await f.desk(other)).reports.some(row=>row.number===f.actionable),false);
 let actor=null,actions=0,swapOnPosition=false;
 const ui=handset(t,f,{actor:()=>actor,scope:()=>actor===viewer?a:actor===other?b:null,
  check:async()=>{if(swapOnPosition)actor=other},submit:async()=>{actions++;return null}});
 ui.open();await waitFor(()=>ui.status().includes('登录'));assert.ok(ui.scene().hidden);assert.equal(ui.reportButtons().length,0);ui.dialog.close();
 actor=viewer;
 ui.open();await waitFor(()=>ui.reportButtons().length===1);
 const old=ui.reportButtons()[0];swapOnPosition=true;await old.onclick();
 assert.equal(actions,0,'the prior actor can no longer emit the selected report');
 ui.reconcile();assert.ok(ui.scene().hidden);assert.equal(ui.reportButtons().length,0);
 actor=viewer;f.leaveScene(viewer);ui.open();await waitFor(()=>ui.status().includes('暂无你的接警'));
 assert.ok(ui.scene().hidden);assert.equal(ui.reportButtons().length,0);
});

test('an acknowledged old position after the same role moves never submits; the report can be refreshed and restored',async t=>{
 const f=await fixture(),scope=await f.scope(viewer),commands=[];
 let local={...place,vehicle:false},moveDuringRead=true,ack;
 const bindings={fetch:(url,options)=>{
  assert.equal(url,'/api/world/society/presence');assert.equal(options.method,'POST');
  assert.deepEqual(JSON.parse(options.body),local);
  const response=()=>Response.json({alias:'fixture-game-presence',nearby:[]});
  if(!moveDuringRead)return Promise.resolve(response());
  return new Promise(resolve=>{ack=()=>resolve(response())})
 },addEventListener(){},setInterval(){return 1}};
 const old=Object.fromEntries(Object.keys(bindings).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{for(const [key,property] of Object.entries(old)){if(property)Object.defineProperty(globalThis,key,property);else delete globalThis[key]}});
 for(const [key,value] of Object.entries(bindings))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 let hub;
 const ui=handset(t,f,{actor:()=>viewer,scope:()=>scope,check:()=>hub.refresh(),
  submit:async command=>{commands.push(command);f.preparedReceipt();return {me:{history:[]}}}});
 hub=neighborhood(()=>({...local}),()=>true);
 ui.open();await waitFor(()=>ui.reportButtons().length===1);
 const original=ui.reportButtons()[0],pending=original.onclick();
 assert.equal(typeof ack,'function');
 local={...local,x:local.x+1000}; // Same identity and street, but no longer at the acknowledged point.
 ack();await pending;
 assert.deepEqual(commands,[],'no report can use the previously synchronized point');
 assert.ok(ui.scene().hidden);assert.equal(ui.reportButtons().length,0);
 assert.match(ui.status(),/没有提交报案/);
 assert.equal(ui.refresh().disabled,false);
 // Return to the verified scene and use the surviving refresh control.
 local={...place,vehicle:false};moveDuringRead=false;
 await ui.refresh().onclick();assert.equal(ui.reportButtons().length,1);
 await ui.reportButtons()[0].onclick();
 assert.equal(commands.length,1);
 assert.deepEqual(commands.map(({type,op,number})=>({type,op,number})),[{type:'legal',op:'report',number:f.actionable}]);
 assert.match(commands[0].request,/^[0-9a-f-]{36}$/);
 assert.equal(ui.reportButtons().length,0);assert.match(ui.text(),/已受理/);
});

const priorHiddenRequest='d3a67004-31e0-4097-a429-39d84fb47ed2';

test('lost map-phone response recovers the privately committed report without sending it twice or disclosing the reporter',async t=>{
 const f=await fixture(),scope=await f.scope(viewer),commands=[];
 const ui=handset(t,f,{actor:()=>viewer,scope:()=>scope,check:async()=>true,submit:async command=>{
  commands.push(command);f.preparedReceipt(viewer,{...command,request:command.request??priorHiddenRequest});
  throw Error('response was lost after the fixture recorded the receipt')
 }});
 ui.open();await waitFor(()=>ui.reportButtons().length===1);
 await ui.reportButtons()[0].onclick();
 assert.match(ui.status(),/本人报案 #1 已受理/);assert.equal(commands.length,1);
 assert.equal(ui.reportButtons().length,0);
 await ui.refresh().onclick();assert.equal(commands.length,1);assert.match(ui.status(),/本人报案 #1 已受理/);
 const request=commands[0].request;
 const a=await f.receipt(viewer,request);assert.equal(a.status,'recorded');assert.equal(a.actorScope,scope);
 assert.equal(a.number,f.actionable);assert.deepEqual(Object.keys(a).sort(),['access','actorScope','number','request','source','status']);
 const b=await f.receipt(other,request);assert.equal(b.status,'not-recorded');assert.equal(b.number,undefined);
 assert.equal(await f.receipt(null,request),null);
});

test('public acceptance by another game character is not presented as the viewer’s own receipt',async t=>{
 const f=await fixture(),scope=await f.scope(viewer),commands=[];
 const ui=handset(t,f,{actor:()=>viewer,scope:()=>scope,check:async()=>true,submit:async command=>{
  commands.push(command);f.preparedReceipt(other,{...command,request:command.request??priorHiddenRequest});
  throw Error('another report was committed while the connection was lost')
 }});
 ui.open();await waitFor(()=>ui.reportButtons().length===1);
 await ui.reportButtons()[0].onclick();
 assert.match(ui.status(),/该事件已受理；尚未查到本人提交回执/);
 assert.doesNotMatch(ui.status(),/本人报案|fixture-other/);
 assert.equal(ui.reportButtons().length,0);
 await ui.refresh().onclick();assert.equal(commands.length,1);
});

test('the real map connector sends the handset’s exact report request ID across an explicit retry',async t=>{
 const f=await fixture(),posts=[],nodes=new Map();
 class Element extends EventTarget {
  constructor(){super();this.children=[];this.open=false;this.hidden=true}
  append(el){this.children.push(el)}
  querySelector(key){return key.startsWith('[')||key.startsWith('.')?null:(this[key]??=new Element())}
  getContext(){return {}}
 }
 const element=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
 const documentFake={hidden:false,body:{hasAttribute:k=>k==='data-world63-owner-play'},
  querySelector:element,getElementById:element,createElement:()=>new Element(),addEventListener(){}};
 const binding={document:documentFake,window:new EventTarget(),setInterval:()=>1,sessionStorage:{getItem:()=>null},
  fetch:async(url,options)=>{
   assert.ok(url.startsWith('/api/world/society'));
   if(options.method==='POST'){
    posts.push(JSON.parse(options.body));
    if(posts.length===1)throw Error('response unavailable');
   }
   return f.get(viewer)
  }};
 const old=Object.fromEntries(Object.keys(binding).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{for(const [key,property] of Object.entries(old)){if(property)Object.defineProperty(globalThis,key,property);else delete globalThis[key]}});
 for(const [key,value] of Object.entries(binding))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 let observed;const ready=new Promise(resolve=>{observed=resolve});
 const {connect}=await import('../site/city2d-society.js');
 const nothing=()=>{},map=connect(nothing,nothing,observed,nothing,nothing,{observe:nothing,active:()=>false},nothing,()=>0,nothing);
 await ready;
 const report={type:'legal',op:'report',number:f.actionable,request:priorHiddenRequest};
 const failed=await map.compete(report);assert.match(failed.error,/response unavailable/);
 await map.compete(report);
 assert.deepEqual(posts,[report,report],'the exact game request ID reaches the worker on both attempts');
});
