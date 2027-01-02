import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {auditQuarter} from '../src/quarter-audit.mjs';
import {sum} from '../src/calibration.mjs';
import attendance from '../evidence/shift-quarter.json' with {type:'json'};
import posted from '../evidence/payroll-posted.json' with {type:'json'};

const raw=gunzipSync(readFileSync(new URL('../evidence/payroll-quarter.json.gz',import.meta.url))).toString();
const quarter=JSON.parse(raw);
test('three full original-bank previews reconcile all adults, cities, timed shifts and 90-day household deposits',()=>{
 const q=auditQuarter(quarter,attendance,posted);
 assert.equal(q.adults,19176433);assert.equal(q.children,5823567);assert.equal(q.districtMonths,888);
 assert.equal(q.gross,27661527091655);assert.equal(q.shifts,1568595076);
 assert.equal(q.net+q.charges,q.gross);assert.equal(q.opening-q.purchases+q.net+q.returned,q.closing);
 assert.equal(q.personMonths,sum(attendance.periods,r=>r.payees));
 assert.equal(quarter.posts[0].shortDistricts,14);
 for(const r of quarter.posts[0].cities){
  const rows=posted.rows.filter(p=>p.city===r.id);
  for(const k of ['adults','paid','opening','shifts','debited','net','charges'])
    assert.equal(r[k],sum(rows,q=>q[k]));
 }
 for(const [i,r] of quarter.posts.entries()){
  const {earnings:e,homes:h}=quarter.runs[0].months[i];
  assert.ok(Math.abs(e.medianEquivalent/757476-1)<.05);
  assert.equal(e.minimumFullMonth,480600);
  assert.equal(r.total.zero+r.total.offEmpty,0);
  assert.equal(h.total.shortFoodHomes+h.total.shortHomes+h.total.emptyAfterPay,0);
  assert.ok(h.income.gini>0&&h.income.gini<1&&h.income.s80s20>1);
 }
 assert.doesNotMatch(raw,/"(actor|user_id|deposit|request_id|account|records|names|flags|firstHome|slots|address)":/);
});
test('a changed attendance period, city identity, spending amount, replay count or carry seal invalidates the quarter',()=>{
 for(const alter of [d=>d.formal=true,d=>d.runs[0].policy='retain',d=>d.posts[1].previous=null,
  d=>d.posts[0].attendance='x',d=>d.posts[2].total.net++,d=>d.posts[0].cities[2].opening++,
  d=>d.posts[2].cities[1].replays++,d=>d.posts[0].cities[4].id=d.posts[0].cities[5].id,
  d=>d.runs[0].months[2].homes.openingSeal='x',d=>d.posts[1].total.purchases--,d=>d.posts.splice(0,1)]){
  const bad=structuredClone(quarter);alter(bad);
  assert.throws(()=>auditQuarter(bad,attendance,posted));
 }
});
