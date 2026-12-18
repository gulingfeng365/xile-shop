// In-process original map phone -> Worker -> D1 SQLite. All roles and
// routes below are isolated fixtures; nothing leaves this test process.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {setImmediate as tick} from 'node:timers/promises';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {address} from '../../site/city2d-jobs.js';

const site=path=>readFileSync(new URL('../../site/'+path,import.meta.url),'utf8');
const builder=readFileSync(new URL('../../tools/build-city2d-worker.py',import.meta.url),'utf8');
// Use the actual release builder's owner/body and phone-link rewriting on
// the three tested leaves, not a new server and not a full deployment build.
// This archived site HTML has unrelated multiple header closings.
const project=String.raw`
import ast, base64, gzip, json, sys
from types import SimpleNamespace
src, inputs = json.load(sys.stdin)
content = inputs["open-world.html"]
args = SimpleNamespace(world63_play_fixture=False)
nodes = []
for node in ast.walk(ast.parse(src)):
    if not isinstance(node, ast.Assign):
        continue
    val = node.value
    if not isinstance(val, ast.Call) or not isinstance(val.func, ast.Attribute) or val.func.attr != "replace":
        continue
    if not isinstance(val.func.value, ast.Name) or val.func.value.id != "content" or len(val.args) < 2:
        continue
    before, after = val.args[:2]
    if not isinstance(before, ast.Constant) or not isinstance(before.value, str):
        continue
    old, new = before.value, getattr(after, "value", "")
    if ((old == "<body>" and new == "<body data-world63-auth-readonly>") or
        (old == "data-world63-auth-readonly" and isinstance(after, ast.IfExp)) or
        (old == "<body data-world63-owner-play>" and "data-world63-map-loading" in new) or
        (old == '<button id="npcOpen" ' and ("world63PhoneLink" in new or new == '<button id="npcOpen" hidden '))):
        nodes.append(node)
assert len(nodes) == 5, "owner/phone transform changed"
for node in sorted(nodes, key=lambda n: n.lineno):
    old = node.value.args[0].value
    assert content.count(old) == 1, "packed phone shell anchor changed: " + old
    exec(compile(ast.Module([node], type_ignores=[]), "<actual builder transform>", "exec"))
inputs["open-world.html"] = content
print(json.dumps({"/"+key: base64.b64encode(gzip.compress(val.encode(), mtime=0)).decode()
                  for key, val in inputs.items()}))
`;
const packed=spawnSync('python3',['-c',project],{encoding:'utf8',
 input:JSON.stringify([builder,Object.fromEntries(['open-world.html','city2d.js','city2d-pocket.js'].map(path=>[path,site(path)]))])});
