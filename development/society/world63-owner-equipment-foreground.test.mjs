import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {createOwnerEquipmentRead,createOwnerEquipmentLease,createOwnerEquipmentForeground} from '../../site/city2d-owner-equipment-refresh.js';
import {superWalkPaces} from '../../site/city2d-super-walk.js';
const at='https://example.invalid/api/world/world63/society';
const pausedTime=()=>({worldMs:1802480205842,paused:true,rate:0,revision:1});
const deferred=()=>{let proceed;return {pending:new Promise(r=>{proceed=r}),proceed}};
async function fixture(t){
 const env=sandbox(),clock=pausedTime(),owner=await guest(env.db),member=await guest(env.db);
 t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XILE_OWNER_UID:owner.id});
 const insert=env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)");
 for(const who of [owner,member])insert.run(who.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,{worldMs:clock.worldMs,revision:1})).ok,true);
 Object.assign(clock,{paused:false,rate:50,revision:2});
 const worker=world63OwnerEntry([]);
 function get(token=owner.token){
  const h={'X-Xile-Map-Mode':'national-63'};
  if(token)h.Cookie='__Host-xile_session='+token;
  return worker.fetch(new Request(at,{headers:h}),env)
 }
 const setActor=(who,value)=>env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify({...newBlankPlayer(),...value}),who.id);
 return {env,clock,owner,member,get,setActor}
}
function tab(){
 let hidden=false,now=100;
 const store=new Map(),storage=()=>({getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)});
 const boot=()=>createOwnerEquipmentLease({now:()=>now,hidden:()=>hidden,storage});
 const lease=boot();
 return {lease,boot,hidden:()=>hidden,show(v){hidden=!v;lease.suspend()},age(n){now+=n},
  pace:()=>superWalkPaces(36,36,{authorized:lease.valid(),equipped:lease.equipped(),focused:!hidden,land:true,freeFoot:true,sprint:false}).manual};
}
const confirm=async(tab,get)=>{
 const res=await get();assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/private, no-store/);
 assert.equal(tab.lease.observe(await res.json(),tab.lease.epoch()),true);
 assert.equal(tab.lease.set(true),true);
};
test('fresh official foreground snapshot restores the same equipped walk while the social queue is still occupied',async t=>{
 const s=await fixture(t),page=tab();await confirm(page,s.get);
 assert.equal(page.pace(),3636);
 page.show(false);assert.equal(page.lease.equipped(),false);assert.equal(page.pace(),36);
 const previous=page.lease.epoch();page.age(63000);page.show(true);
 let busy=true,serialStarts=0,fastStarts=0;
 const serial=createOwnerEquipmentRead({ready:()=>!busy,read:()=>{serialStarts++;return s.get()}});
 const queued=serial.request();assert.equal(serialStarts,0);
 const fast=createOwnerEquipmentForeground({lease:page.lease,hidden:page.hidden,read:()=>{fastStarts++;return s.get()}});
 const renewal=fast.wake();assert.equal(fast.wake(),renewal);
 assert.equal(fastStarts,1);assert.equal(page.pace(),36,'not granted before the real signed response');
 assert.equal(await renewal,true);
 assert.equal(page.pace(),3636);assert.equal(serialStarts,0);
 assert.equal(page.lease.observe(await(await s.get()).json(),previous),false);
 busy=false;assert.equal(serial.pump(),true);await queued;
 assert.equal(s.env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
});

test('no cached, expired, signed-out, replaced, revoked, suspended or ordinary account can revive a claim',async t=>{
 const s=await fixture(t);
 const noTab=tab();
 const ordinary=createOwnerEquipmentForeground({lease:noTab.lease,hidden:noTab.hidden,read:()=>assert.fail('no prior in-memory equipped owner should GET here')});
 assert.equal(await ordinary.wake(),false);assert.equal(noTab.pace(),36);
 const normal=await(await s.get(s.member.token)).json();
 assert.equal(noTab.lease.observe(normal,noTab.lease.epoch()),false);
 assert.equal(noTab.lease.set(true),false);assert.equal(noTab.pace(),36);
 for(const [label,next] of [
  ['logout',s=>s.get(null)],
  ['denied owner role',s=>{s.env.XILE_OWNER_UID=s.member.id;return s.get()}],
  ['new generation',s=>{s.setActor(s.owner,{generation:2});return s.get()}],
  ['suspended',s=>{s.setActor(s.owner,{suspended:true});return s.get()}],
  ['paused world',s=>{s.clock.paused=true;s.clock.rate=0;s.clock.revision++;return s.get()}],
  ['expired actual session',s=>{s.env.db.prepare("UPDATE sessions SET expires_at='2000-01-01' WHERE user_id=?").run(s.owner.id);return s.get()}],
  ['another logged-in member',s=>s.get(s.member.token)]
 ]){
  const row=await fixture(t),page=tab();await confirm(page,row.get);
  assert.equal(page.boot().valid(),false,'existing stored intent is not a permission');
  page.show(false);page.age(50000);page.show(true);
  assert.equal(page.pace(),36);
  const read=createOwnerEquipmentForeground({lease:page.lease,hidden:page.hidden,read:()=>next(row)});
  assert.equal(await read.wake(),false,label);
  assert.equal(page.lease.intended(),false,label);assert.equal(page.pace(),36,label);
 }
});

test('a fresh positive request from an old visibility epoch or revoked state is discarded',async t=>{
 const s=await fixture(t),page=tab();await confirm(page,s.get);
 page.show(false);page.show(true);
 let delay=deferred();
 const fast=createOwnerEquipmentForeground({lease:page.lease,hidden:page.hidden,read:()=>delay.pending});
 const opened=fast.wake(),positive=await s.get();
 page.show(false);
 delay.proceed(positive);
 assert.equal(await opened,false);
 assert.equal(page.pace(),36);
 page.show(true);delay=deferred();
 const earlier=fast.wake(),cached=await s.get();
 page.lease.revoke();delay.proceed(cached);
 assert.equal(await earlier,false);assert.equal(page.pace(),36);
 assert.equal(page.lease.valid(),false);
});
