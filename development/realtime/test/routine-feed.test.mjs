import test from 'node:test';
import assert from 'node:assert/strict';
import {identity,locate} from '../../../site/city2d-routine.js';
import {view,quote} from '../../society/model.mjs';
import {roads} from '../fixtures/road.mjs';
import {ownerFixture} from '../fixtures/owner.mjs';
import {isolated,member,testMap} from '../fixtures/connection.mjs';
import {Interest,countVisible,regionalView} from '../src/interest.mjs';
import {routineFeed} from '../src/routine-feed.mjs';

const buying=1700034320000,inside=1700035880000,npc='ginkgo-0',map=roads();
const where=ms=>locate(map,identity(npc),ms,[],{});
const spot=q=>({x:Math.round(q.x),y:Math.round(q.y),room:q.room,vehicle:false});
const id=()=>crypto.randomUUID();
async function ok(res){
 const r=await res,q=await r.json();
 assert.equal(r.status,200,q.error||'request refused');return q;
}
function watching(q,opts={}){
 const p=member('viewer',spot(q)),h=isolated(p),c=h.join(p);
 const feed=routineFeed(c,{map,bounds:testMap,current:c=>h.region.check(c,h.region.now()),
  permitted:(p,id)=>id===npc,...opts});
 return {h,c,feed};
}
const snapshot=(worldMs,version=1)=>({world:'world63',epoch:'trial',worldMs,version,companies:[],changes:{}});
const ids=[npc,npc,'nobody','visitor-0','local-0001-1-3'];
test('a single resident stays identical in a density cell, up close, during authorized escort and at the door',async t=>{
 const w=await ownerFixture(1,{at:buying});
 t.after(()=>w.close());
 const uid=w.users[0].id;
 const move=q=>ok(w.send(0,spot(q),'/api/world/world63/society/presence'));
 const cmd=(op,fields={})=>({type:'outing',op,resident:npc,...fields,request:id()});
 async function read(){
  const {state:s,version}=await w.read();
  return {...snapshot(s.now,version),companies:view(s,uid).firms,changes:s.routines||{},outing:s.people[uid].outing};
 }
 const way=where(buying),arrived=where(inside),{feed,c}=watching(way);
 await move(way);
 const start=await read();
 assert.equal(feed.update(start,ids),true);
 assert.equal(feed.peers().size,1);assert.equal(feed.reply(npc),'我正要去喜乐超市。');
 assert.equal(feed.follow(npc),false);
 const visible=new Interest({metre:24,visible:()=>true,priority:()=>false});
 const high=visible.project(c.actor,feed.peers(),100);
 assert.equal(high.get(npc).tier,0);
 const far=visible.project({...c.actor,x:c.actor.x-2720},feed.peers(),240);
 assert.equal(countVisible(far),1);assert.equal(far.has(npc),false);
 const back=visible.project(c.actor,feed.peers(),260);
 assert.deepEqual(back,high);
 assert.doesNotMatch(JSON.stringify([...back.values()]),/greeting|memory|reply|home|family|door|destination|firm/);
 const walk=cmd('walk');
 await ok(w.send(0,walk));
 assert.equal((await ok(w.send(0,walk))).replay,true);
 assert.ok(feed.update(await read(),ids));assert.ok(feed.follow(npc));
 assert.equal(feed.follow('other'),false);assert.equal(feed.target([]),null);
 assert.ok(feed.follow(npc));
 const accepted=await read();
 let prev=way,peak=0;
 for(let i=1;i<=50;i++){
  const ms=buying+i*10000,q=where(ms);
  assert.ok(feed.update({...accepted,worldMs:ms},ids));
  const r=feed.peers().get(npc);
  assert.equal(r.x,q.x);assert.equal(r.y,q.y);
  peak=Math.max(peak,Math.hypot(r.x-prev.x,r.y-prev.y));prev=r;
 }
 const point=feed.target([]);
 assert.equal(point.id,npc);
 const block={x:(c.actor.x+point.x)/2,y:(c.actor.y+point.y)/2,c:1,s:0,halfLength:6,halfWidth:6};
 assert.deepEqual(feed.target([block]),{id:npc,blocked:true});
 assert.deepEqual(feed.target([{...block,level:'underpass'}]),point);
 assert.equal(feed.reply(npc),null);
 feed.manual();assert.equal(feed.target([]),null);
 assert.ok(feed.update({...await read(),worldMs:inside},ids));
 assert.equal(feed.peers().size,0);assert.equal(feed.reply(npc),null);
 assert.equal(feed.update(start,ids),false);assert.equal(feed.peers().size,0);
 w.clock.worldMs=inside;await move(arrived);
 const reach=cmd('arrive');
 await ok(w.send(0,reach));
 assert.equal((await ok(w.send(0,reach))).replay,true);
 const room=watching(arrived);
 assert.ok(room.feed.update(await read(),ids));
 assert.equal(room.feed.reply(npc),'我正在喜乐超市买东西。');
 assert.equal(room.feed.follow(npc),false);
 const before=await w.read(),f=before.state.firms[6],price=quote(f);
 const order=cmd('meal',{vendor:6,price});
 await ok(w.send(0,order));room.h.region.close(room.c);
 assert.equal(room.feed.peers().size,0);
 const replay=await ok(w.send(0,order));
 assert.equal(replay.replay,true);assert.equal(replay.account.deposit,2000-price);
 const resumed=watching(arrived);
 assert.ok(resumed.feed.update(await read(),ids));
 assert.equal(resumed.feed.peers().size,1);
 assert.equal(resumed.feed.reply(npc),'我现在先在这儿待一会儿。');
 const end=await w.read();
 assert.equal(end.state.firms[6].stock,f.stock-1);assert.equal(end.state.firms[6].cash,f.cash+price);
 assert.equal(end.state.people[uid].outing,undefined);
 assert.equal(w.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(uid).n,3);
 t.diagnostic(JSON.stringify({samples:50,peak,price,version:end.version}));
});

