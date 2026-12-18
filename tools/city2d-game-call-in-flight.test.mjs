import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {setImmediate as tick} from 'node:timers/promises';
import {create,act} from '../development/society/model.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';

const src=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const release=JSON.parse(readFileSync(new URL('../development/release/r134-world63-call-pending-preflight.json',import.meta.url),'utf8'));
const old=[...release.hunks].reverse().reduce((s,h)=>{
 assert.equal(s.split(h.after).length,2);
 return s.replace(h.after,h.before)
},src);

const base=1700000000000;
function waitGate(){
 let release;const ready=new Promise(r=>{release=r});
 return {release,ready}
}

async function fixture(){
 const env=sandbox(),app=world63OwnerEntry({}),origin='https://game-only-desk.invalid',route='/api/world/world63/society';
 try{
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json({worldMs:base,motionMs:1900,rate:1.5,paused:false,
    protocol:'world63-dual-phase-v1',revision:3})}});
  const {db,XILE_DB}=env;
  const a=await guest(db),b=await guest(db),s=create(base);
  for(const u of [a,b])act(s,u.id,{type:'stride',run:false});
  Object.assign(s.people[a.id],{cid:'test-ordinary-caller-a',generation:1});
  Object.assign(s.people[b.id],{cid:'test-ordinary-caller-b',generation:1});
  const seed=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
   '','national-initial-world.formal.v1','initial-national-world',0,1,base-60_000);
  await XILE_DB.batch([seed,...writeState(XILE_DB,s,1)]);
  const send=async(u,body,feed=false)=>{
   const r=await app.fetch(new Request(origin+route+(feed?'?feed=police':''),{
    headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})
   }),env);
   assert.equal(r.status,200);
   return r.json()
  };
  return {a,b,db,send,read:()=>readState(XILE_DB),
   count:u=>db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=?').get(u.id).n};
 }catch(e){env.db.close();throw e}
}

function mount(code,f,{gate,position,failFirst}={}){
 const begin=code.indexOf('export const mapPoliceReasons='),end=code.indexOf('// Only disclosure and UI focus.',begin);
 assert.ok(begin>=0&&end>begin);
 const nodes=new Map();
 class Element{
  constructor(text=''){this.children=[];this.handlers=new Map();this.open=false;this.hidden=false;this.textContent=text;}
  setAttribute(key,value){this[key]=value;if(key==='id')nodes.set(value,this)}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=[...children]}
  addEventListener(type,fn){this.handlers.set(type,fn)}
  showModal(){this.open=true}
  close(){this.open=false;this.handlers.get('close')?.()}
  emit(type){return this.handlers.get(type)?.({preventDefault(){}})}
 }
 const doc={createElement:()=>new Element()};
 const link=new Element(),dialog=new Element();dialog.id='fixture-scope-dialog';
 const button=(label,cb)=>{
  const el=new Element(label);
  el.addEventListener('click',()=>cb());
  return el
 };
 const install=new Function('document',code.slice(begin,end).replace(/^export /gm,'')+'\nreturn installWorld63Phone;')(doc);
 let active=f.a,sends=0,reads=0,lastRead=Promise.resolve();
 const pump=install({link,dialog,button,scope:()=>active.id,refreshPosition:()=>position?.ready,
  fetchDesk:()=>{reads++;lastRead=f.send(active,null,true);return lastRead},
  submit:async command=>{
   const actor=active,attempt=++sends;
   if(attempt===1&&gate)await gate.ready;
   if(failFirst&&attempt===1)throw Error('isolated data response not confirmed');
   return f.send(actor,{...command,request:'fixture-game-call-request-'+attempt});
  }});
 const control=()=>nodes.get('world63PoliceReasons').children.find(n=>n.textContent==='请求协助');
 const confirmation=()=>nodes.get('world63PoliceReceipt');
 const text=()=>nodes.get('world63PoliceStatus').textContent;
 const open=async()=>{link.emit('click');await lastRead;await tick()};
 return {open,dialog,text,confirmation,control,reads:()=>reads,sends:()=>sends,
  scopeRequiresNext(u){active=u;pump()}};
}

