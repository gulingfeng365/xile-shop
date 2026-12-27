// Synthetic accounts and in-memory SQLite only. There is no return writer in this change.
import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,view} from './model.mjs';
import {presence} from './presence.mjs';
import {guest,sandbox} from './preview.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

const now=1700000000000;
const token='private-sample-only';
const hidden={proof:token,x:100,y:200};
const regular={done:false,elapsed:10,last:now,post:{until:now+5000}};
const person=()=>({bag:{},energy:80,firm:null,role:null,xp:{},history:[],review:[]});

test('private dispatch, return and receipt fields stay out of both projections without mutating the person',()=>{
 const s=create(now),p=s.people.owner={...person(),work:{...regular,policeReturn:hidden,policeDispatch:hidden},
  privatePoliceService:hidden,municipalCases:[hidden],formalSanitationClaim:hidden,privatePaidShifts:[hidden]};
 const before=structuredClone(p);
 const own=view(s,'owner',[1]),other=view(s,'peer',[1]);
 for(const result of [own,other])assert.ok(!JSON.stringify(result).includes(token));
 assert.deepEqual(own.me.work,regular);
 for(const k of ['municipalCases','formalSanitationClaim','privatePoliceService','privatePaidShifts'])
  assert.ok(!Object.hasOwn(own.me,k),k);
 assert.deepEqual(p,before);
});

test('missing, stale, null and malformed optional fields preserve the original work shape',()=>{
 const s=create(now),p=s.people.owner=person();
 const read=()=>view(s,'owner',[1]).me;
 assert.ok(!Object.hasOwn(read(),'work'));
 p.work=null;
 assert.equal(read().work,null);
 p.work={...regular};
 const publicShape=read();
 for(const key of ['policeDispatch','policeReturn']){
  for(const value of [hidden,null,false,0,'']){
   p.work={...regular,[key]:value};
   p.privatePoliceService=value;
   assert.deepEqual(read(),publicShape);
   assert.strictEqual(p.work[key],value);
   assert.strictEqual(p.privatePoliceService,value);
  }
 }
});

test('nearby appearance, signals and leave keep their existing behavior while the stored trace stays private',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const [peer,viewer]=await Promise.all([guest(env.db),guest(env.db)]);
 const room='district-1-0:1',stamp=1000,signal={room,x:210,y:210,at:now-100,kind:'test'};
 const s=create(now);s.armorySignals=[signal];
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const run=(sql,...args)=>env.db.prepare(sql).run(...args);
 run('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)',peer.id,'alias',room,200,200,0,stamp);
 const detail=JSON.stringify({item:'umbrella',playing:true,onlineSince:1,drive:hidden,registeredMotion:hidden,
  _deskPresenceProof:hidden,policeTrace:[hidden]});
 run('INSERT INTO society_outfits VALUES(?,?)',peer.id,detail);
 const read=()=>presence(env.XILE_DB,viewer.id,{room,x:205,y:205},stamp,now);
 const result=await read();
 assert.equal(result.nearby.length,1);
 const [item]=result.nearby;
 assert.equal(item.alias,'alias');assert.equal(item.item,'umbrella');assert.equal(item.playing,true);
 assert.deepEqual(result.signals,[signal]);
 assert.ok(!JSON.stringify(result).includes(token));
 for(const k of ['onlineSince','drive','registeredMotion','_deskPresenceProof','policeTrace'])assert.ok(!Object.hasOwn(item,k),k);
 const left=await presence(env.XILE_DB,viewer.id,{leave:true},stamp+1,now+1);
 assert.deepEqual(left,{nearby:[]});
 assert.equal(env.db.prepare('SELECT seen FROM society_presence WHERE actor=?').get(viewer.id).seen,0);
 assert.equal(env.db.prepare('SELECT detail FROM society_outfits WHERE actor=?').get(peer.id).detail,detail);
 assert.deepEqual((await read()).nearby,result.nearby);
});

test('authenticated owner reads keep the original feed gate and leave storage and receipts unchanged',
 {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const clock={worldMs:now,motionMs:1000,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const s=create(now),actor=await guest(env.db);
 act(s,actor.id,{type:'shop',firm:6,price:18});
 Object.assign(s.people[actor.id],{privatePoliceService:hidden,work:{...regular,policeReturn:hidden}});
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const stored=()=>env.db.prepare("SELECT body,revision FROM society_entities WHERE kind='people' AND entity_id=?").get(actor.id);
 const before=stored(),receipts=()=>env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n;
 const count=receipts(),owner=world63OwnerEntry({}),origin='https://filtered-response.invalid';
 const read=(suffix='',signed=true)=>owner.fetch(new Request(origin+'/api/world/world63/society'+suffix,
  {headers:{Origin:origin,'X-Xile-Map-Mode':'national-63',...(signed?{Cookie:'__Host-xile_session='+actor.token}:{})}}),env);
 for(const suffix of ['','?feed=police']){
  assert.equal((await read(suffix,false)).status,401);
  const res=await read(suffix);
  assert.equal(res.status,200);
  const data=await res.json();
  assert.ok(!JSON.stringify(data).includes(token));
  if(suffix){
   for(const k of ['returnAssignment','returnReceipt','reviewQueue'])assert.ok(!Object.hasOwn(data,k),k);
  }else assert.deepEqual(data.me.work,regular);
 }
 assert.equal(receipts(),count);assert.deepEqual(stored(),before);assert.ok(before.body.includes(token));
});
