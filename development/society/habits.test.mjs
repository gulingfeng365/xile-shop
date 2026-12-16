import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,view,advance} from './model.mjs';
import {heartbeat,habitView,passTime,recover} from './habits.mjs';
const hour=3600000;
function play(){
 const s=create(0);
 const use=(key,hand=0)=>act(s,'guest',{type:'habit',key,hand,quality:0});
 use('game');
 const p=s.people.guest;
 p.armory={goods:{a:[4,0,0],b:[2,0,0],c:[1,0,0]}};
 return {s,p,use}
}
test('Independent thresholds, discomfort on the exact action, matching relief only',()=>{
 const {s,p,use}=play();
 for(let i=0;i<75;i++)use('game');
 assert.equal(habitView(p).meters.length,0);
 const flip=()=>act(s,'guest',{type:'habit',key:'console',move:0,moves:p.console?.moves||0});
 flip();
 s.now=hour;flip();
 assert.equal(habitView(p).meters.length,0);
 for(let j=0;j<119;j++){s.now+=5*50000;flip()}
 assert.equal(habitView(p).mood,100);
 s.now+=5*50000;flip();
 assert.equal(view(s,'guest').life.mood,82);
 use('a');use('a');use('b');
 assert.equal(habitView(p).mood,82);
 use('a');use('c');
 assert.equal(habitView(p).mood,46);
 use('a');
 assert.equal(habitView(p).mood,64);
 assert.equal(p.habits.console.level,600);
 assert.equal(p.armory.goods.a[0],0);
 assert.throws(()=>use('a'));assert.throws(()=>use('game',4));assert.throws(()=>use('__proto__'))
});
test('Only continuous presence accrues time and NPC catch-up agrees',()=>{
 const {p,use}=play();
 use('c');
 const npc=structuredClone(p);
 heartbeat(p,40*hour,{onlineSince:40*hour});
 assert.equal(p.energy,70);
 for(let j=1;j<=24;j++)heartbeat(p,40*hour+j*300000,{onlineSince:40*hour});
 passTime(npc,2*hour);
 assert.equal(npc.energy,p.energy);
 assert.equal(p.energy,55);assert.equal(p.health,92);
 recover(p,45);assert.equal(habitView(p).mood,100);
 passTime(p,100*hour);assert.equal(p.health,92)
});
test('Coffee uses a real meal, recovery is finite with no other purchases',()=>{
 const {p,use}=play();
 assert.throws(()=>use('coffee'));
 p.bag[6]=6;
 for(let j=0;j<6;j++)use('coffee');
 assert.equal(p.bag[6],0);assert.equal(habitView(p).mood,82);
 passTime(p,400*hour);
 assert.equal(habitView(p).meters.length,0)
});

