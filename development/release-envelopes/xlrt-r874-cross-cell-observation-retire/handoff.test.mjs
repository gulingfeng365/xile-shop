import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Region} from './region.mjs';
import {createObservedAreaFanout,createObservedAreaReceiver} from './formal-observed-area.mjs';
import {regionKey} from './access.mjs';
import {bounds} from './world63.mjs';
// Exact original generated public-route geometry only, from the isolated
// signed packed map owner. Not a formal home, workplace or actual person.
const from=[7899648,8331252],to=[7899648,8331264];
const epoch='isolation',world='world63';
let now=1000,counter=0;
const fresh=(alias,xy,seq=1,owner=1,handle=alias+'-'+owner)=>({world,epoch,owner,alias,life:1,handle,room:'street',version:seq,x:xy[0],y:xy[1],expires:now+1500,active:true,allowed:true,vehicle:false,canRide:false});
const point=g=>({alias:g.alias,kind:'player',x:g.x,y:g.y,vehicle:false,seq:g.version});
const mk=(p)=>{const live=new Map(),r=new Region({key:regionKey(p,bounds),bounds,current:g=>live.get(g.alias)?.handle===g.handle&&live.get(g.alias)?.version===g.version,now:()=>now,wall:()=>now,id:()=>String(++counter)});const f=createObservedAreaFanout({region:r,bounds,current:g=>r.current(g),wall:()=>now,makeToken:()=>String(++counter)});function connect(g){live.set(g.alias,g);const frames=[],wire={bufferedAmount:0,send:s=>frames.push(JSON.parse(s)),close:()=>{}},c=r.connect(g,wire);r.receive(c,JSON.stringify({type:'hello',version:1,last:0}));assert.ok(c.ready);return {c,frames}}return {r,f,live,connect}}
const snapshot=(g,other=[])=>({source:'formal-positive-only',complete:false,displayAuthority:false,self:point(g),views:other.map(point),at:now,until:now+500,scopeDigest:'a'.repeat(64)});
function publish(z,g,other=[]){const a=z.f.reserve(g);assert.ok(a);return z.f.publish({grant:g,token:a.token,snapshot:snapshot(g,other)})}
function observe(c){const q=createObservedAreaReceiver({allowed:()=>true,currentGeneration:()=>c.c.generation,now:()=>now,transitBudget:()=>0});return {q,flush:()=>{for(const x of c.frames.splice(0))q.receive(x)}}}
test('old-cell retirement clears extant point, rejects pre-transfer reserved batch, new cell independently observes newer source; no cross-cell ghost',()=>{
 now=1000;const mover=fresh('mover',from),a=fresh('observer-a',[from[0]+12,from[1]-12]),b=fresh('observer-b',[to[0]+12,to[1]+12]);
 const old=mk(mover),newer=mk(b);assert.notEqual(old.r.key,newer.r.key);const m=old.connect(mover),oa=old.connect(a),ob=newer.connect(b),ra=observe(oa),rb=observe(ob);
 assert.equal(publish(old,mover,[a]),true);ra.flush();assert.ok(ra.q.snapshot()?.views.some(p=>p.alias==='mover'&&p.seq===1&&p.y===from[1]));
 now+=260;const pending=old.f.reserve(a);assert.ok(pending);const stale=snapshot(a,[mover]);old.live.delete(mover.alias);old.r.close(m.c,'transfer');ra.flush();assert.equal(ra.q.snapshot(),null);assert.equal(old.f.publish({grant:a,token:pending.token,snapshot:stale}),false);
 const arrive=fresh('mover',to,2,2);const m2=newer.connect(arrive);assert.equal(publish(newer,arrive,[b]),true);rb.flush();assert.ok(rb.q.snapshot()?.views.some(p=>p.alias==='mover'&&p.seq===2&&p.y===to[1]));assert.equal(old.r.members.has('mover'),false);assert.equal(m.c.closed,true);assert.equal(m2.c.closed,false);
 now+=260;assert.equal(publish(old,a,[arrive]),true);ra.flush();assert.ok(ra.q.snapshot()?.views.some(p=>p.alias==='mover'&&p.seq===2&&p.y===to[1]));assert.ok(!ra.q.snapshot()?.views.some(p=>p.alias==='mover'&&p.seq===1));
 assert.equal(publish(newer,b,[arrive]),true);rb.flush();assert.ok(rb.q.snapshot()?.views.some(p=>p.alias==='mover'&&p.seq===2));
});
test('offline/revoke old view cleared before expiry; unrelated destination view stays; source can reacquire',()=>{
 now=3000;const p=fresh('p',from),a=fresh('a',[from[0]+12,from[1]-12]);const z=mk(p),m=z.connect(p),o=z.connect(a),r=observe(o);assert.equal(publish(z,p,[a]),true);r.flush();assert.ok(r.q.snapshot());z.live.delete(p.alias);z.r.close(m.c,'access');r.flush();assert.equal(r.q.snapshot(),null);now+=260;assert.equal(publish(z,a),true);r.flush();assert.equal(r.q.snapshot().views.length,0);
});
