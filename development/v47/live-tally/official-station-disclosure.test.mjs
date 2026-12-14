import assert from 'node:assert/strict';
import test from 'node:test';
import {freezeDisclosureCohort} from './official-station-disclosure.mjs';
const s=(id,player,politicalNpc)=>({id,registered:{player,politicalNpc}});
const n=(yes,no)=>({yes,no,valid:yes+no}), report=(id,yes,no)=>({id,yes,no});
const plan=[s('small',0,3),s('reserve',0,1000),s('visible',0,80),s('national-online',5,0)];
const all=[report('small',1,1),report('reserve',57,41),report('visible',24,51),report('national-online',2,0)];
function attest(rows){const yes=rows.reduce((a,x)=>a+x.yes,0),no=rows.reduce((a,x)=>a+x.no,0);
 const p=rows.find(x=>x.id==='national-online');
 return {verified:true,combined:n(yes,no),player:n(p.yes,p.no),politicalNpc:n(yes-p.yes,no-p.no)};}
test('never publishes exact totals while counting or changes the hidden cohort between refreshes',()=>{
 const gate=freezeDisclosureCohort({stations:plan});
 assert.equal(gate.project({phase:'open'}).stations.completed,null);
 const pre=gate.project({phase:'counting',reconciled:all.slice(0,3)});
 const final=gate.project({phase:'certified',reconciled:all,certified:attest(all)});
 assert.deepEqual(pre.stations.results,[all[2]]);assert.equal(pre.combined,null);
 assert.deepEqual(final.stations.results,[all[2]]);assert.equal(final.stations.completed,4);
 assert.deepEqual(final.combined,attest(all).combined);assert.equal(final.player,null);assert.equal(final.politicalNpc,null);
});
test('national result cannot disclose a nearly unanimous or tiny reserve through subtraction',()=>{
 const gate=freezeDisclosureCohort({stations:plan});
 const risky=[report('small',1,0),report('reserve',20,0),all[2],all[3]];
 assert.equal(gate.project({phase:'certified',reconciled:risky,certified:attest(risky)}).combined,null);
 assert.throws(()=>gate.project({phase:'certified',reconciled:all,certified:{...attest(all),combined:n(20,30)}}),/tally-disagrees/);
});
