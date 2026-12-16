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
import {commuter} from './rail-life.mjs';
import {connections} from '../../site/city2d-hubs.js';
const line=connections.find(t=>t.mode==='高铁');
test('Smoking urge grows while abstaining, illegal on board only while the law applies',()=>{
 const {s,p}=play();
 const doRail=op=>act(s,'guest',{type:'railLife',op,...(op==='board'?{line:line.name,from:line.path[0],to:line.path[1]}:{})});
 assert.equal(doRail('stock'),-10);
 doRail('smoke');passTime(p,4*hour-1);
 assert.equal(habitView(p).mood,100);
 passTime(p,1);assert.equal(habitView(p).mood,82);
 delete p.armory;
 doRail('board');doRail('smoke');
 assert.equal(p.armory.reputation,96);
 assert.equal(habitView(p).mood,100);
 s.statutes={railSmoke:{enabled:false}};
 doRail('smoke');assert.equal(p.armory.reputation,96);
 assert.throws(()=>act(s,'guest',{type:'railLife',op:'board',line:'fabricated'}))
});
test('Same rider can wait, break the rule or learn from a warning. No repeat per service',()=>{
 const s=create(0),from=line.path[0];
 commuter(s,line,from);
 const n=Object.values(s.railPassengers)[0];
 s.now+=hour;n.impulse=0;
 assert.match(commuter(s,line,from,()=>.45),/下车/);
 s.now+=hour;n.impulse=1;
 assert.match(commuter(s,line,from,()=>.45),/制止/);
 commuter(s,line,from,()=>0);
 assert.equal(n.railWarnings,1);
 assert.equal(n.tobacco,2)
});
