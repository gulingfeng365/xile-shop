import test from 'node:test';
import assert from 'node:assert/strict';
import {bindAttendance,verifyWorkTotals} from '../src/work-bridge.mjs';
import {available,withEngine} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {calibration,payroll,sum} from '../src/calibration.mjs';
import {monthAccounts} from '../src/accounts.mjs';
import {initialize,prepareOrders,shocks} from '../src/orders.mjs';
import {prorate} from '../src/money.mjs';

function sample(p){
  const rows=p.districts.map(d=>({district:d.id,city:d.city,population:d.residents,active:d.employed,
    payees:d.employed,shifts:40*d.employed,
    gross:prorate(sum(p.rows.filter(r=>r.district===d.id),r=>payroll(r,r.workers)),40,44)}));
  const totals=Object.fromEntries(['active','population','payees','shifts','gross'].map(k=>[k,sum(rows,r=>r[k])]));
  return {formal:false,schema:'xl5_macro_attendance_v1',unit:'cent-v2',month:1,sourceDays:30,
    hoursPerShift:4,shiftsPerMonth:44,digest:'a'.repeat(64),rows,...totals};
}
test('settled shifts replace the forecast in #26 payroll, output capacity and four-tier accounts exactly once',
 {skip:available()?false:'requires #26'},async t=>{
  await withEngine(async ctx=>{
    const p=await calibration(ctx.source),state=initialize(ctx.initial(),p),eco=state.economy;
    const q=sample(p);
    for(const change of [{unit:'major-v1'},{formal:true},{month:2},{gross:q.gross+1},{rows:q.rows.slice(1)}]){
      assert.throws(()=>bindAttendance(eco,p,{...q,...change},()=>true));
      assert.ok(!Object.values(eco.enterprises).some(f=>f.xl5.work));
    }
    assert.throws(()=>bindAttendance(eco,p,q,()=>false));
    assert.deepEqual(bindAttendance(eco,p,q,()=>true),{cells:1184,estimated:true});
    assert.throws(()=>bindAttendance(eco,p,q,()=>true));
    const result=ctx.api.advanceNationalState(state,ctx.clock(0),prepareOrders(eco,shocks.baseline));
    const {leaves,country}=monthAccounts(state,result.state,p,ctx.api);
    verifyWorkTotals(leaves,q);
    assert.equal(country.payroll,q.gross);
    assert.equal(country.wageShifts,40*11791445);
    assert.equal(country.employed,q.active);
    assert.ok(country.profit>0&&country.gap===0);
    for(const e of Object.values(result.state.economy.enterprises)){
      const z=e.xl5;
      assert.ok(z.receipt.output<=Math.floor(z.productivity*z.work.shifts/44+1e-6));
    }
    assert.ok(ctx.api.advanceNationalState(result.state,ctx.clock(0)).replayed);
    assert.throws(()=>prepareOrders(result.state.economy,shocks.baseline),/attendance/);
    const second={...q,month:2,previous:q.digest,digest:'b'.repeat(64)};
    const checkpoint=ctx.api.createNationalCheckpoint(result.state);
    const resumed=ctx.api.restoreNationalCheckpoint(JSON.parse(JSON.stringify(checkpoint)));
    for(const previous of [null,undefined,'c'.repeat(64)])
      assert.throws(()=>bindAttendance(resumed.economy,p,{...second,previous},()=>true),/unverified/);
    assert.throws(()=>bindAttendance(resumed.economy,p,{...second,digest:q.digest},()=>true),/unverified/);
    bindAttendance(resumed.economy,p,second,()=>true);
    const opts2=prepareOrders(resumed.economy,shocks.baseline);
    const after=ctx.api.advanceNationalState(resumed,ctx.clock(1),opts2);
    assert.deepEqual(after.state.economy.xl5.workHeads,[q.digest,second.digest]);
    assert.equal(after.state.economy.xl5.flows.wages,q.gross);
    assert.equal(after.periods.length,1);
    assert.ok(ctx.api.advanceNationalState(after.state,ctx.clock(1)).replayed);
    t.diagnostic(JSON.stringify({shifts:q.shifts,gross:q.gross,profit:country.profit,nominal:country.nominal}));
  },adaptEngine);
});

test('full occupancy does not borrow from future revenue to fund payroll or grant occupied seats twice',
 {skip:available()?false:'requires #26'},async t=>{
  const {closeAttendance}=await import('../src/paid-report.mjs');
  await withEngine(async ctx=>{
    const p=await calibration(ctx.source),q=sample(p);
    for(const [i,d] of p.districts.entries()){
      const r=q.rows[i];
      r.active=r.payees=d.jobs;r.shifts=40*d.jobs;
      r.gross=prorate(sum(p.rows.filter(f=>f.district===d.id),f=>payroll(f,f.seats)),40,44);
    }
    for(const k of ['active','payees','shifts','gross'])q[k]=sum(q.rows,r=>r[k]);
    const s=closeAttendance(ctx,p,q,r=>r===q);
    t.diagnostic(JSON.stringify({gross:q.gross,profit:s.country.profit}));
    assert.equal(s.country.employed,12678963);
    assert.equal(s.country.wageShifts,507158520);
    assert.equal(s.country.payroll,q.gross);
    assert.equal(s.restored,true);
    assert.equal(s.industries.length,4);
    assert.ok(s.industries.every(i=>i.losses===0&&i.costsUncovered===0&&i.wagesUncovered===0));
    assert.throws(()=>closeAttendance(ctx,p,q,()=>false));
  },adaptEngine);
});
