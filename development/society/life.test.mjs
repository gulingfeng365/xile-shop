import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {identity,locate} from '../../site/city2d-routine.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {create,advance,act,view} from './model.mjs';
import {localDay} from '../../site/city2d-leisure.js';
import {course,posting} from '../../site/city2d-life.js';
import {capitals} from '../../site/city2d-cities.js';
import {originY,width} from '../../site/city2d-region.js';
import {perform} from './life.mjs';
import {sandbox,guest} from './preview.mjs';
import worker from './worker.mjs';
import {readState} from './storage.mjs';
import {readParticipantEvents} from '../freedom/shark/world-events.mjs';
const check=(ok,msg)=>assert.ok(ok,msg),home={room:'street',x:160,y:200};
const school={room:'street',x:190,y:520};
const command=(s,op,index)=>({type:'daylife',op,index,day:localDay(s.now)});
const start=3600000;
test('Both actor kinds use identical costs, cooldowns and rewards in 30 gigs',()=>{
 for(const [city,q] of capitals.entries())for(let i=0;i<3;i++){
  const spot={room:'street',x:q.i*width+300,y:originY(q.j)+240};
  const s=create(start),npc=s.npcs[0],cash=s.treasury;
  npc.energy=70;
  const submit=(op,index)=>{
   const a=command(s,op,index);
   const amount=act(s,'guest',a,null,spot);
   const [pay]=perform(s,npc,a,spot,check);
   assert.equal(amount,pay);
   assert.equal(npc.energy,s.people.guest.energy);
   assert.deepEqual(npc.daily,s.people.guest.daily)
  };
  submit('applyGig',i);
  const job=posting(city,i,localDay(start)),n=job.labels.indexOf('交付 '+job.number+' 号');
  assert.throws(()=>submit('deliver',n));
  s.now+=300000;
  assert.throws(()=>submit('deliver',(n+1)%3));
  submit('deliver',n);
  assert.throws(()=>submit('applyGig',i));
  assert.equal(s.treasury,cash-16)
 }
});
test('Family, class and club can be played independently and carry over across days',()=>{
 const s=create(start),send=(op,i,spot)=>act(s,'guest',command(s,op,i),null,spot);
 send('call',2,school);send('later',2,school);
 assert.throws(()=>send('visit',2,school));
 assert.throws(()=>send('class',0,home));
 send('class',course(start).answer,school);
 send('club',1,school);
 assert.throws(()=>send('class',1,school));
 advance(s,start+86400000);
 send('visit',2,home);send('club',1,school);
 const p=s.people.guest;
 assert.equal(p.daily.school.credits,3);
 assert.equal(p.classTrust,1);
 assert.equal(p.daily.family[2].closeness,1);
 assert.throws(()=>send('visit',2,home));
});
test('All sectors have a single workplace decision per shift and require presence',()=>{
 for(let i=0;i<12;i++){
  const s=create(start),spot={room:'district-0-'+i+':1',x:250,y:250};
  act(s,'guest',{type:'apply',firm:i,role:0},null,spot);
  act(s,'guest',{type:'start'},null,spot);
  const send=(pos,k)=>act(s,'guest',command(s,'workEvent',k),null,pos);
  assert.throws(()=>send(home,0));
  send(spot,i%3);
  assert.equal(s.people.guest.daily.reputation,[2,1,-2][i%3]);
  assert.throws(()=>send(spot,1))
 }
});
test('Roster members initiate their own activities without a connected player',()=>{
 const s=create(start);
 advance(s,start+7*86400000);
 for(const key of ['jobs','family','career','school']){
  const count=s.npcs.filter(n=>n.daily?.[key]).length;
  assert.ok(count>0,key);
  console.log(key,count)
 }
 assert.equal(Object.keys(s.people).length,0)
});
test('Contact, invitation, early arrival and actual reunion with a resident',()=>{
 const s=create(start);
 function talk(index,where=home){
  act(s,'guest',{type:'outing',op:'topic',resident:'ginkgo-0',index},null,where)
 }
 talk(0);advance(s,s.now+250000);talk(3);advance(s,s.now+250000);talk(4);
 const agenda=()=>view(s,'guest',[0]).reunions;
 const initial=agenda();
 assert.equal(initial.total,1);
 assert.equal(initial.entries[0].resident,'ginkgo-0');
 assert.equal(initial.entries[0].state,'upcoming');
 assert.equal(initial.entries[0].at,s.now+1000000);
 assert.equal(view(s,'other-guest',[0]).reunions.total,0);
 assert.throws(()=>talk(5));
 assert.deepEqual(agenda(),initial);
 advance(s,s.now+999999);
 assert.equal(agenda().entries[0].state,'upcoming');
 advance(s,s.now+1);
 assert.equal(agenda().entries[0].state,'ready');
 assert.throws(()=>talk(5),/走远/);
 const {x,y,room}=locate(expand(region(simulate(0)),0,()=>{}),identity('ginkgo-0'),s.now,[],s.routines);
 talk(5,{x:x+15,y,room});
 const bond=s.people.guest.streetBonds['ginkgo-0'];
 assert.equal(bond.appointment,undefined);
 assert.deepEqual(agenda(),{total:0,entries:[]});
 assert.equal(bond.trust,2);
});
test('Remote reunion cancellation affects only the selected private promise',()=>{
 const s=create(start),resident='ginkgo-0';
 const talk=index=>act(s,'guest',{type:'outing',op:'topic',resident,index},null,home);
 talk(0);advance(s,s.now+250000);talk(3);advance(s,s.now+250000);talk(4);
 const before=view(s,'guest',[0]).reunions.entries[0];
 const cancel=(id,at)=>act(s,id,{type:'outing',op:'cancelReunion',resident,at},null);
 assert.throws(()=>cancel('other-guest',before.at),/约定已变更/);
 assert.throws(()=>cancel('guest',before.at+1),/约定已变更/);
 assert.equal(view(s,'guest',[0]).reunions.total,1);
 assert.equal(cancel('guest',before.at),0);
 assert.equal(view(s,'guest',[0]).reunions.total,0);
 assert.throws(()=>cancel('guest',before.at),/约定已变更/);
 advance(s,s.now+250000);
 talk(4);
 const replacement=view(s,'guest',[0]).reunions.entries[0];
 assert.notEqual(before.at,replacement.at);
 assert.throws(()=>cancel('guest',before.at),/约定已变更/);
 assert.deepEqual(view(s,'guest',[0]).reunions.entries,[replacement]);
});
test('Reunion cancellation persists through the authenticated Society API and obeys pause',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_WORLD_EVENTS='isolated';
 let worldMs=start,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,paused,rate:paused?0:50});
 const player=await guest(env.db),other=await guest(env.db);
 const request=(actor,command)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{
  ...(command?{method:'POST',body:JSON.stringify(command)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+actor.token}
 }),env);
 const resident='ginkgo-0';
 env.db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(player.id,'agenda-guest','street',home.x,home.y,0,Date.now());
 let latest;
 for(const index of [0,3,4]){
  const response=await request(player,{type:'outing',op:'topic',resident,index,request:'agenda-talk-'+index});
  latest=await response.json();
  assert.equal(response.status,200,JSON.stringify(latest.error));
  if(index!==4)worldMs+=250000;
 }
 const {at,name}=latest.reunions.entries[0];
 assert.deepEqual(latest.appointmentHistory,[]);
 const cancel={type:'outing',op:'cancelReunion',resident,at,request:'agenda-cancel'};
 const otherBefore=await (await request(other)).json();
 assert.equal(otherBefore.reunions.total,0);
 assert.deepEqual(otherBefore.appointmentHistory,[]);
 assert.equal((await request(other,cancel)).status,409);
 env.db.prepare('DELETE FROM society_presence WHERE actor=?').run(player.id);
 paused=true;
 assert.equal((await request(player,cancel)).status,409);
 assert.equal((await (await request(player)).json()).reunions.total,1);
 paused=false;
 const response=await request(player,cancel);
 assert.equal(response.status,200);
 const cancelled=await response.json();
 assert.equal(cancelled.reunions.total,0);
 assert.deepEqual(cancelled.appointmentHistory,[{name,at,status:'cancelled'}]);
 assert.equal((await (await request(player,cancel)).json()).replay,true);
 assert.equal((await (await request(player)).json()).reunions.total,0);
 const state=(await readState(env.XILE_DB)).state;
 const events=readParticipantEvents(state,player.id);
 assert.deepEqual(events.map(e=>[e.kind,e.data]),[
  ['appointment.scheduled',{resident,at}],['appointment.cancelled',{resident,at}]
 ]);
 assert.equal(events[1].parentId,events[0].id);
 assert.deepEqual(readParticipantEvents(state,other.id),[]);
 assert.deepEqual((await (await request(other)).json()).appointmentHistory,[]);
 env.SOCIETY_WORLD_EVENTS=undefined;
 assert.equal(Object.hasOwn(await (await request(player)).json(),'appointmentHistory'),false);
});
test('A reunion is recorded only when independently present at the agreed world time',async t=>{
 const env=sandbox();t.after(()=>env.db.close());env.SOCIETY_WORLD_EVENTS='isolated';
 let worldMs=start;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50});
 const actor=await guest(env.db),resident='ginkgo-0';
 const post=(body,path='')=>worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
  method:'POST',body:JSON.stringify(body),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+actor.token}
 }),env);
 const place=async({x,y,room})=>assert.equal((await post({room,x:Math.round(x),y:Math.round(y)},'/presence')).status,200);
 const talk=(index,request)=>post({type:'outing',op:'topic',resident,index,request});
 await place(home);
 for(const index of [0,3]){
  const response=await talk(index,'new-agenda-topic-'+index);
  assert.equal(response.status,200,await response.text());worldMs+=250000;
 }
 const scheduled=await talk(4,'new-agenda-book');
 assert.equal(scheduled.status,200);
 const {at,name}=(await scheduled.json()).reunions.entries[0];
 const read=async()=>(await readState(env.XILE_DB)).state;
 const early=await talk(5,'new-agenda-early');
 assert.equal(early.status,409);
 assert.equal(readParticipantEvents(await read(),actor.id).length,1);
 worldMs=at;
 const state=await read(),location=locate(expand(region(simulate(0)),0,()=>{}),identity(resident),worldMs,[],state.routines);
 await place({room:location.room,x:location.x+15,y:location.y});
 const result=await talk(5,'new-agenda-kept');
 assert.equal(result.status,200,await result.clone().text());
 const fulfilled=await result.json();
 assert.equal(fulfilled.reunions.total,0);
 assert.deepEqual(fulfilled.appointmentHistory,[{name,at,status:'kept'}]);
 assert.equal((await (await talk(5,'new-agenda-kept')).json()).replay,true);
 const events=readParticipantEvents(await read(),actor.id);
 assert.deepEqual(events.map(e=>[e.kind,e.data]),[
  ['appointment.scheduled',{resident,at}],['appointment.kept',{resident,at}]
 ]);
 assert.equal(events[1].parentId,events[0].id);
 assert.equal(events[1].worldMs,at);
});
test('Scheduled relatives play together only when they meet, with matching albums',()=>{
 const s=create(start);
 advance(s,start+3*86400000);
 let shared=0;
 for(const [i,n] of s.npcs.entries()){
  for(const [id,link] of Object.entries(n.social||{})){
   assert.equal(link.until,0);
   if(link.affinity>0){
    const partner=s.npcs[identity(id).index];
    assert.equal(partner.social['civic-'+i].affinity,link.affinity);
    assert.ok(n.leisure.album.some(a=>a.line.startsWith('和')));
    shared++
   }
  }
 }
 assert.ok(shared>0)
});
test('Peer activity requires an explicit answer from the right player in range',()=>{
 const s=create(start);
 const send=(id,op,extra={})=>{
  const other=id==='one'?'two':'one';
  act(s,id,{type:'social',op,index:2,alias:other,...extra},null,{...home,alias:id},[{actor:other,alias:other,x:170,y:205}])
 };
 send('one','invite');
 const until=s.people.two.social.one.until;
 assert.throws(()=>send('one','accept',{until}));
 assert.throws(()=>send('two','accept',{until:until+1}));
 send('two','decline',{until});
 assert.equal(s.people.one.leisure,undefined);
 assert.throws(()=>send('two','accept',{until}));
 advance(s,s.now+1000000);
 send('two','invite');
 send('one','accept',{until:s.people.one.social.two.until});
 for(const p of Object.values(s.people))assert.equal(p.leisure.skills[2].together,1)
});
test('Street invitation is actor-specific, time-bound and a decline is respected for the day',async()=>{
 const {streetInvite}=await import('../../site/city2d-life.js');
 const {participantsNear}=await import('./armory-impact.mjs');
 const s=create(start),me={};
 const actor=participantsNear(s,home).find(q=>Math.hypot(q.x-home.x,q.y-home.y)<155&&streetInvite(q,me,start));
 assert.ok(actor);
 const offer=streetInvite(actor,me,start);
 const send=fields=>act(s,'guest',{type:'outing',op:'respond',resident:actor.id,reply:'decline',
  index:offer.index,until:offer.until,...fields},null,home);
 assert.throws(()=>send({until:offer.until+1}));
 send();
 assert.equal(streetInvite(actor,s.people.guest,start),undefined);
 assert.throws(()=>send({reply:'accept'}));
 assert.ok(!s.people.guest.leisure)
});
