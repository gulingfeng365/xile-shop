import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {makeBulkGroupPlan} from './world63-pop-bulk-scheduler.mjs';

test('public canonical 296-district structural plan only: exactly 2M, no gaps or overlaps',()=>{
 const districts=populationIndexInfo().districts;assert.equal(districts.length,296);
 let sum=0;
 const ranges=districts.map(d=>{
  const pop=d.ordinalLast-d.ordinalFirst+1,n=Math.floor((sum+pop)*2000000/25000000)-Math.floor(sum*2000000/25000000);sum+=pop;
  return {originDistrict:d.district,firstOrdinal:d.ordinalFirst,lastOrdinal:d.ordinalFirst+n-1,campaignId:'fixture-plan-review',approvalId:'fixture-plan-sim'}
 }).sort((a,b)=>a.originDistrict<b.originDistrict?-1:1);
 assert.equal(sum,25000000);const plan=makeBulkGroupPlan({ranges});let coverage=0,waves=0,dual=0;const cursor=new Map();
 for(const g of plan.groups){assert.ok(g.length>=2&&g.length<=3);assert.equal(new Set(g.map(l=>ranges[l.rangeIndex].originDistrict)).size,g.length);
  for(const l of g){const r=ranges[l.rangeIndex],n=cursor.get(l.rangeIndex)??r.firstOrdinal;assert.equal(l.firstOrdinal,n);assert.ok(l.count>=1&&l.count<=512&&n+l.count-1<=r.lastOrdinal);coverage+=l.count;cursor.set(l.rangeIndex,n+l.count)}}
 assert.equal(coverage,2000000);assert.equal(cursor.size,296);assert.ok(ranges.every((r,i)=>cursor.get(i)===r.lastOrdinal+1));
 for(let i=0;i<plan.groups.length;i++){waves++;if(i+1<plan.groups.length&&plan.groups[i].every(x=>plan.groups[i+1].every(y=>ranges[x.rangeIndex].originDistrict!==ranges[y.rangeIndex].originDistrict))){i++;dual++}}
 assert.deepEqual(plan,makeBulkGroupPlan({ranges}));assert.throws(()=>makeBulkGroupPlan({ranges:[ranges[0],ranges[0],ranges[1]]}));
 console.log(JSON.stringify({structuralOnly:true,people:coverage,groups:plan.groups.length,lanes:plan.groups.flat().length,waves,dualWaves:dual}));
});
test('actual SQLite in-memory schema: overlap, cursor, lease and immutable accounting guards',()=>{
 const c=new DatabaseSync(':memory:');try{c.exec('PRAGMA foreign_keys=ON');c.exec(readFileSync(new URL('./world63-pop-bulk-scheduler-candidate.sql',import.meta.url),'utf8'));
 const run=(s,...a)=>c.prepare(s).run(...a),j='fixture-a',h='a'.repeat(64),k='b'.repeat(64),ranges=JSON.stringify({ranges:[{originDistrict:'D1',firstOrdinal:1,lastOrdinal:512},{originDistrict:'D2',firstOrdinal:1001,lastOrdinal:1512}]});
 const job='INSERT INTO world63_pop_bulk_scheduler_job_v1 VALUES(?,?,?,?,?,?,0,?)';run(job,j,h,k,ranges,1024,2,1);assert.throws(()=>run(job,'fixture-overlap','c'.repeat(64),k,ranges,1024,2,1));
 run('INSERT INTO world63_pop_bulk_scheduler_lease_v1 VALUES(1,?,?,?)','one',j,121);const ins="INSERT INTO world63_pop_bulk_scheduler_group_v1 VALUES(?,?,?,?,?,?,'reserved',NULL,?,NULL,NULL)";
 assert.throws(()=>run(ins,j,0,'d'.repeat(64),'[]',512,'wrong',1));assert.throws(()=>run('UPDATE world63_pop_bulk_scheduler_job_v1 SET next_index=1 WHERE job_id=?',j));
 run(ins,j,0,'d'.repeat(64),'[]',512,'one',1);run(ins,j,1,'e'.repeat(64),'[]',512,'one',1);run('UPDATE world63_pop_bulk_scheduler_job_v1 SET next_index=2 WHERE job_id=?',j);
 assert.throws(()=>run(ins,j,0,'d'.repeat(64),'[]',512,'one',1));assert.throws(()=>run('UPDATE world63_pop_bulk_scheduler_group_v1 SET group_hash=? WHERE job_id=? AND group_index=0','f'.repeat(64),j));
 const finish='UPDATE world63_pop_bulk_scheduler_group_v1 SET status=?,confirmed_new=?,finished_real_ms=?,detail=? WHERE job_id=? AND group_index=?';
 run(finish,'durable',512,15,'new',j,0);run(finish,'blocked',null,15,'unknown',j,1);
 assert.throws(()=>run(finish,'durable',512,20,'guessed-new',j,1));run(finish,'durable',null,20,'recovered',j,1);
 assert.throws(()=>run('DELETE FROM world63_pop_bulk_scheduler_group_v1'));assert.throws(()=>run('DELETE FROM world63_pop_bulk_scheduler_job_v1'));
 assert.equal(c.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{c.close()}
});
