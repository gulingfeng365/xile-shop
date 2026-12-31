import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {identity,locate} from '../../site/city2d-routine.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {create,advance,act} from './model.mjs';
import {localDay} from '../../site/city2d-leisure.js';
import {course,posting} from '../../site/city2d-life.js';
import {capitals} from '../../site/city2d-cities.js';
import {originY,width} from '../../site/city2d-region.js';
import {decide,perform} from './life.mjs';
import {exchange} from './social.mjs';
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
test('Family automation is restricted to its matching NPC actor, and human choices wait for an online command',()=>{
 const s=create(start),who=identity('civic-0'),npc=s.npcs[who.index];
 npc.daily={generation:1,family:[{pending:'asked'}]};
 const before=structuredClone(npc);
 assert.equal(decide(s,npc,{...who,controller:'human'},s.now,'visit'),false);
 assert.deepEqual(npc,before);
 npc.controller='human';
 assert.equal(decide(s,npc,who,s.now,'visit'),false);
 delete npc.controller;
 assert.equal(decide(s,s.npcs[1],who,s.now,'visit'),false);
 assert.deepEqual(npc,before);
 assert.equal(decide(s,npc,{...who,controller:'npc'},s.now,'visit'),true);
 assert.equal(npc.daily.family[0].pending,undefined);
});
test('Relationship invitations require the invited actor consent, work for NPCs and humans, and reject without side effects',()=>{
 const now=start,check=(ok,msg)=>assert.ok(ok,msg);
 const human={energy:70},npc={energy:70};
 const a={id:'human',name:'真人',actor:human,spot:{room:'street',x:0,y:0}};
 const b={id:'npc',name:'街坊',actor:npc,spot:{room:'street',x:5,y:0}};
 assert.throws(()=>exchange(now,b,a,{op:'accept',until:now+45*50000},check),/邀约已结束/);
 assert.equal(human.social,undefined);
 assert.equal(npc.social,undefined);
 exchange(now,a,b,{op:'invite',index:2},check);
 const until=human.social.npc.until;
 const left=structuredClone(human.social),right=structuredClone(npc.social);
 assert.throws(()=>exchange(now,a,b,{op:'accept',until},check),/等对方自己决定/);
 assert.deepEqual(human.social,left);
 assert.deepEqual(npc.social,right);
 assert.throws(()=>exchange(now,b,a,{op:'accept',until:until+1},check),/邀约已结束/);
 assert.deepEqual(human.social,left);
 assert.deepEqual(npc.social,right);
 exchange(now,b,a,{op:'accept',until},check);
 assert.equal(human.leisure.skills[2].together,1);
 assert.equal(npc.leisure.skills[2].together,1);
 assert.equal(human.social.npc.affinity,npc.social.human.affinity);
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
 assert.throws(()=>talk(5));
 advance(s,s.now+1000000);
 assert.throws(()=>talk(5),/走远/);
 const {x,y,room}=locate(expand(region(simulate(0)),0,()=>{}),identity('ginkgo-0'),s.now,[],s.routines);
 talk(5,{x:x+15,y,room});
 const bond=s.people.guest.streetBonds['ginkgo-0'];
 assert.equal(bond.appointment,undefined);
 assert.equal(bond.trust,2);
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
