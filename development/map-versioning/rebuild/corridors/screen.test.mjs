// CITY_NATIONAL=1 node --test corridors/screen.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {hash} from '../artifact.mjs';
import {protectedUses} from './demand.mjs';
import {approved,corridorSource,reviewedScreen,screenHash,validateDoors} from './evidence.mjs';
import {grade,screen} from './screen.mjs';

test('an unobserved origin, a protected connection and a former substitute each veto ordinary review',()=>{
  const base={kind:'rural',homes:1};
  assert.deepEqual(protectedUses(base),[]);
  assert.deepEqual(protectedUses({...base,homes:null}),['unmeasured-origins']);
  assert.deepEqual(protectedUses({...base,replacement:true}),['prior-replacement']);
  assert.deepEqual(protectedUses({...base,connections:1}),['transfer']);
  assert.deepEqual(protectedUses(base,true),['transfer']);
  assert.deepEqual(protectedUses({...base,secondary:1,undersea:true}),['water','multiple-street-mouths']);
});
test('same household forecast with different bed and quota exposure has a different priority',()=>{
  const row=(x,y=x,z=x)=>({protect:[],fleet:1,trackM:2000,directHomes:1,homes:1,
    tripScenarios:{projected:x,quota:y,allBeds:z}});
  const rows=[row(1),row(1,5),row(2),row(3),row(5),row(6),row(7),row(8),row(9),
    {...row(0),protect:['terminal']}];
  const result=grade(rows);
  assert.deepEqual(result.thresholds.lower,[2,1]);
  assert.equal(result.rows[0].priority,'consistent-low');
  assert.equal(result.rows[1].priority,'scenario-low');
  assert.equal(result.rows[1].lowCases,2);
  assert.equal(result.rows[8].priority,'consistent-high');
  assert.equal(result.rows[9].priority,'network');
  assert.throws(()=>grade([row(null)]));
  assert.throws(()=>grade([{...row(1),directHomes:0}]));
});
test('reject duplicate coverage, missing journeys, wrong district and access over 800 metres',()=>{
  const s={district:'d',places:[{id:'a'}]};
  const p={place:'a',district:'d',rail:[['b',0,800,1]],walk:[],pending:[],transfers:[]};
  const counts={places:1,walk:0,rail:1,transfer:0,homes:1,pending:0};
  const run=arr=>validateDoors(s,arr,counts);
  run([p]);
  for(const bad of [[],[p,p],[{...p,walk:[['x']]}],[{...p,rail:[['b',0,800.001,1]]}],
    [{...p,district:'e'}],[{...p,pending:[1]}]])assert.throws(()=>run(bad));
});
test('the review summary is bound to the public metro edition and full national inventory',()=>{
  const file=new URL('screen-summary.json',import.meta.url),data=JSON.parse(readFileSync(file));
  assert.throws(()=>reviewedScreen(file),/digest/);
  assert.equal(data.screenHash,screenHash);
  assert.deepEqual(data.pin,approved);
  assert.equal(data.nation.lines,4492);assert.equal(data.nation.districts,296);
  assert.equal(data.nation.noRetailOrigin,data.nation.rural);
  for(const key of ['lines','fleet','lineUnits','linePeople','protected']){
    assert.equal(Object.values(data.priorities).reduce((n,q)=>n+q[key],0),data.nation[key]);
  }
});
test('optional full recomputation from all actual district receipts',{skip:!process.env.CORRIDOR_DOORS},()=>{
  const report=screen(corridorSource(process.env.CORRIDOR_DOORS,process.env.CORRIDOR_PAIRS));
  assert.equal(hash(report),screenHash);
});
