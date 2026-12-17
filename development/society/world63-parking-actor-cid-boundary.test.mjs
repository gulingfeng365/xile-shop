import assert from 'node:assert/strict';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63CutoverRouter} from './world63-cutover-router.mjs';

const origin='https://parking-cid-fixture.invalid',path='/api/world/world63/society';
const at=1802479753842;
test('official private actor projection reads CID only from the current session UID row and never invents one',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox();t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:Math.floor(at/50),revision:1,rate:1.5,paused:false,protocol:'world63-dual-phase-v1'})}});
 const owner=await guest(env.db,100),legacy=await guest(env.db,100),other=await guest(env.db,100);
 const state=create(at),first={cid:'fixture-duplicate-across-rows',generation:2};
 state.people[owner.id]={...newBlankPlayer(),...first};
 state.people[other.id]={...newBlankPlayer(),...first};
 state.people[legacy.id]=newBlankPlayer(); // official signup's blank shape has no CID
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(at);
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 const front=world63CutoverRouter(world63OwnerEntry({}));
 const get=(actor,query='')=>front.fetch(new Request(origin+path+query,{
  headers:{'X-Xile-Map-Mode':'national-63',...(actor?{Cookie:'__Host-xile_session='+actor.token}:{})}
 }),env);
 const view=async(actor,query)=>{
  const r=await get(actor,query);
  assert.equal(r.status,200,await r.clone().text());
  assert.match(r.headers.get('cache-control'),/private/);
  return r.json();
 };
 const protectedBefore=env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all();
 const a=await view(owner),b=await view(other),l=await view(legacy,'?cid='+encodeURIComponent(first.cid));
 assert.equal((await get(null)).status,401);
 assert.equal(a.me.cid,first.cid);
 assert.equal(b.me.cid,first.cid,'CID alone cannot identify a rights owner across account rows');
 assert.notEqual(a.visualReturnScope,b.visualReturnScope);
 assert.equal(Object.hasOwn(l.me,'cid'),false,'a missing persisted CID remains missing');
 const next=await readState(env.XILE_DB);
 next.state.people[owner.id].cid='fixture-different-current-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,next.state,2,next.previous));
 const changed=await view(owner,'?uid='+encodeURIComponent(other.id)+'&cid='+encodeURIComponent(first.cid));
 assert.equal(changed.worldVersion,2);
 assert.equal(changed.me.cid,'fixture-different-current-cid','the current persisted session-bound row wins');
 assert.equal(changed.me.generation,a.me.generation);
 assert.equal(changed.visualReturnScope,a.visualReturnScope,'legacy visual namespace cannot stand in for exact CID');
 assert.equal((await view(other)).me.cid,first.cid);
 assert.deepEqual(env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),protectedBefore);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
});
