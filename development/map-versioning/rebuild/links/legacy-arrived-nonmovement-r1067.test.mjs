import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {railAction,metro2Action} from '../../../society/rail-life.mjs';
import {create,act,quote} from '../../../society/model.mjs';
import {railSites,railSite} from '../../../../site/city2d-rebuild-link-rail.js';
import {connections,terminals} from '../../../../site/city2d-hubs.js';
import {metro2Gate,metro2SampleAtMotion} from '../../../../site/city2d-corridors.js';
import {blockKey,coreX,coreY} from '../../../../site/city2d-grid.js';
import {railMotionProtocol,railwayRoleBinding} from '../../../../site/city2d-rail-resume.js';
import {linksFixture} from './fixture.mjs';
import {legacyLinkOwner,legacyLinkColumns,acceptedLegacyLink,legacyLinkPhase,deriveLegacyCommand} from './legacy.mjs';
import {linkStep} from './host.mjs';
import {readUnclaimedLegacyArrival,latestOriginalArrivalGuard} from './legacy-arrived.mjs';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const scope='b'.repeat(64),subject={epochId:'local-world',epochAt:1,cid:'isolated-person',generation:3};
const clock=motionMs=>({motionMs,worldMs:500000+motionMs*50,rate:50,revision:1,paused:false,protocol:railMotionProtocol});
const check=(ok,msg)=>assert.ok(ok,msg);
const source=name=>railSite(original,railSites.find(s=>s.name===name).siteId).point;
const localD1=sql=>({prepare(stmt){return {bind(...args){return {
 first:async()=>sql.prepare(stmt).get(...args)??null,all:async()=>({results:sql.prepare(stmt).all(...args)})
 }}}}});
