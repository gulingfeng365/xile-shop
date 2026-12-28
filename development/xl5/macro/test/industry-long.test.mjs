import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {sum,sectorKeys} from '../src/calibration.mjs';
import first from '../evidence/industry-start.json' with {type:'json'};

export function verifyArchive(name,policy,length,shock){
 const path=new URL('../evidence/industry-'+name+'.json.gz',import.meta.url);
 const doc=JSON.parse(gunzipSync(readFileSync(path)));
 const {trial:t}=doc;
 assert.equal(t.policy,policy);assert.equal(t.shock,shock);assert.equal(t.months.length,length);
 assert.equal(doc.unit,'cent-v2');assert.equal(doc.formal,false);
 assert.deepEqual(doc.inputs,first.inputs);assert.deepEqual(doc.start,first.start);
 assert.deepEqual(t.recovered,[1,6,...Array.from({length:length/12},(_,i)=>(i+1)*12)]);
 let active=1184;
 for(const [i,m] of t.months.entries()){
  assert.equal(m.period,(2026+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'));
  assert.deepEqual(m.sectors.map(s=>s.id),sectorKeys);
  assert.equal(sum(m.sectors,s=>s.active),m.active);assert.equal(m.active,active-=m.exits);
  assert.equal(sum(m.sectors,s=>s.exits),m.exits);
  assert.equal(sum(m.sectors,s=>s.grossOutput-s.material),m.nominal);
  assert.equal(sum(m.sectors,s=>s.baseOutput-s.baseInputs),m.real);
  assert.equal(sum(m.sectors,s=>s.profit),m.profit);
  assert.equal(sum(m.sectors,s=>s.wage),m.payroll);
  assert.equal(m.opening+m.income,m.paid+m.closing);
  assert.equal(m.paid+m.capital+m.stockChange+m.public,m.nominal);
  if(i){
   assert.equal(m.opening,t.months[i-1].closing);
   assert.equal(m.projects.previous,t.months[i-1].projects.carry);
  }
 }
 for(const [i,y] of t.annual.entries()){
  const list=t.months.slice(12*i,12*(i+1));
  for(const k of ['nominal','real','payroll','profit','capital','income','paid','held','transferred','gap','exits'])
   assert.equal(y[k],sum(list,m=>m[k]));
  for(const k of ['employed','active','closing'])assert.equal(y[k],list.at(-1)[k]);
 }
 return t;
}
test('empty pipeline remains the same control for 120 months and exposes losses',()=>{
 const t=verifyArchive('empty-decade','staged',120,'baseline');
 assert.deepEqual(t.months.slice(0,3),first.trial.months);
 assert.equal(t.months.filter(m=>m.lossMaking).length,79);
 assert.equal(t.annual.at(-1).active,1184);
});
test('operating firms under prolonged severe stress retain pre-sale wage gaps, closing deficits and exits',()=>{
 const t=verifyArchive('shock','operating',24,'distress');
 assert.equal(t.months.filter(m=>m.preSalesWageGap).length,3);
 assert.equal(t.months.filter(m=>m.gap).length,2);
 assert.equal(sum(t.annual,m=>m.gap),20068840242);
 assert.equal(sum(t.annual,m=>m.exits),756);
 assert.deepEqual(t.months.at(-1).sectors.map(v=>v.active),[0,0,296,132]);
});
