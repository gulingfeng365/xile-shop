// Diagnostic for the archived game phone, not a production test or a runtime feature.
// The distinction is a document visibility return while the dialog never closes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {setImmediate as tick} from 'node:timers/promises';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {bindFreshWorld63PoliceCallerReceipt} from './world63-owned-game-call-receipt-candidate.mjs';
import {world63GameCallForegroundRead} from './world63-owned-game-call-foreground-candidate.mjs';
import {createWorld63GameCallForeground} from './world63-game-call-foreground-gate.mjs';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {address} from '../../site/city2d-jobs.js';

const moduleSource=readFileSync(new URL('../../site/city2d-pocket.js',import.meta.url),'utf8');
const begin=moduleSource.indexOf('export const mapPoliceReasons=');
const end=moduleSource.indexOf('// Only disclosure and UI focus.',begin);
assert.ok(begin>=0&&end>begin);
const now=1700000000000;

async function world(t){
 const env=sandbox(),app=world63OwnerEntry({}),origin='https://fixture-game-only-call-desk.invalid';
 const {db,XILE_DB}=env; t.after(()=>db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:1900,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 const caller=await guest(db),reviewer=await guest(db),s=create(now);
 for(const u of [caller,reviewer])act(s,u.id,{type:'stride',run:false});
 Object.assign(s.people[caller.id],{cid:'fixture-call-present-role',generation:2});
 Object.assign(s.people[reviewer.id],{cid:'fixture-game-only-desk-worker',generation:1,firm:1,role:0,
  work:{elapsed:0,offSite:false,last:now,done:false}});
 s.firms[1].staff.push(reviewer.id);
 const seed=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60000);
 await XILE_DB.batch([seed,...writeState(XILE_DB,s,1)]);
 async function request(u,tail='',command){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+tail,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
   ...(command?{method:'POST',body:JSON.stringify(command)}:{})
  }),env);
  const data=await r.json();assert.equal(r.status,200,JSON.stringify(data.error));
  assert.match(r.headers.get('Cache-Control'),/no-store/);
  return data
 }
 return {caller,reviewer,presence:(u,room,x,y)=>request(u,'/presence',{room,x,y}),
  send:(u,cmd)=>request(u,'',cmd),desk:u=>request(u,'?feed=police'),read:u=>request(u),
  head:async()=>({...await readState(XILE_DB),epoch:await readWorld63Epoch(XILE_DB)}),XILE_DB,
  receipt:(u,key)=>db.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').get(u.id,key),
  count:u=>db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=?').get(u.id).n,
  balances:()=>db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all()};
}

function existingPhone(scope,fetchDesk){
 const nodes=new Map();
 class Element{
  constructor(text=''){this.children=[];this.handlers=new Map();this.open=false;this.hidden=false;this.textContent=text}
  setAttribute(k,v){this[k]=v;if(k==='id')nodes.set(v,this)}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  addEventListener(k,f){this.handlers.set(k,f)}
  emit(k){return this.handlers.get(k)?.({preventDefault(){}})}
  showModal(){this.open=true}
 }
 const doc=new Element();doc.createElement=()=>new Element();
 class Window extends Element{}
 const win=new Window(),link=new Element(),dialog=new Element();
 dialog.id='fixture-phone';doc.hidden=false;
 const controls=[];
 let reads=0,last=Promise.resolve();const forbidden=()=>assert.fail('a visibility event or read must not communicate or write');
 const button=(label,run)=>{const b=new Element(label);b.addEventListener('click',run);controls.push(b);return b};
 const install=new Function('document','window',moduleSource.slice(begin,end).replace(/^export /gm,'')+
  '\nreturn installWorld63Phone;')(doc,win);
 const reconcile=install({link,dialog,scope:()=>scope,button,refreshPosition:forbidden,
  submit:forbidden,fetchDesk:()=>{reads++;return last=fetchDesk()}});
 return {dialog,doc,reads:()=>reads,receipt:()=>nodes.get('world63PoliceReceipt'),
  open:async()=>{link.emit('click');await last;await tick()},
  change:async hidden=>{doc.hidden=hidden;const r=doc.emit('visibilitychange');reconcile();await r;await tick()},
  refresh:async()=>{await controls.find(b=>b.textContent==='刷新接警记录').emit('click');await last;await tick()}};
}