function setup(t,kind,old=false){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec('CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);CREATE TABLE society_entities(entity_id TEXT PRIMARY KEY,body TEXT);');
 const db=localD1(sql),user='local-fixture',begin=3200,s=create(clock(begin).worldMs);
 act(s,user,{type:'stride',run:false});const person=s.people[user];Object.assign(person,{cid:subject.cid,generation:subject.generation});
 let board,arrival,start,end,destination;
 if(kind==='train'){
  const route=connections.find(l=>l.mode==='高铁'&&l.path.includes('喜乐西站')&&l.path.includes('松泽湖站')),from='喜乐西站',to='松泽湖站',station=terminals.find(q=>q.name===from);
  board={type:'railLife',op:'board',request:'actual-test-rail-board',line:route.name,from,to};
  railAction(s,person,board,check,{room:'metro-'+blockKey(station.i,station.j)+':1',...metro2Gate},clock(begin));
  Object.assign(person.railJourney,railwayRoleBinding(person,scope));
  end=person.railJourney.arriveMotion;arrival={type:'railLife',op:'arrive',request:'actual-test-rail-arrival',line:route.name,journey:board.request};
  start=source(from);destination=source(to);
  s.now=clock(end).worldMs;railAction(s,person,arrival,check,null,clock(end));
  if(old){delete person.railHistory[0].departMotion;delete person.railHistory[0].arriveMotion;delete person.railHistory[0].timing}
 }else{
  const train=metro2SampleAtMotion(begin);
  board={type:'metro2',op:'board',request:'actual-test-metro-board',service:train.id,from:train.from,to:train.to};
  metro2Action(s,person,board,{room:'metro-0:1',...metro2Gate},check,clock(begin));
  // Same actor-binding fields as the actual original authenticated Worker.
  Object.assign(person.metro2Journey,railwayRoleBinding(person,scope),{
    boardRequest:board.request,boardedWorldMs:s.now,boardedMotionMs:begin});
  end=train.until/50;arrival={type:'metro2',op:'arrive',request:'actual-test-metro-arrival',service:train.id};
  s.now=clock(end).worldMs;metro2Action(s,person,arrival,null,check,clock(end));
  start=[coreX+565,coreY+204];destination=[7894042,8350032];
 }
 const write=sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
 write.run(user,board.request,JSON.stringify(board),0,1,clock(begin).worldMs);
 write.run(user,arrival.request,JSON.stringify(arrival),0,2,s.now);
 sql.prepare('INSERT INTO society_entities VALUES(?,?)').run(user,JSON.stringify(person));
 const ground={pin,seq:7,scene:'street',district:view.districtAt(...start),point:start,motionMs:begin-1};
 const record={ground:{pose:ground},transit:{clock:clock(begin-1),saved:null}};
 let worldVersion=2,now=end,link=null,paid=0;
 const projection=()=>legacyLinkOwner(sql.prepare('SELECT '+legacyLinkColumns+' FROM (SELECT ? AS body) p').get(JSON.stringify(person)));
 const hist=async(o={})=>readUnclaimedLegacyArrival({...fixture,db,user,subject,scope,clock:clock(now),
   worldVersion,legacy:projection(),record:{...record,link},...o});
 const guard=()=>sql.prepare('SELECT 1 AS ok FROM society_entities p WHERE p.entity_id=?'+latestOriginalArrivalGuard).get(user)?.ok===1;
 const call=async(id=null,extra={})=>{
  const legacy=projection(),unclaimed=await hist();if(unclaimed)legacy.unclaimedArrival=unclaimed;
  const r=await linkStep({...fixture,ground,scope,subject,record:link,legacy,clock:clock(now),nowMs:now,tick:8,
   tickets:{authorize(){paid++;throw Error('already settled')}},body:id?{id,seq:link?.seq??0,...extra}:null});
  if(r.changed)link=r.state;assert.equal(paid,0);
  if(r.land){ground.point=r.land;ground.seq++;ground.motionMs=now;ground.district=view.districtAt(...r.land)}
  return r;
 };
 const receipt=(a,delta)=>{write.run(user,a.request,JSON.stringify(a),delta,++worldVersion,s.now);
   sql.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify(person),user)};
 const food=()=>{
  const retained=JSON.stringify([person.railHistory,person.metro2History,person.railJourney,person.metro2Journey]);
  const buy=n=>{const price=quote(s.firms[6]),a={type:'shop',firm:6,price,request:'real-food-'+n};
   const delta=act(s,user,a);assert.equal(delta,-price);receipt(a,delta)};
  const meal=(type,n)=>{const a={type,request:'real-food-'+n},delta=act(s,user,a);assert.equal(delta,0);receipt(a,delta)};
  buy(1);meal('divideMeal',2);meal('eatServing',3);buy(4);meal('eat',5);
  assert.equal(JSON.stringify([person.railHistory,person.metro2History,person.railJourney,person.metro2Journey]),retained);
 };
 return {person,sql,user,hist,call,guard,record,ground,destination,time:t=>{now=t},clock:()=>now,food,addOther:()=>{
   write.run(user,'unrelated-actual-command',JSON.stringify({type:'stride',request:'unrelated-actual-command'}),0,++worldVersion,clock(now).worldMs);
 },badBinding:()=>write.run(user,'wrong-binding',JSON.stringify({type:'shop',request:'different'}),-18,++worldVersion,clock(now).worldMs)};
}

for(const [name,kind,old] of [['existing bound high-speed history without retained motion fields','train',true],['new exact bound high-speed history','train',false],['bound Metro 2 history with actual board and arrival','metro',false]])
 test(name+' recovers only its own initial verified station and walks out once',async t=>{
  const q=setup(t,kind,old),proof=await q.hist();assert.ok(proof);assert.equal(q.guard(),true);
  q.food();assert.equal(q.guard(),true,'same-owner original legal food/shop receipts are not arrival-location changes');
  const after=await q.hist();assert.deepEqual(after,proof,'original exact historical arrival must survive own neutral receipts');
  const moved={...q.record,ground:{pose:{...q.ground,motionMs:q.clock()}}};
  assert.equal(await q.hist({record:moved}),null,'new actual movement time cannot be replaced by old arrival');
  assert.equal(await q.hist({subject:{...subject,cid:'different'}}),null);
  assert.equal(await q.hist({subject:{...subject,generation:4}}),null);
  assert.equal(await q.hist({user:'different'}),null);
  assert.equal(await q.hist({scope:'a'.repeat(64)}),null);
  assert.equal(await q.hist({record:{...q.record,ground:{pose:{...q.ground,point:[q.ground.point[0]+1,q.ground.point[1]]}}}}),null);
  const first=await q.call();assert.equal(first.reply.actions[0].id,'resume');assert.equal(first.changed,false);
  assert.equal((await q.call('resume',{position:[1,1]})).ok,false);
  const resume=await q.call('resume');assert.equal(resume.reply.pose.stage,'platform');assert.equal(resume.reply.legacyCommand,undefined);
  assert.equal(JSON.stringify(resume.reply).includes('actual-test-'),false);
  assert.equal((await q.call('ack')).ok,false);
  q.addOther();assert.equal(q.guard(),false); // later irrelevant receipt does not strand an already accepted trip
  const exit=await q.call('exit');assert.equal(exit.reply.pose.stage,'exit');
  q.time(exit.reply.pose.stageEndsMs-1);assert.equal((await q.call('ack')).ok,false);
  q.time(exit.reply.pose.stageEndsMs);const landed=await q.call('ack');
  assert.ok(landed.reply.settled);assert.deepEqual(landed.land,q.destination);
  assert.equal(await q.hist(),null);assert.equal((await q.call('resume')).ok,false);
 });