assert.equal(packed.status,0,[packed.error?.message,packed.stderr].filter(Boolean).join('\n'));const files=JSON.parse(packed.stdout);
const now=1700000000000,mode='bound-game-receipt-v1',origin='https://fixture-game-only-phone.invalid';
const api='/api/world/world63/society',feed=api+'?feed=police',roleId='fixture-phone-life-ordinary';
const pending='尚未核对回执，请刷新接警记录。';
async function world(t,{compiled=true,setting=true}={}){
 const env=sandbox(),app=world63OwnerEntry(files,{compileOwnedGameCall:compiled}),{db,XILE_DB}=env;
 t.after(()=>db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:1900,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 if(setting)env.WORLD63_GAME_CALL_OWNERSHIP=mode;
 const a=await guest(db),reviewer=await guest(db),next=await guest(db),state=create(now);
 for(const u of [a,reviewer,next])act(state,u.id,{type:'stride',run:false});
 Object.assign(state.people[a.id],{cid:roleId,generation:2});
 Object.assign(state.people[next.id],{cid:'fixture-phone-different-life',generation:3});
 Object.assign(state.people[reviewer.id],{cid:'fixture-no-real-reviewer',generation:1,firm:1,role:0,
  work:{elapsed:0,offSite:false,last:now,done:false}});
 state.firms[1].staff.push(reviewer.id);
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60000),...writeState(XILE_DB,state,1)]);
 async function request(u,path,opts={}){
  const response=await app.fetch(new Request(origin+path,{...opts,headers:{Origin:origin,
   Cookie:'__Host-xile_session='+u.token,...opts.body&&{'Content-Type':'application/json'},
   'X-Xile-Map-Mode':'national-63',...opts.headers}}),env);
  assert.equal(response.status,200,path);
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  return response
 }
 const get=async(u,p)=>await(await request(u,p)).json();
 const post=async(u,p,m)=>await(await request(u,p,{method:'POST',body:JSON.stringify(m)})).json();
 return {env,a,next,reviewer,db,read:()=>readState(XILE_DB),request,get,post,
  counts:()=>db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor<>?').get('').n,
  money:()=>db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),
  async review(){
   await post(reviewer,api+'/presence',{room:address(0,1).id+':1',x:166,y:236});
   const queue=(await get(reviewer,feed)).reviewQueue;
   assert.equal(queue?.length,1);const {number}=queue[0];
   assert.equal((await post(reviewer,api,{type:'legal',op:'reviewCall',number,request:'fixture-modal-review-001'})).replay,false);
   assert.equal((await post(reviewer,api,{type:'legal',op:'finishCallReview',number,request:'fixture-modal-review-002'})).replay,false);
  }
 };
}
function between(source,a,b){
 const start=source.indexOf(a),end=source.indexOf(b,start);
 assert.ok(start>=0&&end>start,a);return source.slice(start,end);
}
async function phone(f){
 const html=await(await f.request(f.a,'/open-world')).text(),
  map=await(await f.request(f.a,'/world63-assets/city2d.js')).text(),
  pocket=await(await f.request(f.a,'/world63-assets/city2d-pocket.js')).text();
 assert.match(html,/<canvas id="game"[\s>]/);
 const nodes=new Map();let dialog,operations=[],pendingRead=null,last=Promise.resolve(),u=f.a;
 let data=await f.get(u,api);
 class Element{
  constructor(text=''){this.children=[];this.handlers=new Map();this.open=false;this.hidden=false;this.textContent=text;this.ownerDocument=doc}
  setAttribute(k,v){this[k]=v;if(k==='id')nodes.set(v,this)}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  addEventListener(k,f){this.handlers.set(k,f)}
  emit(k){return this.handlers.get(k)?.({preventDefault(){},currentTarget:this})}
  showModal(){this.open=true}
  close(){if(this.open){this.open=false;return this.emit('close')}}
  remove(){this.removed=true}
 }
 const doc={body:{hasAttribute(name){return new RegExp('\\b'+name+'(?:[\\s=>])').test(/<body[^>]*>/.exec(html)[0])}},
  hidden:false,handlers:new Map(),createElement:()=>new Element(),
  addEventListener(k,h){this.handlers.set(k,h)},getElementById:id=>nodes.get(id)};
 const links=['world63PhoneLink','streetPhoneDialog','streetPhoneFrame'];
 for(const id of links){
  assert.ok(html.includes('id="'+id+'"'),'missing packed map node '+id);const el=new Element();el.setAttribute('id',id)
 }
 dialog=nodes.get('streetPhoneDialog');
 const button=(label,run)=>{const b=new Element(label);b.addEventListener('click',run);return b};
 let sessionRejected=false;
 const society={visualReturnScope:()=>data.visualReturnScope,sessionRejected:()=>sessionRejected,live:()=>true,
  compete:command=>{operations.push(['POST',api]);return f.post(u,api,{...command,request:'fixture-real-modal-call-001'})}};
 const online={refresh:()=>{operations.push(['POST',api+'/presence']);return f.post(u,api+'/presence',{room:'street',x:coreX+166,y:coreY+236})}};
 const fetch=(path,opts)=>{
  assert.equal(path,feed);assert.equal(opts.cache,'no-store');assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');
  assert.equal(opts.method,undefined);
  operations.push(['GET',feed]);
  const original=f.request(u,path,opts);
  const hold=pendingRead;pendingRead=null;
  return last=hold?original.then(async r=>{hold.arrived();await hold.wait;return r}):original;
 };
 const install=new Function('document',between(pocket,'export const mapPoliceReasons=','// Only disclosure and UI focus.')
  .replace(/^export /gm,'')+'\nreturn installWorld63Phone;')(doc);
 const anchored=between(map,'const world63Phone=world63OwnerPlay?installWorld63Phone({',
  "\n$('streetPhone').onclick=");
 assert.equal(doc.body.hasAttribute('data-world63-owner-play'),true);
 const reconcile=new Function('document','$','button','world63OwnerPlay','mapEntryPainted','society','online','fetch','installWorld63Phone',
  anchored+'\nreturn world63Phone;')(doc,doc.getElementById,button,doc.body.hasAttribute('data-world63-owner-play'),true,society,online,fetch,install);
 const link=nodes.get('world63PhoneLink'),rec=()=>nodes.get('world63PoliceReceipt'),status=()=>nodes.get('world63PoliceStatus').textContent;
 const ctrl=label=>nodes.get('world63PolicePanel').children.flatMap(x=>[x,...x.children]).find(x=>x.textContent===label);
 return {doc,dialog,rec,status,operations,reads:()=>operations.filter(([m])=>m==='GET').length,
  async open(){link.emit('click');await last;await tick()},
  async press(label){const b=ctrl(label);assert.equal(b.disabled,false);await b.emit('click');await last;await tick()},
  startManual(){return ctrl('刷新接警记录').emit('click')},
  async change(h,wait=true){doc.hidden=h;doc.handlers.get('visibilitychange')?.();if(wait){await last;await tick()}},
  async signAs(user){u=user;data=await f.get(user,api);reconcile()},
  holdNext(){
   let arrived,release;
   const ready=new Promise(r=>{arrived=r}),wait=new Promise(r=>{release=r});pendingRead={arrived,wait};
   return {ready,release:async()=>{release();await last;await tick()}}
  }};
}

