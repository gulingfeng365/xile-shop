import test from 'node:test';
import assert from 'node:assert/strict';
import {regionalView,countVisible} from '../src/interest.mjs';
import {RegionSubscriptions} from '../src/subscriptions.mjs';
import {regionKey} from '../src/access.mjs';
import {Handoff} from '../src/handoff.mjs';
import {Region} from '../src/region.mjs';
import {greet,member,testMap,intent} from '../fixtures/connection.mjs';
import {temporaryFence} from '../fixtures/fence.mjs';

const key=p=>regionKey(p,testMap);
const projection=(p,n,at)=>({number:n,expires:at+1500,full:true,base:0,remove:[],up:p});
const discard=()=>({send(){},close(){}});

test('shared subscription leases expire, repair once, reject late callbacks and release on access change',()=>{
 let time=0;
 const p=member('first',{x:6012}),a={actor:p},b={actor:{...p,alias:'second'}};
 const remote=member('remote',{x:6400});
 const sinks=new Map(),repairs=[];
 const feed=new RegionSubscriptions({key:key(p),bounds:testMap,now:()=>time,
  bind:({key,publish})=>{sinks.set(key,publish);return ()=>sinks.delete(key)},repair:k=>repairs.push(k)});
 assert.ok(feed.track(a));assert.ok(feed.track(b));
 assert.equal(sinks.size,1);
 const publish=sinks.get(key(remote));
 assert.ok(publish(projection([remote],1,time)));
 assert.equal(feed.peers(a,time).get(remote.alias),remote);
 time=1501;assert.equal(feed.peers(a,time).size,0);assert.equal(feed.peers(b,time).size,0);
 assert.equal(repairs.length,1);
 assert.ok(publish(projection([remote],2,time)));
 assert.equal(feed.peers(a,time).size,1);
 assert.equal(publish({...projection([remote],5,time),full:false,base:4}),false);
 assert.equal(feed.peers(a,time).size,0);assert.equal(repairs.length,2);
 assert.ok(publish(projection([remote],6,time)));
 a.actor={...p,room:'home:2',x:12,y:34};assert.equal(feed.track(a),false);
 assert.equal(sinks.size,1);feed.forget(b);assert.equal(sinks.size,0);
 assert.equal(publish(projection([remote],7,time)),false);
 assert.equal(feed.mirror.watermark.size,0);
 assert.equal(feed.requested.size,0);
});

test('failed neighbour setup closes only the affected connection, revoked peers cannot survive a direct snapshot',()=>{
 const p=member('first',{x:52,y:100}),grants=new Set([p.alias,'second','third']);
 const feed=new RegionSubscriptions({key:key(p),bounds:testMap,now:()=>0,bind:()=>{throw Error('unavailable')}});
 const r=new Region({key:key(p),bounds:testMap,current:q=>grants.has(q.alias),wall:()=>0,now:()=>0,
  ...regionalView({bounds:testMap,visible:()=>true,priority:()=>false,feed})});
 const open=p=>{const c=r.connect(p,discard());r.receive(c,JSON.stringify(greet));return c};
 const a=open(p),b=open({...p,alias:'second'}),denied=open({...p,x:6100,alias:'third'});
 assert.equal(denied.closed,true);assert.ok(!a.closed&&!b.closed);
 assert.equal(feed.mirror.sources.size,0);
 r.snapshot(a);assert.ok(a.views.has('second'));
 grants.delete('second');r.snapshot(a);
 assert.equal(b.closed,true);assert.equal(a.views.size,0);
 r.stop();assert.equal(feed.requested.size,0);
});