test('sparse old metro history, missing board, wrong latest arrival cannot invent a current trip',async t=>{
 const metro=setup(t,'metro');metro.person.metro2History={id:metro.person.metro2History.id,to:metro.person.metro2History.to,at:metro.person.metro2History.at};
 assert.equal(await metro.hist(),null);
 const q=setup(t,'train',true);q.addOther();assert.equal(await q.hist(),null);
 q.sql.prepare('DELETE FROM society_receipts WHERE version=1').run();assert.equal(await q.hist(),null);
});

test('known food label with mismatched request and genuinely distinct later movement cannot be neutral',async t=>{
 const q=setup(t,'train',false);q.food();assert.ok(await q.hist());assert.equal(q.guard(),true);
 q.badBinding();assert.equal(await q.hist(),null);assert.equal(q.guard(),false);
 const m=setup(t,'metro');m.food();assert.ok(await m.hist());m.addOther();assert.equal(await m.hist(),null);assert.equal(m.guard(),false);
});

test('new bound active native Metro2 retains role and actual boarding proof through map capture',async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const read=person=>legacyLinkOwner(sql.prepare('SELECT '+legacyLinkColumns+' FROM (SELECT ? AS body) p').get(JSON.stringify(person)));
 const begin=3200,service=metro2SampleAtMotion(begin),person={cid:subject.cid,generation:subject.generation},s={now:clock(begin).worldMs};
 const command={type:'metro2',op:'board',request:'linked-metro-board',service:service.id,from:service.from,to:service.to};
 metro2Action(s,person,command,{room:'metro-0:1',...metro2Gate},check,clock(begin));
 const j=person.metro2Journey;
 Object.assign(j,railwayRoleBinding(person,scope),{boardRequest:command.request,boardedWorldMs:s.now,boardedMotionMs:begin});
 const options={clock:clock(begin),scope,subject,legacy:read(person)},active=await acceptedLegacyLink(options);
 assert.equal(active.bound,true);assert.equal(JSON.stringify(active).includes(command.request),false);
 for(const change of [{cid:'wrong-role'},{worldScope:'7'.repeat(64)},{boardRequest:null},{cid:null}]){
  assert.equal(await acceptedLegacyLink({...options,legacy:read({metro2Journey:{...j,...change}})}),null);
 }
 const due={...options,clock:clock(service.until/50),record:{trip:{legacy:active}}};
 assert.equal((await legacyLinkPhase(due)).phase,'due');
 const arrived=await deriveLegacyCommand(due);
 s.now=due.clock.worldMs;metro2Action(s,person,{...arrived,request:'linked-metro-arrived'},null,check,due.clock);
 assert.equal((await legacyLinkPhase({...due,legacy:read(person)})).phase,'arrived');
 for(const change of [{boardRequest:'other-board'},{cid:'wrong-role'},{arrivalRequest:null}]){
  assert.equal(await legacyLinkPhase({...due,legacy:read({metro2History:{...person.metro2History,...change}})}),null);
 }
});