test('active permission, original wall, room and identity are checked again before speaking',()=>{
 let permitted=true;
 const {c,feed}=watching(where(buying),{permitted:()=>permitted});
 assert.ok(feed.update(snapshot(buying),[npc]));
 c.actor.y-=50;assert.equal(feed.reply(npc),null);c.actor.y+=50;
 assert.ok(feed.reply(npc));
 permitted=false;assert.equal(feed.reply(npc),null);assert.equal(feed.peers().size,0);
 permitted=true;assert.equal(feed.reply(npc),null);
 assert.ok(feed.update(snapshot(buying),[npc]));
 c.actor.life++;assert.equal(feed.reply(npc),null);assert.equal(feed.peers().size,0);
});

test('regional snapshots remove a foot projection on boarding, de-duplicate the original identity on alighting',()=>{
 let onFoot;
 const h=isolated(member('viewer',spot(where(buying))),regionalView({bounds:testMap,
  visible:()=>true,priority:()=>true,neighbours:()=>onFoot?.peers()??new Map()}));
 const c=h.join(member('viewer',spot(where(buying))));
 onFoot=routineFeed(c,{map,bounds:testMap,current:c=>h.region.check(c,h.region.now()),permitted:()=>true});
 const first=snapshot(buying);
 assert.ok(onFoot.update(first,[npc,npc]));h.region.snapshot(c);
 assert.equal(c.views.size,1);assert.ok(c.views.has(npc));
 const other=onFoot.peers();other.get(npc).x=0;
 assert.notEqual(onFoot.peers().get(npc).x,0);
 const riding={...snapshot(buying+1,2),riding:new Set([npc])};
 assert.ok(onFoot.update(riding,[npc]));h.region.snapshot(c);
 assert.equal(c.views.size,0);assert.deepEqual(c.wire.frames.at(-1).remove,[npc]);
 assert.equal(onFoot.update(first,[npc]),false);assert.equal(onFoot.peers().size,0);
 assert.ok(onFoot.update(snapshot(buying+2,3),[npc,npc]));h.region.snapshot(c);
 assert.equal(c.views.size,1);assert.ok(c.views.has(npc));
 assert.equal(onFoot.update({...snapshot(buying+3,4),epoch:'other'},[npc]),false);
 h.region.snapshot(c);assert.equal(c.views.size,0);
});
