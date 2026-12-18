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
  head:()=>readState(XILE_DB),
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
 return {dialog,reads:()=>reads,receipt:()=>nodes.get('world63PoliceReceipt'),
  open:async()=>{link.emit('click');await last;await tick()},
  change:async hidden=>{doc.hidden=hidden;doc.emit('visibilitychange');reconcile();await tick()},
  refresh:async()=>{await controls.find(b=>b.textContent==='刷新接警记录').emit('click');await last;await tick()}};
}

test('known archived gap: same open game phone shows a stale initial review after foreground until the user asks to read again',async t=>{
 const f=await world(t),{caller,reviewer}=f;
 await f.presence(caller,'street',coreX+166,coreY+236);
 await f.presence(reviewer,address(0,1).id+':1',166,236);
 await f.send(caller,{type:'legal',op:'call',kind:'help',request:'fixture-existing-call-001'});
 const queue=(await f.desk(reviewer)).reviewQueue;
 assert.equal(queue?.length,1);
 const number=queue[0].number;
 const before=await f.read(caller);
 const p=existingPhone(before.visualReturnScope,()=>f.desk(caller));
 await p.open();assert.equal(p.dialog.open,true);
 assert.match(p.receipt().textContent,/已记录，待核实/);
 assert.equal(p.reads(),1);
 const money=f.balances();
 await p.change(true);
 // Existing nonviolent game duty rules in an isolated World63 fixture.
 // Make each request correspond to a real, present in-game duty role.
 await f.presence(reviewer,address(0,1).id+':1',166,236);
 await f.send(reviewer,{type:'legal',op:'reviewCall',number,request:'fixture-existing-review-001'});
 await f.send(reviewer,{type:'legal',op:'finishCallReview',number,request:'fixture-existing-finish-001'});
 const active=await f.read(caller),server=await f.desk(caller);
 assert.equal(active.me.cid,before.me.cid);assert.equal(active.me.generation,before.me.generation);
 assert.equal(active.visualReturnScope,before.visualReturnScope);
 assert.equal(server.call.status,'review-completed');
 assert.equal(server.call.completedAt,server.call.at);
 assert.equal(Object.hasOwn(server,'visualReturnScope'),false,'the original feed does not carry a role envelope');
 const version=(await f.head()).version;
 await p.change(false);
 assert.equal(p.dialog.open,true);assert.equal(p.reads(),1);
 assert.equal(p.receipt().hidden,false);
 assert.match(p.receipt().textContent,/已记录，待核实/,'archived screen kept old copy without a visible refresh');
 await p.refresh();
 assert.equal(p.reads(),2);
 assert.equal(p.receipt().textContent,'请求协助 · 已完成来电初核，未派警 · 已附游戏内位置');
 assert.equal((await f.head()).version,version,'foreground and manual read do not modify world');
 assert.deepEqual(f.balances(),money);assert.equal(f.count(caller),1);assert.equal(f.count(reviewer),2);
 assert.deepEqual((await f.head()).state.trafficOrders??[],[]);
});
