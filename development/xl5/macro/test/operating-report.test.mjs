import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {digest} from '../src/simulation.mjs';
import {reconstruct} from '../src/verify.mjs';
import {figures,yearAccounts} from '../src/accounts.mjs';
import {cityReport} from '../src/city-table.mjs';
import {matchIndustry} from '../src/operating-report.mjs';
import {available,withEngine,pin,seed} from '../src/engine.mjs';

const read=name=>readFileSync(new URL('../evidence/operating/'+name,import.meta.url));
const lines=name=>gunzipSync(read(name)).toString().trimEnd().split('\n');
const table=name=>{
 const [header,...rows]=lines(name+'.csv.gz'),fields=header.split(',');
 return rows.map(line=>{
  const values=line.split(',');
  assert.equal(values.length,fields.length);
  return Object.fromEntries(fields.map((k,i)=>[k,values[i]]));
 });
};
const report=JSON.parse(read('comparison.json'));
test('operating register, sample files, independent restart and all elapsed horizons retain their provenance',()=>{
 assert.equal(report.formal,false);assert.equal(report.pin,pin);assert.equal(report.seed,seed);
 assert.equal(report.referenceYear,2025);assert.equal(report.basePeriod,'2026-01');
 assert.equal(report.shiftsPerJob,44);assert.equal(Object.keys(report.files).length,9);
 for(const [name,meta] of Object.entries(report.files)){
  const data=read(name);assert.equal(data.length,meta.bytes);
  assert.equal(createHash('sha256').update(data).digest('hex'),meta.sha256);
 }
 const [a,b,...alternatives]=report.audits;
 assert.deepEqual([a,b,...alternatives].map(q=>q.last),[120,120,120,120,24]);
 assert.equal(a.chain,b.chain);assert.equal(a.root,b.root);
 assert.equal(b.first,7);assert.equal(b.mismatches,0);
 assert.equal(a.regionalMonths,44640);assert.equal(b.regionalMonths,42408);assert.equal(b.regionalYears,3720);
 assert.deepEqual(a.retries.map(t=>t.month),[1,6,12,60,120]);
 for(const q of report.results){
  assert.deepEqual(q.results.map(h=>h.month),q.series.endsWith('distress')?[12,24]:[12,60,120]);
  assert.equal(q.results[0].firstMonthAnnualised,'2373340521390.00');
  assert.notEqual(q.results[0].firstMonthAnnualised,q.results[0].lastYear.nominal);
 }
 assert.equal(read('GDP.md').toString(),cityReport(read('decade-years.csv.gz'),true)+'\n');
});
test('all four scenario chains are complete and reconcile to separate closing cursors',()=>{
 const records=lines('periods.jsonl.gz').map(JSON.parse);
 assert.equal(records.length,384);
 for(const meta of report.audits.filter(a=>a.first===1)){
   const part=records.filter(q=>q.series===meta.series);
   assert.equal(part.length,meta.last);
   let hash=meta.root;
   for(const [i,{chain,...q}] of part.entries()){
     const date=String(2026+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0');
     assert.equal(q.period,date);
     assert.equal(chain,digest([hash,q]));
     assert.equal(q.nominal,q.scenarioFlows.expenditure);
     assert.equal(q.scenarioFlows.wages,q.payroll);
     hash=chain;
   }
   assert.equal(hash,meta.chain);
 }
});
test('rebuild 120 months and 10 annual statements from the 296 district rows and check industry bridge',
 {skip:!available()},async()=>{
 const [header,...body]=lines('decade-months.csv.gz'),[fields,...annualRows]=lines('decade-years.csv.gz');
 assert.equal(header,fields);assert.equal(body.length,44640);assert.equal(annualRows.length,3720);
 const records=lines('periods.jsonl.gz').map(JSON.parse).filter(r=>r.series==='operating-baseline'),annual=[];
 assert.equal(records.length,120);
 const doc=JSON.parse(gunzipSync(readFileSync(new URL('../evidence/industry-operating-decade.json.gz',import.meta.url))));
 await withEngine(async({api})=>{
  let chain=report.audits[0].root;
  const months=[];
  for(const [i,{chain:head,...r}] of records.entries()){
   assert.equal(head,digest([chain,r]));chain=head;
   const a=reconstruct(body.slice(372*i,372*(i+1)),api.APPROVED_TERRITORY_ROWS,r.accountDigest);
   assert.equal(r.cityDigest,digest(a.cities));
   assert.equal(a.country.nominal,r.scenarioFlows.expenditure);
   assert.equal(a.country.nominal,a.country.basic);
   months.push(a);
   if(months.length===12){
    const y=yearAccounts(months,api.APPROVED_TERRITORY_ROWS);
    const rows=y.leaves.concat(y.cities,y.states,y.country);
    for(const [j,q] of rows.entries()){
     const data={...q,...figures(q)};
     assert.equal(fields.split(',').map(k=>data[k]??'').join(),annualRows[annual.length*372+j]);
    }
    annual.push(y);months.length=0;
   }
  }
  assert.equal(chain,report.audits[0].chain);
 });
 const industries=table('industries').filter(q=>q.series==='operating-baseline')
   .map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,Number.isFinite(+v)?+v:v])));
 const data={meta:report.audits[0],records,annual,industries};
 matchIndustry(data,doc);
 records[85].cityDigest='bad';assert.throws(()=>matchIndustry(data,doc),/cityDigest/);
});
test('daily cost profiles, two temporary shocks, prolonged distress and volume recovery are distinct',()=>{
 const profiles=table('households'),cities=table('cities'),sectors=table('industries');
 assert.equal(profiles.length,120*63*5);
 assert.equal(new Set(profiles.map(x=>[x.city,x.period,x.profile].join())).size,profiles.length);
 assert.equal(cities.length,63*32);assert.equal(sectors.length,4*384);
 const series=table('series'),gaps=table('shock-gaps');
 assert.equal(series.length,384);assert.equal(gaps.length,264);
 for(const [key,loss] of [['demand','-14.85'],['supply','-11.26']]){
  const rows=gaps.filter(r=>r.series==='operating-'+key);
  assert.ok(rows.slice(0,3).every(q=>+q.real===0&&+q.employed===0));
  assert.equal((100*rows[5].realChange).toFixed(2),loss);
  assert.equal(+rows[5].pricePoints>0,key==='supply');assert.ok(+rows[5].employed<0);
  assert.ok(Math.abs(+rows[119].realChange)<.01);
  assert.equal(series.filter(q=>q.series==='operating-'+key)[5].phase,'contraction');
 }
 const stressed=series.filter(q=>q.series==='operating-distress');
 assert.equal(stressed.at(-1).active,'428');assert.equal(stressed.filter(q=>+q.creditGap>0).length,2);
});
