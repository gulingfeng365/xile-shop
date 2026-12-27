import test from 'node:test';
import assert from 'node:assert/strict';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {seconds} from '../../site/city2d-armory.js';
import {freshArmory} from './armory-law.mjs';
import {progressPoliceCombat} from './police-combat.mjs';

const start=1700000000000,arrival=start+3*seconds;
function fixture(){
 const person={armory:freshArmory()};
 const origin={x:coreX+4,y:coreY+6},target={x:coreX+260,y:coreY+75};
 person.armory.case={stage:'dispatch',arrival,level:1,room:'street',origin,target};
 return {now:start,people:{player:person}};
}
const getCase=s=>s.people.player.armory.case;
test('a scheduled fictional unit does not advance on early, equal or paused clock samples',()=>{
 const s=fixture();
 for(const time of [start,start,arrival-1,arrival]){
  s.now=time;
  const before=structuredClone(s);
  assert.equal(progressPoliceCombat(s,new Set()),false);
  assert.deepEqual(s,before);
 }
 assert.ok(!Object.hasOwn(getCase(s),'units'));
});
test('positive time resumes the same simulation once; duplicate or regressed samples leave it unchanged',()=>{
 const s=fixture(),file=getCase(s);
 s.now=arrival+seconds;
 progressPoliceCombat(s,new Set());
 assert.equal(file.policeAt,s.now);
 assert.ok(file.leadOfficer);
 assert.equal(file.units.length,1);
 const snapshot=structuredClone(file);
 for(const time of [s.now,s.now-1,s.now]){
  s.now=time;
  assert.equal(progressPoliceCombat(s,new Set()),false);
  assert.deepEqual(file,snapshot);
 }
 s.now=arrival+seconds+1;
 progressPoliceCombat(s,new Set());
 assert.equal(file.policeAt,s.now);
 assert.equal(file.leadOfficer.id,snapshot.leadOfficer.id);
 assert.deepEqual(file.units.map(x=>x.id),snapshot.units.map(x=>x.id));
 assert.equal(file.arrival,arrival);
});
