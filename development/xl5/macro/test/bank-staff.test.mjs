import test from 'node:test';
import assert from 'node:assert/strict';
import {staffDay} from '../fixtures/bank-staff.mjs';
import {monthEnd,lifePin,personalPin} from '../fixtures/life-sample.mjs';
import offices from '../evidence/bank-market.json' with {type:'json'};
import staff from '../evidence/bank-staff.json' with {type:'json'};

test('employees work for their actual worksite independently of the proposed salary bank',()=>{
  assert.equal(staff.formal,false);assert.equal(staff.source,personalPin);
  assert.equal(staff.offices,offices.officeDigest);
  assert.deepEqual(staff.comparison,{source:lifePin,headsSha256:monthEnd,identical:true});
  assert.equal(staff.cities.length,63);assert.equal(staff.banks.length,374);
  assert.equal(staff.total.appointed,199542);
  const keys=Object.keys(staff.total);
  const check=(total,rows)=>{
    for(const k of keys)assert.equal(rows.reduce((a,r)=>a+r[k],0),total[k]);
    for(const r of rows){
      assert.ok(r.positions>=r.appointed&&r.rest>=r.cover&&r.shifts>=r.worked&&r.shifts<=2*r.worked);
      assert.equal(r.appointed+r.cover,r.worked+r.absent+r.rest);
    }
  };
  const sites=staff.cities.flatMap(c=>c.rows);
  for(const x of [staff.tiers,staff.banks,sites])check(staff.total,x);
  for(const b of staff.banks){
    check(b,sites.filter(r=>r.id===b.id));
    const q=offices.banks.find(r=>r.id===b.id);
    assert.equal(q.branches,b.offices);assert.equal(q.staff,b.opening);
    assert.equal(q.positions,b.positions);
  }
  for(const c of staff.cities){
    const q=offices.cities.find(r=>r.id===c.id);
    assert.equal(c.rows.reduce((n,r)=>n+r.offices,0),q.branches);
    assert.equal(new Set(c.rows.map(r=>r.id)).size,q.represented);
  }
  assert.doesNotMatch(JSON.stringify(staff),/"(user|slot|worker|holder|alias|personal|account|income|balance)"\s*:/);
});

test('a substitute receives the shift, a vacant position cannot; reject mismatched cash and duplicate occupants',()=>{
  const d={district:'X'},book={rows:[,,, {id:'X',key:3,units:1}],firstUnit:[,,,0],capacity:2,
    unit:[0,0],sector:[3,3],role:[0,1],staff:[2],seats:[2]};
  const source={establishment:()=>({id:'k',form:'银行'}),jobAt:()=>({pay:14})};
  const index=new Map([['k',{id:'k',district:'X',positions:2,staff:2}]]);
  const state={report:{district:'X',day:30},flags:[4,8,12],events:[32,0,16],
    careers:{holders:[1,3],relief:[2,0],payroll:[42]}};
  const run=s=>staffDay(d,book,s,source,index).get(0).counts;
  assert.deepEqual(run(state),{offices:1,positions:2,opening:2,appointed:2,rest:1,absent:0,cover:1,
    worked:2,shifts:3,idle:0});
  for(const mutate of [s=>s.careers.payroll[0]++,s=>s.careers.holders[0]=0,
    s=>s.careers.holders[1]=1,s=>s.flags[0]|=8,s=>s.events[0]=0]){
    const s=structuredClone(state);mutate(s);assert.throws(()=>run(s));
  }
});
