import assert from 'node:assert/strict';
import {test} from 'node:test';
import {levels,regions,jurisdictions,apportion,tally} from '../../civic/rules.mjs';

test('all chambers have exact full and reserved independent capacity',()=>{
 assert.deepEqual(levels.map(x=>[x.seats,x.reserved]),[[500,150],[250,100],[150,50],[50,20]]);
 assert.equal(jurisdictions.length,15);
 assert.equal(new Set(jurisdictions.map(s=>s.id)).size,15);
 assert.deepEqual(jurisdictions.map(s=>s.id),['F0','S0','S1','C0','C1','C2','C3','D0','D1','D2','D3','D4','D5','D6','D7']);
});
test('all 128 district/right combinations grant precisely the eligible ancestor chambers',()=>{
 for(let d=0;d<8;d++) for(let rights=0;rights<16;rights++){
   const all=['F0','S'+Math.floor(d/4),'C'+Math.floor(d/2),'D'+d];
   assert.deepEqual(regions(d,rights),all.filter((_,i)=>Boolean(rights&(1<<i))));
 }
 assert.throws(()=>regions(8,15),/jurisdiction/);
 assert.throws(()=>regions(0,16),/jurisdiction/);
});
test('separate lanes fill all four exact chambers, never exceed independent reservation',()=>{
 for(const scope of levels){
   const ordinary=scope.seats-scope.reserved;
   const party=Array.from({length:ordinary+3},(_,i)=>'P'+i);
   const independent=Array.from({length:scope.reserved+3},(_,i)=>'I'+i);
   const counts={npc:{party:[100,0,0,0],independent:Object.fromEntries(independent.map((id,i)=>[id,1000-i]))},
     player_fixture:{party:[4,0,0,0],independent:{}}};
   const x=apportion(scope,[party,[],[],[],independent],counts,1);
   assert.equal(x.ordinary.length,ordinary);assert.equal(x.independent.length,scope.reserved);
   assert.equal(x.vacant,0);
 }
});
test('cutoff ties remain unresolved and vacancies are not silently granted across lanes',()=>{
 const scope=levels.at(-1),cd=Array.from({length:21},(_,i)=>'I'+i);
 const counts={npc:{party:[1,0,0,0],independent:Object.fromEntries(cd.map((id,i)=>[id,i<19?100-i:1]))},
  player_fixture:{party:[0,0,0,0],independent:{}}};
 const x=apportion(scope,[['P'],[],[],[],cd],counts,1);
 assert.equal(x.independentSeats,19);assert.equal(x.independentTies,1);
 assert.equal(x.ordinary.length,1);assert.equal(x.vacant,30);assert.equal(x.shortage,29);
 assert.throws(()=>apportion(scope,[['P'],[],[],[],['P']],counts,1),/duplicate nomination/);
});
test('study tally is explicitly not a formal player receipt adapter',()=>{
 assert.throws(()=>tally([{channel:'player',n:1,party:0,independent:null}],{npc:0,player_fixture:1}),/no real accounts accepted/);
 const g=tally([{channel:'player_fixture',n:1,party:0,independent:null},{channel:'npc',n:2,party:1,independent:'I'}],{npc:5,player_fixture:1});
 assert.deepEqual([g.npc.registered,g.npc.cast,g.npc.valid,g.player_fixture.cast],[5,2,2,1]);
});