test('actual gated map phone uses one existing owner feed GET and only authentic same-game result advances on foreground',async t=>{
 const f=await world(t),p=await phone(f),money=f.money();
 assert.equal(p.doc.body.hasAttribute('data-world63-owned-game-call'),true);
 assert.equal(p.doc.handlers.has('visibilitychange'),true);
 await p.open();
 assert.equal(p.status(),pending);assert.equal(p.rec().hidden,true);
 await p.change(true);await p.change(false);assert.equal(p.reads(),1);
 await p.press('请求协助');
 assert.equal(p.rec().textContent,'请求协助 · 已记录，待核实 · 已附游戏内位置');
 assert.deepEqual(p.operations.map(x=>x[0]),['GET','POST','POST','GET']);assert.equal(f.counts(),1);
 await p.change(true);
 await p.change(true);assert.equal(p.rec().hidden,true);assert.equal(p.rec().textContent,'');assert.equal(p.reads(),2);
 await f.review();
 const head=await f.read(),beforeCount=f.counts(),hold=p.holdNext();
 await p.change(false,false);await p.change(false,false);await hold.ready;
 assert.equal(p.reads(),3);assert.equal(p.rec().hidden,true);
 await hold.release();
 assert.equal(p.rec().textContent,'请求协助 · 已完成来电初核，未派警 · 已附游戏内位置');
 assert.equal(p.status(),'已核对本人的接警回执。');
 assert.deepEqual(p.operations.map(x=>x[0]),['GET','POST','POST','GET','GET']);
 const after=await f.read();assert.equal(after.version,head.version);assert.equal(f.counts(),beforeCount);
 assert.deepEqual(after.state.trafficOrders??[],[]);assert.deepEqual(f.money(),money);
});

test('both trusted server gates are required to mark real HTML; either missing leaves old direct read and write',async t=>{
 for(const opts of [{compiled:false,setting:true},{compiled:true,setting:false}]){
  const f=await world(t,opts),p=await phone(f);
  assert.equal(p.doc.body.hasAttribute('data-world63-owned-game-call'),false);
  assert.equal(p.doc.handlers.has('visibilitychange'),false);
  await p.open();assert.equal(p.status(),'暂无你的接警记录。');
  await p.press('请求协助');assert.equal(p.rec().hidden,false);
  await p.change(true);await p.change(false);assert.equal(p.reads(),2);
  const head=await f.read();
  assert.equal(head.state.people[f.a.id].policeCall.ownReceipt,undefined);
 }
});

test('when exact provider no longer proves a prior result the open panel never restores legacy display; lifecycle switch drops late genuine result',async t=>{
 const f=await world(t),p=await phone(f);
 await p.open();await p.press('请求协助');await p.change(true);
 delete f.env.WORLD63_GAME_CALL_OWNERSHIP;
 const legacy=await f.get(f.a,feed);assert.equal(legacy.call.reason,'请求协助');assert.equal(legacy.foregroundReceipt,undefined);
 await p.change(false);assert.equal(p.reads(),3);assert.equal(p.rec().hidden,true);assert.equal(p.rec().textContent,'');
 assert.equal(p.status(),pending);await p.press('刷新接警记录');assert.equal(p.rec().hidden,true);assert.equal(p.status(),pending);
 f.env.WORLD63_GAME_CALL_OWNERSHIP=mode;
 await p.press('刷新接警记录');assert.equal(p.rec().hidden,false);
 await p.change(true);const old=p.holdNext();await p.change(false,false);await old.ready;
 await p.signAs(f.next);assert.equal(p.dialog.open,false);
 await old.release();
 await p.open();assert.equal(p.rec().hidden,true);assert.equal(p.rec().textContent,'');assert.equal(p.status(),pending);
 assert.equal(f.counts(),1);
});

test('a manual authenticated GET already in flight owns the slot across background; explicit retry works and late foreground never overrides it',async t=>{
 const f=await world(t),p=await phone(f);
 await p.open();await p.press('请求协助');
 const old=p.holdNext(),manual=p.startManual();await old.ready;
 await p.change(true,false);await p.change(false,false);assert.equal(p.reads(),3);
 await old.release();await manual;
 assert.equal(p.rec().hidden,true);assert.equal(p.status(),pending);
 await p.press('刷新接警记录');assert.equal(p.reads(),4);assert.equal(p.rec().hidden,false);
 await p.change(true);
 const returning=p.holdNext();await p.change(false,false);await returning.ready;assert.equal(p.reads(),5);
 await f.review();
 await p.press('刷新接警记录');assert.equal(p.reads(),6);
 assert.match(p.rec().textContent,/已完成来电初核/);
 await returning.release();
 assert.match(p.rec().textContent,/已完成来电初核/);
 assert.equal(f.counts(),3);
});