test('Old casual play meters are retired without altering scores',()=>{
 const {s,p}=play();
 p.habits={game:{level:600,elapsed:0}};
 advance(s,0);
 assert.equal(habitView(p).mood,100);
 assert.equal(p.arcade.plays,1)
});
import {commuter,passengerPlan} from './rail-life.mjs';
import {connections} from '../../site/city2d-hubs.js';
const line=connections.find(t=>t.mode==='高铁');
test('Smoking urge grows while abstaining, illegal on board only while the law applies',()=>{
 const {s,p}=play();
 const doRail=op=>act(s,'guest',{type:'railLife',op,...(op==='board'?{line:line.name,from:line.path[0],to:line.path[1]}:{})});
 assert.equal(doRail('stock'),-10);
 assert.throws(()=>doRail('smoke'),/打火机/);
 assert.equal(p.tobacco,5);
 assert.equal(doRail('matches'),-1);
 doRail('smoke');assert.equal(p.matches,4);passTime(p,4*hour-1);
 assert.equal(habitView(p).mood,100);
 passTime(p,1);assert.equal(habitView(p).mood,82);
 delete p.armory;
 doRail('board');
 assert.throws(()=>doRail('board'),/尚未到站/);
 assert.throws(()=>act(s,'guest',{type:'railLife',op:'arrive',line:line.name}),/尚未到站/);
 p.matches=0;
 assert.throws(()=>doRail('smoke'),/打火机/);
 assert.equal(p.tobacco,4);assert.equal(p.railWarnings,undefined);
 assert.equal(doRail('lighter'),-5);
 doRail('smoke');assert.equal(p.lighter,19);
 assert.equal(p.armory.reputation,96);
 assert.equal(habitView(p).mood,100);
 s.statutes={railSmoke:{enabled:false}};
 doRail('smoke');assert.equal(p.armory.reputation,96);
 assert.throws(()=>act(s,'guest',{type:'railLife',op:'board',line:'fabricated'}))
});
test('Same rider can wait, break the rule or learn from a warning. No repeat per service',()=>{
 const s=create(0),from=line.path[0];
 commuter(s,line,from,()=>1);
 const n=Object.values(s.railPassengers)[0];
 n.impulse=0;
 assert.match(commuter(s,line,from,()=>.45),/下车/);
 s.now+=hour;n.impulse=1;
 assert.match(commuter(s,line,line.path[1],()=>.45),/制止/);
 commuter(s,line,line.path[1],()=>0);
 assert.equal(n.railWarnings,1);
 assert.equal(n.tobacco,2)
});
test('A craving alone cannot supply a passenger with a light',()=>{
 const s=create(0);
 commuter(s,line,line.path[0],()=>1);
 const n=Object.values(s.railPassengers)[0];
 n.lighter=n.matches=0;n.impulse=1;s.now+=hour;
 commuter(s,line,line.path[1],()=>0);
 assert.equal(n.tobacco,3);assert.equal(n.action,'restless')
});
test('Two passengers see one intervention, private contacts remember later trips',()=>{
 const s=create(0);
 commuter(s,line,line.path[0],()=>1);
 const board={type:'railLife',op:'board',line:line.name,from:line.path[0],to:line.path[1]};
 act(s,'guest',board);
 const talk={type:'railLife',op:'talk',line:line.name};
 act(s,'guest',talk);
 assert.throws(()=>act(s,'guest',talk));
 act(s,'other',board);
 assert.match(s.people.other.railJourney.scene,/好多了/);
 assert.ok(!s.people.other.railContacts);
 s.now+=line.seconds*50000;
 act(s,'guest',board);
 assert.notEqual(s.people.guest.railJourney.route,s.people.other.railJourney.route);
 assert.doesNotMatch(s.people.guest.railJourney.scene,/上回多谢/);
 s.now=3600000;
 act(s,'guest',{...board,from:board.to,to:board.from});
 assert.match(s.people.guest.railJourney.scene,/上回多谢/);
 assert.throws(()=>act(s,'other',talk))
});
test('Across ten cities every scheduled traveler has one outward and one matching return, plus rest days',()=>{
 const links=connections.filter(t=>t.mode==='高铁');
 const seen=new Map();
 for(let d=0;d<4;d++)for(let k=0;k<192;k++)for(const train of links)for(const from of train.path){
  const at=(d*192+k)*9*50000;
  const plan=passengerPlan(at,train,from);
  assert.equal(plan.returning?plan.returnAt:plan.outbound,at);
  assert.deepEqual(passengerPlan(at+1,train,from),plan);
  const entries=seen.get(plan.id)||[];
  entries.push([d,train.name,plan.returning,from,plan.home]);
  seen.set(plan.id,entries)
 }
 let changes=0;
 for(const trips of seen.values()){
  assert.equal(trips.length,4);
  assert.equal(trips[2][0]-trips[0][0],2);
  assert.deepEqual(trips.map(t=>t[2]),[false,true,false,true]);
  assert.equal(trips[0][4],trips[2][4]);
  for(const i of [0,2]){
   assert.equal(trips[i][1],trips[i+1][1]);
   assert.notEqual(trips[i][3],trips[i+1][3])
  }
  if(trips[0][1]!==trips[2][1])changes++
 }
 assert.ok(changes>0);
 console.log(seen.size,'distinct passengers,',changes,'changed routes')
});
