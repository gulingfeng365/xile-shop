// Original school bookshelf -> server school/read -> fresh private world read.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {libraryPanel,stacks,volume} from '../../site/city2d-reading.js';

const init=Date.UTC(2023,10,14,15,59,50),origin='https://reading-proof.invalid',api='/api/world/world63/society';
const gameDay=t=>Math.floor((t+28800000)/86400000);
function node(textContent=''){
 return {textContent,children:[],hidden:false,disabled:false,parent:null,
  get childElementCount(){return this.children.length},
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}},
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes)},
  contains(n){return this===n||this.children.some(c=>c.contains(n))},
  replaceWith(n){
   assert.ok(this.parent);
   const parent=this.parent;parent.children.splice(parent.children.indexOf(this),1,n);
   n.parent=parent;this.parent=null
  }}
}

async function world(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const owner=await guest(db),second=await guest(db),state=create(init);
 let now=init,sequence=0;
 for(const [i,user] of [owner,second].entries()){
  for(const person of ['self','child'])act(state,user.id,{type:'school',op:'enroll',person,target:0});
  Object.assign(state.people[user.id],{cid:'fixture-school-reader-'+i,generation:2});
 }
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:2400+(now-init)*1.5,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,init-60_000),...writeState(XILE_DB,state,1)]);
 async function send(user=owner,suffix='',command,expected=200){
  const worker=world63OwnerEntry({});
  const res=await worker.fetch(new Request(origin+api+suffix,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(command?{method:'POST',body:JSON.stringify(suffix==='/presence'?command:{...command,request:'library-qa-'+(++sequence)})}:{})
  }),env);
  const ans=await res.json();assert.equal(res.status,expected,JSON.stringify(ans.error));
  assert.match(res.headers.get('Cache-Control'),/no-store/);
  return ans
 }
 const presence=(user,index)=>send(user,'/presence',{room:'school:3',x:stacks[index].x,y:stacks[index].y});
 const funds=()=>db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
 return {owner,second,send,presence,funds,head:()=>readState(XILE_DB),advance(ms){now+=ms}};
}

function ui(f,viewer,data,index=0,beforePresence){
 let current=data,scope=data.visualReturnScope,activeUser=viewer,posts=0,res;
 const nodes=Object.fromEntries(['title','body','rides','visit'].map(id=>[id,node()]));
 const modal={open:false,showModal(){this.open=true}};
 const button=(label,onclick)=>Object.assign(node(label),{onclick});
 const oldDocument=globalThis.document;
 globalThis.document={getElementById:id=>nodes[id],createElement:()=>node()};
 try{
  libraryPanel({lot:{plotId:'school'},index,modal,button,
   society:{visualReturnScope:()=>scope,tradeSnapshot:()=>current,compete:async cmd=>{
    posts++;res=await f.send(activeUser,'',cmd);current=res;return res
   }},online:{refresh:async()=>{
    if(beforePresence)await beforePresence(s=>{current=s});
    return f.presence(activeUser,index)
   }}});
 }finally{globalThis.document=oldDocument}
 const run=async control=>{
  assert.ok(control,controls().map(n=>n.textContent).join(' | '));
  const before=globalThis.document;
  globalThis.document={getElementById:id=>nodes[id],createElement:()=>node()};
  try{return await control.onclick()}finally{globalThis.document=before}
 };
 const controls=()=>nodes.rides.children,texts=()=>controls().map(n=>n.textContent);
 const book=volume(index,gameDay(data.now),0);
 return {run,controls,texts,book,posts:()=>posts,result:()=>res,
  answer:()=>run(controls().find(b=>b.textContent===book.choices[book.correct])),
  save:person=>controls().find(b=>b.textContent==='记入'+person+'的读书笔记'),
  switchTo(user,next){activeUser=user;current=next;scope=next.visualReturnScope}
 };
}

test('an authentic saved note appears after reopening the original bookshelf and removes the same-day repeat',async t=>{
 const f=await world(t),owner=f.owner;
 const base=await f.send(),funds=f.funds();
 assert.ok(base.visualReturnScope);
 const session=ui(f,owner,base);await session.answer();await session.run(session.save('本人'));
 assert.equal(session.posts(),1);assert.equal(session.result().visualReturnScope,undefined,'original successful POST lacks GET scope');
 assert.equal(session.result().me.students.self.reading.title,session.book.title);
 assert.equal(session.result().me.energy,base.me.energy-2);
 const [fresh,other]=await Promise.all([f.send(),f.send(f.second)]);
 assert.equal(fresh.me.cid,base.me.cid);assert.equal(fresh.me.generation,base.me.generation);
 assert.equal(fresh.visualReturnScope,base.visualReturnScope);
 assert.equal(fresh.me.students.self.coursework[0].read,1);
 assert.deepEqual(f.funds(),funds);
 const reopened=ui(f,owner,fresh,1);
 assert.ok(reopened.texts().includes('本人今天已记读书笔记：《'+session.book.title+'》'));
 assert.ok(session.texts().includes('本人今天已记读书笔记：《'+session.book.title+'》'),'committed POST is reflected immediately');
 await reopened.answer();assert.equal(reopened.save('本人'),undefined);
 assert.ok(reopened.save('孩子'));assert.equal(reopened.posts(),0);
 const different=ui(f,f.second,other,1);
 assert.ok(!different.texts().some(n=>n.includes('今天已记')));
 await different.answer();assert.ok(different.save('本人'));
 f.advance(20_000);await f.send(owner,'',{type:'school',op:'review',person:'self'});
 const next=await f.send();
 assert.ok(gameDay(next.now)>gameDay(fresh.now));
 assert.equal(next.me.students.self.reading.day,gameDay(base.now),'yesterday’s original record stays');
 const tomorrow=ui(f,owner,next);assert.ok(!tomorrow.texts().some(n=>n.includes('今天已记')));
 await tomorrow.answer();assert.ok(tomorrow.save('本人'));assert.equal(tomorrow.posts(),0);
});

test('a fresh same-role read during the existing presence step suppresses a duplicate pending from an open menu',async t=>{
 const f=await world(t),base=await f.send();
 let newSnapshot;
 const pending=ui(f,f.owner,base,0,async accept=>accept(newSnapshot));
 await pending.answer();
 const existing=ui(f,f.owner,base);await existing.answer();await existing.run(existing.save('本人'));
 newSnapshot=await f.send();const before=await f.head();
 await pending.run(pending.save('本人'));
 assert.equal(pending.posts(),0,'the old UI attempted a redundant server command');
 assert.ok(pending.texts().includes('本人今天已记读书笔记：《'+existing.book.title+'》'));
 assert.equal((await f.head()).version,before.version);
});

test('switching ordinary roles leaves public quiz intact but a prior role’s save control sends nothing',async t=>{
 const f=await world(t),old=await f.send(),newRole=await f.send(f.second);
 const panel=ui(f,f.owner,old);await panel.answer();
 const oldControl=panel.save('本人');assert.ok(oldControl);
 panel.switchTo(f.second,newRole);
 const before=await f.head();await panel.run(oldControl);
 assert.equal(panel.posts(),0);
 const after=await f.send(f.second);assert.equal(after.me.students.self.reading,undefined);
 assert.equal((await f.head()).version,before.version);
 const reopened=ui(f,f.second,after);await reopened.answer();assert.ok(reopened.save('本人'));
});
