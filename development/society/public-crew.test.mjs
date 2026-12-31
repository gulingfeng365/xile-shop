import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,view} from './model.mjs';
import {rosterEntry} from './workforce.mjs';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {day,identity,locate,routinePhase,second,publicCandidate,sceneCompaniesFromCrew} from '../../site/city2d-routine.js';

const index=30,firm=6,slot=0,reader='fixture-authorized-reader',other='fixture-unrelated-viewer';
const npc=identity('civic-'+index);
function onDuty(s){
 for(let now=0;now<day;now+=second){
  if(routinePhase(npc,now).index===1){s.now=now;return}
 }
 assert.fail('ordinary NPC has no working phase in the fixture');
}
const publicPair=(s,actor=reader)=>{
 const f=view(s,actor,[0]).firms[firm];
 return {candidate:f.crew[slot],scene:f.sceneCrew?.[slot]};
};

test('public candidate uses only standard activity; the same participant retains their exact private letter',()=>{
 const s=create(0);
 act(s,reader,{type:'introduce',resident:index});
 const assignment=view(s,reader,[0]).contacts.find(c=>c.index===index);
 assert.ok(assignment?.kind);
 act(s,reader,{type:'helpNeighbor',resident:index,day:assignment.day,kind:assignment.kind});
 const written=s.people[reader].letters.slice();
 const letter=written.find(line=>line.includes('谢谢帮忙，'));
 assert.ok(letter);
 const privateText=letter.split('谢谢帮忙，')[1].slice(0,-1);
 assert.ok(privateText);
 assert.equal(s.npcs[index].memory,'今天有件家事办妥了。');
 assert.ok(!s.npcs[index].memory.includes(privateText));
 onDuty(s);
 const npcBefore=JSON.stringify(s.npcs[index]),readerBefore=JSON.stringify(s.people[reader]);
 const own=view(s,reader,[0]),notInvolved=view(s,other,[0]);
 const expected={index,name:rosterEntry(s,firm,slot).name,activity:'在岗'};
 assert.deepEqual(own.firms[firm].crew[slot],expected);
 assert.deepEqual(notInvolved.firms[firm].crew[slot],expected);
 assert.deepEqual(own.me.letters,written);
 assert.ok(!notInvolved.me.letters?.length);
 assert.equal(JSON.stringify(s.npcs[index]),npcBefore);
 assert.equal(JSON.stringify(s.people[reader]),readerBefore);
 const fixtureNote='合成私下记事，不是可公开活动';
 s.routines??={};s.routines[npc.id]={label:fixtureNote,until:s.now+30_000,end:s.now+60_000,delay:0};
 assert.equal(rosterEntry(s,firm,slot).activity,fixtureNote);
 assert.ok(!JSON.stringify(view(s,other,[0])).includes(fixtureNote));
 assert.deepEqual(publicPair(s).candidate,{...expected,activity:'待命'});
 assert.deepEqual(view(s,reader,[0]).me.letters,written);
});

test('ordinary work and covering a shift retain the same scene movement with a separate minimal schedule',()=>{
 const s=create(0);onDuty(s);
 const map=region(simulate(0));expand(map,0,()=>{});
 const compare=(label,scene)=>{
  const published=view(s,reader,[0]).firms;
  const original=published.slice();
  const crew=Array.from({length:5},(_,r)=>rosterEntry(s,firm,r));
  original[firm]={...original[firm],crew,sceneCrew:undefined};
  const before=locate(map,npc,s.now,original),after=locate(map,npc,s.now,sceneCompaniesFromCrew(published));
  assert.ok(before&&after,'the NPC must still appear in the scene');
  const position=q=>[q.room,q.x,q.y,q.step,q.dir,q.entrance];
  assert.deepEqual(position(after),position(before));
  assert.equal(before.activity,label);assert.equal(after.activity,label);
  assert.equal(published[firm].crew[slot].activity,label);
  assert.deepEqual(published[firm].sceneCrew?.[slot],scene);
 };
 compare('在岗',undefined);
 const covering=s.npcs[index];
 covering.coverStart=Math.max(0,s.now-second);
 covering.coverUntil=Math.floor(s.now/14_400_000)+1;
 compare('代班',{coverStart:covering.coverStart,coverUntil:covering.coverUntil});
});
