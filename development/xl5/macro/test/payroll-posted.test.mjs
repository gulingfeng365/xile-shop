import test from 'node:test';
import assert from 'node:assert/strict';
import posted from '../evidence/payroll-posted.json' with {type:'json'};
import paid from '../evidence/paid-month.json' with {type:'json'};
import {sum} from '../src/calibration.mjs';
import {prorate} from '../src/money.mjs';

test('the bank replay proves one personal net amount and one funded gross cost per district',()=>{
  assert.equal(posted.formal,false);
  for(const key of ['unit','reference','calibration'])assert.equal(posted[key],paid[key]);
  assert.equal(posted.clock,paid.firms.clock);assert.equal(posted.digest,paid.receipt.digest);
  assert.equal(posted.rows.length,296);
  const {flow}=paid.firms;
  let gross=0,withheld=0;
  for(const [i,row] of posted.rows.entries()){
    const d=paid.receipt.rows[i];
    assert.equal(row.district,d.district);assert.equal(row.city,d.city);
    assert.equal(row.paid,d.payees);assert.equal(row.unchanged+row.paid,row.adults);
    assert.ok(row.adults<=d.population&&row.minOpening>0);
    assert.equal(row.shifts,d.shifts);assert.equal(row.debited,d.gross);
    assert.equal(row.net+row.charges,row.debited);
    assert.equal(row.opening+row.net,row.closing);
    assert.equal(row.replays,1);assert.equal(row.employers,4);
    gross+=d.gross;withheld+=row.charges;
    assert.equal(withheld,prorate(flow.deductions,gross,flow.wages));
  }
  for(const k of Object.keys(posted.total))assert.equal(sum(posted.rows,r=>r[k]),posted.total[k]);
  assert.equal(posted.total.opening,flow.opening[0]);assert.equal(gross,flow.wages);
  assert.equal(withheld,flow.deductions);assert.equal(posted.total.net,flow.wages-flow.deductions);
  const base=paid.households[0];
  assert.equal(posted.total.adults,base.all.adults);
  assert.equal(Math.min(...posted.rows.map(r=>r.minOpening)),base.minOpening);
  for(const c of base.cities){
    const districts=posted.rows.filter(r=>r.city===c.id);
    assert.equal(sum(districts,r=>r.charges),c.deductions);
    assert.equal(sum(districts,r=>r.opening),c.opening);
    assert.equal(sum(districts,r=>r.paid),c.workers);
    assert.equal(sum(districts,r=>r.net),c.gross-c.deductions);
  }
  assert.doesNotMatch(JSON.stringify(posted),/"(actor|request|flags|records|user_id|staff|families|bank_accounts)"\s*:/);
});
