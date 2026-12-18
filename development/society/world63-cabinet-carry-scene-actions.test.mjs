import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {create,act} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {counters,cabinetTools,cabinetVisit,emotes,loanItemName} from '../../site/city2d-jobs.js';

const root=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const source=root('site/city2d-everyday.js');
const manifest=JSON.parse(root('development/release/r136-cabinet-carry-action-preflight.json'));
const {old,next}=manifest.hunks[0];
assert.equal(source.split(next).length,2);
const baseline=source.replace(next,old);
const at=1700000000000,firm=0,room='district-0-0:1',x=166,y=236;
async function fixture(t){
 const env=sandbox(),app=world63OwnerEntry({}),origin='https://fixture-cabinet-own-borrow.invalid';
 const {db,XILE_DB}=env;t.after(()=>db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:1900,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 const a=await guest(db),b=await guest(db),s=create(at);
 for(const u of [a,b])act(s,u.id,{type:'stride',run:false});
 Object.assign(s.people[a.id],{cid:'fixture-cabinet-props-a',generation:2});
 Object.assign(s.people[b.id],{cid:'fixture-cabinet-props-b',generation:2});
 const start=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,at-60000);
 await XILE_DB.batch([start,...writeState(XILE_DB,s,1)]);
 let n=0;
 async function send(u,body,tail=''){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+tail,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
   ...(body?{method:'POST',body:JSON.stringify({...body,...(tail?{}:{request:'fixture-cabinet-public-action-'+(++n)})})}:{})
  }),env);
  const packet=await r.json();assert.equal(r.status,packet.error?409:200);return packet
 }
 for(const u of [a,b])await send(u,{room,x,y},'/presence');
 return {a,b,send,head:()=>readState(XILE_DB),balance:()=>db.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all()}
}
function panel(code,frame,processor){
 const first=code.indexOf('const groups=['),last=code.indexOf('\nexport function parcel(');
 assert.ok(first>=0&&last>first);
 class E{
  constructor(s=''){this.textContent=s;this.children=[];this.dataset={};this.hidden=false;this.disabled=false;this.attr={}}
  append(...kids){this.children.push(...kids)}
  add(k){this.append(k)}
  replaceChildren(){this.children=[]}
  setAttribute(k,v){this.attr[k]=v}
  focus(){}
  all(){return [this,...this.children.flatMap(x=>x.all())]}
  contains(e){return this.all().includes(e)}
  querySelector(k){return k==='[aria-pressed=true]'?this.all().find(e=>e.attr['aria-pressed']==='true'):null}
 }
 const ids=new Map(),modal={open:false,close(){this.open=false},showModal(){this.open=true}},messages=[];
 const byId=id=>{if(!ids.has(id))ids.set(id,new E());return ids.get(id)};
 const document={getElementById:byId,createElement:()=>new E()};
 const button=(name,f)=>{const e=new E(name);e.run=()=>f({currentTarget:e});return e};
 const install=new Function('ctx',`
  const {document,Option,counters,cabinetTools,cabinetVisit,emotes,loanItemName}=ctx;
  `+code.slice(first,last).replace(/^export /gm,'')+'\nreturn everyday;')(
   {document,Option:E,counters,cabinetTools,cabinetVisit,emotes,loanItemName});
 let data=frame;
 const api=install({modal,button,people:()=>[],classNow:()=>null,location:()=>({room,x,y,counter:true,firm}),
  state:()=>data,stop:()=>{},clearInput:()=>{},tell:m=>messages.push(m),publicCabinetTools:true,
  post:async a=>{const r=await processor(a);if(r?.me)data=r;return r}});
 const found=name=>byId('rides').all().find(e=>e.textContent===name&&e.run);
 const act=async label=>{const node=found(label);assert.ok(node&&!node.disabled,label);await node.run()};
 return {api,act,data:()=>data,messages,labels:()=>byId('rides').all().map(e=>e.textContent),body:()=>byId('body').textContent,
  scene:async()=>{api.gestures();await act('场景行动')}};
}
test('legally issued paper lantern matches the real scene menu; only the impossible drop entry is removed',async t=>{
 const f=await fixture(t),money=f.balance();
 const start=await f.send(f.a),real=panel(source,start,a=>f.send(f.a,a));
 real.api.counter();await real.act('登记领用纸灯笼');
 const me=real.data().me;assert.equal(me.carried.tool,'lantern');assert.equal(loanItemName(me.carried),'纸灯笼');
 const cabinet=(await f.head()).state.firms[firm];
 assert.equal(cabinet.loanTool.ticket,me.carried.ticket);
 const worldVersion=(await f.head()).version;
 const oldPanel=panel(baseline,await f.send(f.a),a=>f.send(f.a,a));await oldPanel.scene();
 assert.ok(oldPanel.labels().some(s=>s.startsWith('随身携带折叠伞')));
 await oldPanel.act('放下折叠伞');
 assert.match(oldPanel.body(),/公共器材请收纳或归还/);
 assert.equal((await f.head()).version,worldVersion,'existing service refused the old button, no write');
 await real.scene();
 assert.ok(real.labels().some(s=>s==='随身携带纸灯笼，来自'+cabinet.name+'。请到原器材柜归还。'));
 assert.ok(!real.labels().some(s=>s.startsWith('放下')));
 assert.equal((await f.head()).version,worldVersion,'just viewing the patched scene writes nothing');
 real.api.counter();await real.act('归还纸灯笼');
 const returned=await f.head();assert.equal(returned.state.people[f.a.id].carried,undefined);
 assert.equal(returned.state.firms[firm].loanTool,undefined);
 assert.deepEqual(returned.state.lostObjects??[],[]);assert.deepEqual(f.balance(),money);
});
test('ordinary folding umbrella still drops and is legally picked up by another game role with the same cabinet ticket',async t=>{
 const f=await fixture(t),first=panel(source,await f.send(f.a),a=>f.send(f.a,a));
 first.api.counter();await first.act('登记领用');
 const ticket=first.data().me.carried.ticket;
 assert.equal(first.data().me.carried.tool,undefined);
 await first.scene();assert.ok(first.labels().some(s=>s.startsWith('随身携带折叠伞')));
 await first.act('放下折叠伞');
 assert.equal(first.data().me.carried,undefined);
 const dropped=(await f.head()).state.lostObjects;assert.equal(dropped.length,1);assert.equal(dropped[0].ticket,ticket);
 const second=panel(source,await f.send(f.b),a=>f.send(f.b,a));
 await second.scene();await second.act('拾起折叠伞');
 assert.equal(second.data().me.carried.ticket,ticket);assert.equal(second.data().me.carried.found,true);
 assert.equal(loanItemName(second.data().me.carried),'折叠伞');
 assert.deepEqual((await f.head()).state.lostObjects,[]);
 second.api.counter();await second.act('归还折叠伞');
 assert.equal(second.data().me.carried,undefined);
 assert.equal((await f.head()).state.firms[firm].onShelf,4);
});
