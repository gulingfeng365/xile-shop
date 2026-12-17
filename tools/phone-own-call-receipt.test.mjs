import assert from 'node:assert/strict';
import test from 'node:test';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {bindPhoneOwnCallReceipt,phoneOwnCallURL} from '../site/phone-own-call-receipt.js';

const a='a'.repeat(64),b='b'.repeat(64);
const displayCall={at:420,reason:'请求协助',status:'review-completed',locationAttached:true,
 scene:'away-from-submission',completedAt:424};
const envelope=fields=>({source:'world63-own-call-receipt',access:'read-only',...fields});
const receipt=(scope=a)=>Response.json(envelope({status:'ready',actorScope:scope,paused:false,call:displayCall}));
const scope=(value=a)=>Response.json(envelope({status:'scope',actorScope:value}));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {resolve,promise}};

function handset(fetcher){
 const status={textContent:''},result={textContent:'',hidden:true},button={addEventListener(){}};
 let active=true,expire=null;
 const ui=bindPhoneOwnCallReceipt({status,result,button,fetcher,active:()=>active,
  schedule:fn=>{expire=fn;return 1},unschedule:()=>{expire=null}});
 return {status,result,button,ui,hide(){active=false;ui.clear()},show(){active=true},expire:()=>expire?.()};
}

test('the independent phone reads the existing formal receipt, but paints only after checking the present character',async()=>{
 const calls=[],check=deferred();
 const h=handset((url,options)=>{
  calls.push(url);
  assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');
  assert.equal(options.redirect,'error');
  assert.equal(options.headers['X-Xile-Map-Mode'],'national-63');
  assert.equal(options.method??'GET','GET');
  return calls.length===1?Promise.resolve(receipt()):check.promise;
 });
 const first=h.ui.refresh(),duplicate=h.ui.refresh();
 assert.equal(first,duplicate);assert.equal(h.result.hidden,true);
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(calls,[phoneOwnCallURL,phoneOwnCallURL+'&view=scope']);
 assert.equal(h.result.textContent,'');
 check.resolve(scope());assert.equal(await first,true);
 assert.match(h.result.textContent,/请求协助.*已完成来电初核，未派警.*提交时.*不在提交点附近/);
 assert.equal(h.result.hidden,false);
 h.expire();assert.equal(h.result.textContent,'');assert.equal(h.result.hidden,true);
 assert.match(h.status.textContent,/刷新/);
});

test('a changed game life or a changed sign-in cannot make an old response visible',async()=>{
 for(const different of [scope(b),new Response(null,{status:401}),scope(null)]){
  let calls=0;
  const h=handset(()=>Promise.resolve(++calls===1?receipt():different));
  assert.equal(await h.ui.refresh(),false);
  assert.equal(h.result.textContent,'');assert.equal(h.result.hidden,true);
  assert.match(h.status.textContent,/角色或登录状态已变化/);
 }
});

test('backgrounding or leaving the phone view clears the receipt and prevents a delayed lookup from winning',async()=>{
 const late=deferred();let calls=0;
 const h=handset(()=>Promise.resolve(++calls===1?late.promise:calls===2?receipt():scope()));
 const first=h.ui.refresh();
 h.hide();late.resolve(receipt());
 assert.equal(await first,false);assert.equal(calls,1);assert.equal(h.result.hidden,true);
 h.show();assert.equal(await h.ui.refresh(),true);assert.equal(h.result.hidden,false);
 h.hide();assert.equal(h.result.textContent,'');assert.equal(h.status.textContent,'');
});

test('nonformal, ineligible or empty read results never show a nearby report as the caller’s receipt',async()=>{
 for(const [payload,callsExpected,match] of [
  [{paused:false,atScene:true,call:displayCall,reports:[{detail:'irrelevant'}]},1,/无法核对/],
  [envelope({status:'new-player'}),1,/创建角色/],
  [envelope({status:'ready',actorScope:a,paused:true,call:null}),2,/暂无/]
 ]){
  let calls=0;
  const h=handset(()=>Promise.resolve(++calls===1?Response.json(payload):scope()));
  await h.ui.refresh();
  assert.equal(calls,callsExpected);
  assert.equal(h.result.hidden,true);assert.equal(h.result.textContent,'');
  assert.match(h.status.textContent,match);
 }
});