test('close and reopen during one real queued game request: old panel stalls, same-scope candidate reads exactly the committed receipt',async()=>{
 for(const [code,fixed] of [[old,false],[src,true]]){
  const f=await fixture(),gate=waitGate();let attempt;
  try{
   const panel=mount(code,f,{gate});
   await panel.open();
   assert.equal(panel.confirmation().hidden,true);
   attempt=panel.control().emit('click');await tick();
   assert.equal(panel.sends(),1);
   assert.equal(f.count(f.a),0,'application request held before commit by the fixture');
   panel.dialog.close();await panel.open();
   assert.equal(panel.reads(),2);
   assert.equal(panel.confirmation().hidden,true,'cannot confirm before the real receipt');
   assert.equal(panel.control().disabled,fixed);
   if(fixed){
    assert.match(panel.text(),/正在等待本次游戏接警回执/);
    await panel.control().emit('click'); // an already queued callback is gated as well
    assert.equal(panel.sends(),1);
   }
   gate.release();await attempt;
   assert.equal(panel.sends(),1);assert.equal(f.count(f.a),1);
   assert.equal(panel.reads(),fixed?3:2);
   assert.equal(panel.confirmation().hidden,!fixed);
   assert.equal(panel.confirmation().textContent,fixed?'请求协助 · 已记录，待核实 · 未附游戏内位置':'');
   assert.equal((await f.send(f.a,null,true)).call.status,'awaiting-review');
   assert.deepEqual((await f.read()).state.trafficOrders??[],[]);
  }finally{gate.release();await attempt;f.db.close()}
 }
});

test('an earlier scope finishing after opening another character never drives a new read or renders the prior receipt',async()=>{
 const f=await fixture(),gate=waitGate();let attempt;
 try{
  const panel=mount(src,f,{gate});await panel.open();attempt=panel.control().emit('click');await tick();
  assert.equal(panel.sends(),1);
  panel.scopeRequiresNext(f.b);await panel.open();
  const before=panel.reads(),text=panel.text();
  gate.release();await attempt;
  assert.equal(panel.reads(),before);
  assert.equal(panel.confirmation().hidden,true);
  assert.equal(panel.text(),text);
  assert.equal(panel.control().disabled,false);
  assert.equal((await f.send(f.a,null,true)).call.status,'awaiting-review');
  assert.equal((await f.send(f.b,null,true)).call,undefined);
  assert.equal(f.count(f.a),1);assert.equal(f.count(f.b),0);
 }finally{gate.release();await attempt;f.db.close()}
});

test('a request with no confirmed reply can be retried manually without a fake confirmation',async()=>{
 const f=await fixture();
 try{
  const panel=mount(src,f,{failFirst:true});await panel.open();
  await panel.control().emit('click');
  assert.equal(panel.text(),'未确认提交结果，请查看正式记录。');
  assert.equal(panel.confirmation().hidden,true);
  assert.equal(panel.control().disabled,false);
  assert.equal(f.count(f.a),0);
  assert.equal(panel.sends(),1,'no automatic retry');
  await panel.control().emit('click');
  assert.equal(panel.sends(),2);
  assert.equal(f.count(f.a),1);
  assert.match(panel.confirmation().textContent,/已记录，待核实/);
 }finally{f.db.close()}
});

test('closing before a position read resolves does not submit on reopening',async()=>{
 const f=await fixture(),position=waitGate();let attempt;
 try{
  const panel=mount(src,f,{position});await panel.open();attempt=panel.control().emit('click');await tick();
  panel.dialog.close();await panel.open();assert.equal(panel.control().disabled,true);
  position.release();await attempt;
  assert.equal(panel.sends(),0);assert.equal(f.count(f.a),0);
  assert.equal(panel.control().disabled,false);
 }finally{position.release();await attempt;f.db.close()}
});
