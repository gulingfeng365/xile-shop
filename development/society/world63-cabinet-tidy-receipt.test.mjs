// Only existing in-game counter housekeeping. All state and persons are
// synthetic in-memory fixtures; no official user, purchase or network call.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {everyday} from '../../site/city2d-everyday.js';

const at=1700000000000,origin='https://cabinet-tidy-ui.invalid',base='/api/world/world63/society';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
assert.match(read('../../site/open-world.html'),/<dialog id="placeNote"[\s\S]*?<form method="dialog"><button autofocus>返回<\/button>/);
assert.match(read('../../site/city2d.js'),/visitCounter:\(\)=>daily\.counter\(\)/);
// With a command's ambiguous reply, the existing client retains the exact
// pending request. It clears it on successful response or definite <500.
const sync=read('../../site/city2d-society.js');
assert.match(sync,/payload!==pending\?\.key\)pending=\{key:payload,body:requestBody\(\)\}/);
assert.match(sync,/if\(!res.ok\)\{if\(command&&!heartbeat&&res.status<500\)pending=null/);
const original={room:'district-0-0:1',firm:0,x:166,y:236,counter:true};
async function game(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const user=await guest(db),s=create(at);
 act(s,user.id,{type:'stride',run:false});
 Object.assign(s.people[user.id],{cid:'ordinary-cabinet-tidy-test',generation:1,energy:70});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:2200,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,at-60_000),...writeState(XILE_DB,s,1)]);
 const handler=world63OwnerEntry({});
 async function send(command,suffix='',expected=200){
  const req=new Request(origin+base+suffix,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(command?{method:'POST',body:JSON.stringify(command)}:{})
  });
  const res=await handler.fetch(req,env),out=await res.json();
  assert.equal(res.status,expected,out.error);return out;
 }
 const move=({room,x,y})=>send({room,x,y},'/presence');
 await move(original);
 return {send,move,head:()=>readState(XILE_DB),funds:()=>db.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all()};
}

function openCounter(state,post){
 let spot=original;
 const notices=[],body={},node=(title,onclick)=>({textContent:title,disabled:false,dataset:{},onclick});
 const choices={children:[],replaceChildren(){this.children=[]},append(...items){this.children.push(...items)},contains(b){return this.children.includes(b)}};
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const containers={title:{},body,rides:choices,visit:{}};
 const prev=globalThis.document;
 globalThis.document={getElementById:id=>containers[id]};
 try{
  const m=everyday({location:()=>spot,state:()=>state,post,modal,button:node,tell:s=>notices.push(s),
   stop(){},clearInput(){},people:()=>[],publicCabinetTools:true});
  m.counter();
  assert.equal(modal.open,true);assert.match(containers.title.textContent,/喜乐城市政厅 · 便民柜/);
  return {click(){const b=choices.children.find(x=>x.textContent==='帮忙整理');assert.ok(b&&!b.disabled);return b.onclick()},
   here(o){spot=o},modal,body,notices,choices,speech(){const output=[];m.reactions([],[],output,performance.now());return output.map(v=>v.speech)}};
 }finally{if(prev===undefined)delete globalThis.document;else globalThis.document=prev}
}

test('an existing housekeeping receipt never displays a later unrelated game-history entry as another cabinet success',async t=>{
 const g=await game(t),view=await g.send(),funds=g.funds();let seen=0,first,replay;
 const ui=openCounter(view,async cmd=>{
  if(++seen===1){
   first=await g.send({...cmd,request:'ordinary-cabinet-idempotent-first'});
   return {error:'本次回执暂未确认'};
  }
  replay=await g.send({...cmd,request:'ordinary-cabinet-idempotent-first'});
  return replay;
 });
 await ui.click();
 assert.match(ui.body.textContent,/未确认/);assert.equal(first.replay,false);
 assert.match(first.me.history[0],/清点了/);
 assert.equal(first.me.energy,view.me.energy-3);
 // An independent legitimate ordinary activity updates general history while
 // this UI's earlier response is ambiguous.
 await g.send({type:'keepFit',request:'ordinary-game-history-separate'});
 const prior=await g.head();
 await ui.click();
 assert.equal(replay.replay,true);
 assert.match(replay.me.history[0],/完成街区慢跑/);
 assert.equal(ui.modal.open,true);
 assert.match(ui.body.textContent,/已收到原整理回执/);
 assert.deepEqual(ui.notices,[]);assert.deepEqual(ui.speech(),[]);
 assert.deepEqual(await g.head(),prior);assert.deepEqual(g.funds(),funds);
});

test('a confirmed in-place original action still closes the cabinet menu and shows its actual success once',async t=>{
 const g=await game(t),view=await g.send(),funds=g.funds();let actual;
 const ui=openCounter(view,async cmd=>(actual=await g.send({...cmd,request:'ordinary-cabinet-in-place'})));
 await ui.click();
 assert.equal(actual.replay,false);assert.equal(actual.me.energy,view.me.energy-3);
 assert.deepEqual(ui.notices,[actual.me.history[0]]);
 assert.deepEqual(ui.speech(),['谢谢帮忙清点！']);
 assert.equal(ui.modal.open,false);assert.deepEqual(actual.me.bag,view.me.bag);assert.deepEqual(g.funds(),funds);
});

test('after a new authoritative room position, a delayed old success does not put a clerk acknowledgement at the wrong spot',async t=>{
 const g=await game(t),view=await g.send(),away={...original,x:380,counter:false};
 let receipt,resume;
 const issued=new Promise(r=>receipt=r),released=new Promise(r=>resume=r);
 const ui=openCounter(view,async cmd=>{
  const result=await g.send({...cmd,request:'ordinary-counter-delay'});
  receipt(result);await released;return result;
 });
 const running=ui.click();
 try{
  const result=await issued;assert.match(result.me.history[0],/清点了/);assert.equal(result.replay,false);
  await g.move(away);ui.here(away);
 }finally{resume()}
 await running;
 assert.equal(ui.modal.open,true);assert.match(ui.body.textContent,/结果待确认/);
 assert.deepEqual(ui.notices,[]);assert.deepEqual(ui.speech(),[]);
 assert.ok(ui.choices.children.every(b=>b.disabled),'stale scene choices stay disabled; native Return remains separate');
 const prior=await g.head();
 const denied=await g.send({type:'counter',choice:'tidy',firm:0,request:'ordinary-counter-outside-new'},'',409);
 assert.match(denied.error,/物品柜前/);
 assert.deepEqual(await g.head(),prior);
});