test('the actual namespaced handler projects only the authenticated caller, verifies generation, and rejects writes',async()=>{
 const who='fixture-session-owner',at=1_800_000,version=3,callRoom='private-game-room:2';
 const saved={
  now:at,people:{[who]:{generation:1,policeCall:{at:at-500,kind:'help',number:4,location:{room:callRoom,x:271,y:-59}}},
   'synthetic-neighbor':{policeCall:{at:at-400,kind:'property',location:{room:'irrelevant',x:333,y:335}}}},
  firms:Array.from({length:63*12},(_,i)=>({city:Math.floor(i/12),sector:i%12})),
  legalEvents:[{detail:'legacy-visible-marker'}],courtCalls:[{witness:who,number:990}]
 };
 const queries=[];
 const db={prepare(sql){
  queries.push(sql);
  assert.ok(!/^\s*(?:INSERT|UPDATE|DELETE|REPLACE)\b/i.test(sql));
  const reply=(fn)=>({
   bind(...args){return {first:async()=>fn(...args)}},
   first:async()=>fn()
  });
  if(sql.includes('SELECT s.user_id FROM sessions'))return reply(hash=>{
   assert.match(hash,/^[a-f0-9]{64}$/);return {user_id:who}
  });
  if(sql.includes('SELECT u.id AS uid, b.deposit, b.frozen, w.version'))return reply(uid=>{
   assert.equal(uid,who);return {uid:who,deposit:900,frozen:0,version,processed_ms:at,law_revision:2}
  });
  if(sql.includes('FROM society_world UNION ALL SELECT'))return {all:async()=>({results:[{version,body:JSON.stringify(saved)}]})};
  if(sql.includes('SELECT request_id,command,world_ms FROM society_receipts'))return reply(()=>({
   command:'initial-national-world',request_id:'national-initial-world.formal.v2',world_ms:1_000_000
  }));
  if(sql.includes('SELECT room,x,y,alias FROM society_presence'))return reply(uid=>{
   assert.equal(uid,who);return {room:callRoom,x:273,y:-58,alias:'fixture-only-presence'}
  });
  if(sql.includes('WITH player(body) AS'))return reply(uid=>{
   assert.equal(uid,who);return {kind:'object',generation_type:'integer',generation:saved.people[who].generation}
  });
  assert.fail('unexpected query: '+sql);
 }};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:db,
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:at,motionMs:1900,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3})}};
 const entry=world63OwnerEntry({}),origin='https://fixture.invalid';
 const request=(path,method='GET',signed=true)=>entry.fetch(new Request(origin+path,{method,headers:{
  'X-Xile-Map-Mode':'national-63',Origin:origin,...(signed?{Cookie:'__Host-xile_session=synthetic-test-cookie'}:{})
 }}),env);
 const first=await request(phoneOwnCallURL+'&actor=synthetic-neighbor');
 assert.equal(first.status,200);
 assert.equal(first.headers.get('Cache-Control'),'private, no-store');
 const body=await first.json();
 assert.equal(body.source,'world63-own-call-receipt');assert.equal(body.status,'ready');
 assert.match(body.actorScope,/^[a-f0-9]{64}$/);
 assert.deepEqual(body.call,{at:at-500,reason:'请求协助',status:'awaiting-review',locationAttached:true,scene:'near-submission'});
 assert.ok(!JSON.stringify(body).includes(callRoom));
 assert.ok(!JSON.stringify(body).includes('legacy-visible-marker'));
 assert.deepEqual(Object.keys(body).sort(),['access','actorScope','call','paused','source','status']);
 const oldCount=queries.length;
 const check=await (await request(phoneOwnCallURL+'&view=scope')).json();
 assert.deepEqual(check,envelope({status:'scope',actorScope:body.actorScope}));
 assert.ok(!queries.slice(oldCount).some(sql=>sql.includes('SELECT room,')||sql.includes('UNION ALL')));
 saved.people[who].generation=2;
 assert.notEqual((await (await request(phoneOwnCallURL+'&view=scope')).json()).actorScope,body.actorScope);
 const n=queries.length,post=await request(phoneOwnCallURL,'POST');
 assert.equal(post.status,405);assert.equal(post.headers.get('Allow'),'GET');
 assert.equal((await request(phoneOwnCallURL,'GET',false)).status,401);
 assert.equal(queries.length,n,'neither a write nor a guest may reach world data');
});