const key='fixture-existing-call-001',clock={worldMs:now,paused:false};
const ownedRead=(f,r,s)=>world63GameCallForegroundRead({db:f.XILE_DB,uid:f.caller.id,...s,clock,receipt:r});
async function oneReceipt(f){
 const {caller,reviewer}=f;
 await f.presence(caller,'street',coreX+166,coreY+236);
 await f.presence(reviewer,address(0,1).id+':1',166,236);
 const before=await f.head();
 await f.send(caller,{type:'legal',op:'call',kind:'help',request:key});
 const after=await f.head(),desk=await f.desk(caller);
 const bound=bindFreshWorld63PoliceCallerReceipt({uid:caller.id,before,after,committed:f.receipt(caller,key),desk});
 assert.ok(bound);return {bound,desk,after}
}
async function finish(f){
 const {reviewer}=f;const queue=(await f.desk(reviewer)).reviewQueue;
 assert.equal(queue?.length,1);const {number}=queue[0];
 await f.send(reviewer,{type:'legal',op:'reviewCall',number,request:'fixture-existing-review-002'});
 await f.send(reviewer,{type:'legal',op:'finishCallReview',number,request:'fixture-existing-finish-002'});
}
test('real game-only initial receipt and same-life initial review advance via exactly one foreground read',async t=>{
 const f=await world(t),old=await oneReceipt(f),initial=await ownedRead(f,old.bound,old.after);
 assert.ok(initial);assert.deepEqual(Object.keys(initial).sort(),['call','pin','scope','tag','version']);
 const ordinary=await f.read(f.caller);assert.equal(initial.scope,ordinary.visualReturnScope);
 const panel=existingPhone(initial.scope,()=>f.desk(f.caller));await panel.open();
 assert.match(panel.receipt().textContent,/已记录，待核实/);
 let scopedReads=0,applies=0,waiting=0;const money=f.balances();
 const opened=createWorld63GameCallForeground({
  scope:()=>initial.scope,visible:()=>panel.dialog.open&&!panel.doc.hidden,
  hide:()=>{panel.receipt().hidden=true;panel.receipt().textContent=''},
  read:async()=>{scopedReads++;return ownedRead(f,old.bound,await f.head())},
  apply:call=>{applies++;assert.equal(call.status,'review-completed');panel.receipt().hidden=false;panel.receipt().textContent=call.reason+' · 已完成来电初核，未派警'},
  prompt:()=>{waiting++}
 });
 assert.equal(opened.accept(initial),true);
 panel.doc.addEventListener('visibilitychange',()=>panel.doc.hidden?opened.suspend():opened.resume());
 await panel.change(true);await panel.change(true);
 assert.equal(panel.receipt().hidden,true);assert.equal(scopedReads,0);
 await finish(f);const updated=await f.head();
 await panel.change(false);await panel.change(false);
 assert.equal(panel.reads(),1);assert.equal(scopedReads,1);assert.equal(applies,1);assert.equal(waiting,0);
 assert.equal(panel.receipt().textContent,'请求协助 · 已完成来电初核，未派警');
 assert.deepEqual(await ownedRead(f,old.bound,old.after),null,'no seal for a now obsolete world-version snapshot');
 assert.deepEqual(f.balances(),money);assert.equal((await f.head()).version,updated.version);
 assert.deepEqual((await f.head()).state.trafficOrders??[],[]);
 assert.equal(f.count(f.caller),1);assert.equal(f.count(f.reviewer),2);
});
test('missing proof on entry, or an absent, obsolete or different receipt at wake, only asks for an explicit refresh',async t=>{
 const f=await world(t),old=await oneReceipt(f);
 const known=await ownedRead(f,old.bound,old.after);
 assert.equal(await ownedRead(f,null,old.after),null,'ordinary legacy data cannot be promoted by reading');
 for(const [seed,result,expectedReads] of [
  [null,known,0],[{...known,scope:'f'.repeat(64)},known,0],
  [known,null,1],[known,{...known,pin:'f'.repeat(64)},1],
  [known,{...known,scope:'e'.repeat(64)},1],[known,{...known,version:known.version-1},1]]){
  let visible=true,prompts=0,reads=0,shown=0;
  const view=createWorld63GameCallForeground({visible:()=>visible,scope:()=>known.scope,
   hide:()=>{},read:async()=>{reads++;return result},apply:()=>{shown++},prompt:()=>{prompts++}});
  view.accept(seed);visible=false;view.suspend();visible=true;
  assert.equal(await view.resume(),false);assert.equal(await view.resume(),false);
  assert.equal(prompts,1);assert.equal(reads,expectedReads);assert.equal(shown,0)
 }
});
test('late read cannot cover a newer explicit read or a closed game panel',async t=>{
 const f=await world(t),old=await oneReceipt(f),known=await ownedRead(f,old.bound,old.after);
 assert.ok(known);
 for(const mode of ['manual','closed']){
  let active=true,show=0,wait=0,complete;
  const p=new Promise(r=>{complete=r});
  const v=createWorld63GameCallForeground({visible:()=>active,scope:()=>known.scope,read:()=>p,
   hide:()=>{},apply:()=>{show++},prompt:()=>{wait++}});
  assert.ok(v.accept(known));active=false;v.suspend();active=true;const pending=v.resume();
  if(mode==='manual'){assert.ok(v.accept({...known,version:known.version+1}))}
  else{active=false;v.reset()}
  complete(known);assert.equal(await pending,false);assert.equal(show,0);assert.equal(wait,0)
 }
});