test('500 marchers turn, stop and return through four cells, reconnect and disperse; crossing teams keep separate signs',
 {timeout:90000},async t=>{
 // Route points are authoritative test inputs, not a new production route
 // generator. A full service would supply the same permissions and CAS.
 const areas=new Map(),actors=new Map(),owners=new Map(),links=new Map();
 let time=1000,transfers=0,peak=0,rejoined=0,views=0;
 const now=()=>time,center=testMap.cell*2;
 const maySee=(a,b)=>a.route===b.route&&a.placardAccess;
 function area(p){
  const id=key(p);
  if(areas.has(id))return areas.get(id);
  const sinks=new Map();links.set(id,sinks);
  const feed=new RegionSubscriptions({key:id,bounds:testMap,now,bind:({key,publish})=>{
   assert.ok(!sinks.has(key));sinks.set(key,publish);return ()=>sinks.delete(key);
  }});
  const r=new Region({key:id,bounds:testMap,now,wall:now,current:p=>owners.get(p.alias)?.current(p),
   ...regionalView({bounds:testMap,feed,maxDetail:16,visible:(_,q)=>!!q.allowed,priority:()=>false,activityVisible:maySee})});
  const a={r,feed,sinks};
  areas.set(id,a);return a;
 }
 function open(p,resume=false){
  const {r}=area(p),c=r.connect(p,discard());
  assert.ok(r.receive(c,JSON.stringify(resume?{...greet,type:'resume'}:greet)));
  actors.set(p.alias,{r,c});
 }
 function publish(number){
  const byArea=new Map();
  for(const [id,{r}] of areas)byArea.set(id,[...r.members.values()].map(c=>({...c.actor})));
  for(const {sinks} of areas.values())for(const [id,publish] of sinks){
   assert.ok(publish(projection(byArea.get(id)??[],number,time)));
  }
 }
 for(let i=0;i<500;i++){
  const route=i%2?'east':'west';
  const p=member('u'+i,{route,flag:route,placard:route+'-sign',placardAccess:true,
   x:center+(i%2?-1:1)*(-900+(i%50-25)*11),y:center-800+Math.floor(i/50)*21});
  owners.set(p.alias,temporaryFence(p));open(p);
 }
 let seq=0;
 const check=()=>{
  publish(++seq);
  let total=0,subscribers=0;
  for(const {r,feed} of areas.values()){
   total+=r.members.size;subscribers+=feed.requested.size;
   assert.ok(feed.stats.highWater<=8);
   // At each stop sample observers on both sides of the crossing.
   for(const c of [...r.members.values()].slice(0,3)){
    assert.ok(r.snapshot(c));views++;
    assert.equal(countVisible(c.views),499,'view at '+seq+' for '+c.actor.alias);
    for(const t of c.views.values()){
     if(t.kind==='density')continue;
     assert.equal(t.flag,maySee(c.actor,actors.get(t.alias).c.actor)?c.actor.route:undefined);
    }
    c.seen=c.number;
   }
  }
  assert.equal(total,500);assert.equal(subscribers,total);
 };
 check();
 const stops=[[-500,-600],[0,-600],[520,-600],[950,-600],[950,-600],[950,-200],[950,100],[950,480],
   [950,480],[950,100],[950,-200],[950,-600],[520,-600],[0,-600],[-500,-600],[-900,-800]];
 let from=[-900,-800],paused=0;
 const trace=[];
 for(const [x,y] of stops){
  const n=Math.max(1,Math.ceil(Math.hypot(x-from[0],y-from[1])/16));
  for(let j=1;j<=n;j++)trace.push([from[0]+(x-from[0])*j/n,from[1]+(y-from[1])*j/n]);
  from=[x,y];
 }
 for(const [dx,dy] of trace){
  time+=100;let crossed=0,moved=0;
  for(const [alias,{r,c}] of actors){
   const i=Number(alias.slice(1)),a=c.actor,owner=owners.get(alias);
   const next={...a,x:center+(i%2?-1:1)*(dx+(i%50-25)*11),y:center+dy+Math.floor(i/50)*21};
   const distance=Math.hypot(next.x-a.x,next.y-a.y);
   assert.ok(distance<=16.0001,'walk speed');
   if(distance)moved++;
   if(seq%25===0)assert.ok(r.receive(c,JSON.stringify({type:'ping',generation:c.generation,last:c.number,nonce:seq})));
   if(key(next)===r.key){c.actor=next;assert.ok(area(next).feed.track(c));continue}
   assert.ok(area(a).sinks.has(key(next)),'target should already be watched');
   next.version++;next.owner++;
   const h=new Handoff({owner,check:()=>true,drain:async()=>owner.peek().mark,stage:async({intent,mark})=>{
    assert.ok(c.frozen&&!owner.writable(a)&&!owner.writable(next));return {token:intent.token,area:key(next),mark};
   }});
   assert.equal(await h.move(r,c,next),'transferred');
   assert.ok(c.closed&&!owner.writable(a)&&owner.writable(next));
   assert.equal(r.receive(c,JSON.stringify(intent(c,1))),false);
   assert.equal(actors.get(alias).c.actor.route,next.route);
   open(next,true);transfers++;crossed++;
  }
  // Mid-route replace five connections. No second enrollment or membership.
  if(seq===Math.floor(trace.length/2))for(let i=0;i<5;i++){
   const {r,c}=actors.get('u'+i);r.close(c);
   open({...c.actor},true);assert.ok(c.closed);rejoined++;
  }
  if(!moved)paused++;
  peak=Math.max(peak,crossed);
  check();
 }
 const {r,c}=actors.get('u1');
 c.actor.placardAccess=false;r.snapshot(c);
 for(const v of c.views.values())assert.equal(v.flag,undefined);
 assert.equal(areas.size,4);assert.equal(transfers,2000);assert.ok(peak<=50);assert.equal(paused,2);
 time+=13000;
 let opens=0,closes=0;
 for(const {r,feed,sinks} of areas.values()){
  r.expire();opens+=feed.stats.open;closes+=feed.stats.close;
  assert.equal(r.members.size+r.connections.size+r.deferred.size,0);
  assert.equal(feed.requested.size+feed.mirror.sources.size+feed.mirror.watermark.size+sinks.size,0);
  assert.equal(feed.cached,null);
 }
 assert.equal(opens,closes);assert.ok(![...links.values()].some(q=>q.size));
 t.diagnostic(JSON.stringify({steps:trace.length,paused,transfers,peak,rejoined,views,opens,closes,liveAfterLease:0}));
});
