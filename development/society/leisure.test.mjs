import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {presence} from './presence.mjs';
import worker,{processWorld} from './worker.mjs';
import {act,advance,create} from './model.mjs';
import {hobbies,favorite} from '../../site/city2d-leisure.js';
import {identity,locate,second,day} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';

const spot={x:160,y:200,room:'street'};
test('Local invitations respect consent, exact room, fresh presence and the invitation timestamp',async t=>{
 // The Worker checks peer freshness against wall time, independently of
 // the activity deadline. CPU time spent preparing the world is not a tick.
 let wall=Date.now();
 t.mock.method(Date,'now',()=>wall);
 const env=sandbox();t.after(()=>env.db.close());
 let now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const a=await guest(env.db),b=await guest(env.db),c=await guest(env.db);
 const ping=(u,where=spot)=>presence(env.XILE_DB,u.id,where,Date.now(),now);
 const send=(u,op,index=0,more={})=>processWorld(env,u.id,{type:'leisure',op,index,request:crypto.randomUUID(),...more});
 const {alias}=await ping(a);await ping(b);
 await send(a,'solo');
 const invite={alias,until:now+40*second};
 assert.equal((await ping(b)).nearby[0].joinUntil,undefined);
 await assert.rejects(send(b,'join',0,invite),/附近/);
 await send(a,'host');
 const peer=(await ping(b)).nearby[0];
 assert.equal(peer.joinUntil,invite.until);
 assert.equal(peer.hobby,0);
 assert.ok(!peer.album&&!peer.skills);
 await ping(b,{...spot,x:650});
 await assert.rejects(send(b,'join',0,invite),/附近/);
 await ping(b,{...spot,room:'shop:1'});
 await assert.rejects(send(b,'join',0,invite),/附近/);
 wall+=3500;
 await ping(b);
 await assert.rejects(send(b,'join',0,invite),/附近/);
 await ping(a);
 wall+=3499;
 await ping(b);
 await assert.rejects(send(b,'join',0,{alias,until:1}),/切换/);
 await send(b,'join',0,invite);
 await ping(c);
 await assert.rejects(send(c,'join',0,invite));
 for(const u of [a,b]){
  const book=(await processWorld(env,u.id)).me.leisure;
  assert.equal(book.skills[0].days,1);
  assert.equal(book.skills[0].together,1);
  assert.match(book.album[0].line,/旅伴/);
 }
 now+=41*second;
 assert.equal((await ping(b)).nearby[0].hobby,undefined);
});
test('Neighbors have stable interests and remember the project beyond chat',()=>{
 const s=create(3600000),resident='ginkgo-0',index=favorite(identity(resident).seed);
 const map=expand(region(simulate(0)),0,()=>{});
 // Work and street positions differ between the small and national maps.
 // Re-sample the resident at the current clock after the activity ends.
 const beside=()=>{
  const {x,y,room}=locate(map,identity(resident),s.now,[],s.routines);
  assert.equal(room,'street');
  const point=[[-22,0],[22,0],[0,-22],[0,22]].map(([dx,dy])=>({x:x+dx,y:y+dy,room}))
   .find(p=>!blocker(room,p.x,p.y,map,true));
  assert.ok(point,'expected a walkable spot beside the resident');
  return point;
 };
 const play=(op,i=index,where=beside())=>act(s,'a',{type:'outing',op,index:i,resident},null,where);
 const far=beside();
 assert.throws(()=>play('hobby',index,{...far,x:far.x+520}),/走远/);
 assert.throws(()=>play('hobby',(index+1)%8),/爱好/);
 play('hobby');
 const me=s.people.a;
 assert.equal(s.routines[resident].hobby,index);
 assert.match(me.leisure.album[0].line,/小禾/);
 advance(s,s.now+13*second);
 play('chat');
 assert.match(me.streetBonds[resident].souvenir,/一起/);
});
test('Eight interests, a bounded diary and daily progression without currency inflation',()=>{
 const s=create(0);
 for(let d=0;d<3;d++){
  for(let index=0;index<hobbies.length;index++){
   for(let i=0;i<2;i++)assert.equal(act(s,'a',{type:'leisure',op:'solo',index},null,spot),0)
  }
  advance(s,s.now+day);
 }
 assert.equal(s.people.a.leisure.album.length,12);
 for(const q of Object.values(s.people.a.leisure.skills))assert.equal(q.days,3);
});

test('the host chooses an actual project, and joining after local midnight records the same project',async t=>{
 const wall=Date.now();
 t.mock.method(Date,'now',()=>wall);
 const env=sandbox();t.after(()=>env.db.close());
 let now=10*day-28800000-10000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const host=await guest(env.db),visitor=await guest(env.db);
 const origin='http://127.0.0.1';
 const url=origin+'/api/world/society';
 const http=(actor,body)=>worker.fetch(new Request(url,{
  ...(body?{method:'POST',body:JSON.stringify({type:'leisure',index:0,...body})}:{}),
  headers:{origin,'content-type':'application/json',cookie:'trial_id='+actor.token}
 }),env);
 const ok=async(actor,body)=>{const r=await http(actor,body);assert.equal(r.status,200,await r.clone().text());return r.json()};
 const {alias}=await presence(env.XILE_DB,host.id,spot,Date.now(),now);
 const theme=hobbies[0].projects[1],other=hobbies[0].projects[2];
 assert.equal((await http(host,{op:'host',theme:'并无此主题',request:'hobby-invalid'})).status,409);
 await ok(host,{op:'host',theme:other,request:'hobby-earlier'});
 const seen=(await presence(env.XILE_DB,visitor.id,spot,Date.now(),now)).nearby.find(p=>p.alias===alias);
 assert.equal(seen.hobbyTheme,other);
 await ok(host,{op:'host',theme,request:'hobby-chosen'});
 const until=now+40*second;
 assert.equal(seen.joinUntil,until);
 now+=20000; // Midnight in the game, not a clock jump for one player.
 await presence(env.XILE_DB,host.id,spot,Date.now(),now);
 const before=(await presence(env.XILE_DB,visitor.id,spot,Date.now(),now)).nearby.find(p=>p.alias===alias);
 assert.equal(before.hobbyTheme,theme);
 assert.equal(before.skills,undefined);
 assert.equal(before.album,undefined);
 const join={op:'join',alias,until,request:'hobby-joining'};
 assert.equal((await http(visitor,{...join,theme:other})).status,409);
 const joined=await ok(visitor,{...join,theme});
 assert.equal(joined.me.leisure.active.theme,theme);
 assert.match(joined.me.leisure.album[0].line,new RegExp(theme));
 assert.equal((await ok(visitor,{...join,theme})).replay,true);
 const act=(await ok(host)).me.leisure;
 assert.equal(act.active.theme,theme);
 assert.match(act.album[0].line,new RegExp(theme));
 assert.equal(act.active.open,false);
 const after=(await presence(env.XILE_DB,visitor.id,spot,Date.now(),now)).nearby.find(p=>p.alias===alias);
 assert.equal(after.hobbyTheme,undefined);
 assert.equal(after.joinUntil,undefined);
});
