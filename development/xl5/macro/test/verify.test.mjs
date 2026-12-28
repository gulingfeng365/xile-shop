import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {withEngine,available} from '../src/engine.mjs';
import {reconstruct,nameOk,readTemporary} from '../src/verify.mjs';
import {yearAccounts,figures} from '../src/accounts.mjs';
import expected from '../evidence/2026-digests.json' with {type:'json'};

test('trial inputs are confined to the prefixed private temporary directory',()=>{
  for(const example of ['../dir','xl5_macro_a/tmp','xl5_macro_','other','xl5_macro_..','.',null])assert.equal(nameOk(example),false);
  assert.throws(()=>readTemporary('xl5_macro_data','../file.json'));
});
test('rebuild published months from leaves; reject altered city, headcount and price', {skip:!available()},async()=>{
  const text=name=>readFileSync(new URL('../evidence/'+name,import.meta.url));
  const [heading,...rows]=gunzipSync(text('2026-months.csv.gz')).toString().trimEnd().split('\n');
  const [cols,...years]=text('2026.csv').toString().trimEnd().split('\n');
  assert.equal(heading,cols);assert.equal(rows.length,4464);assert.equal(years.length,372);
  await withEngine(({api:{APPROVED_TERRITORY_ROWS:registry}})=>{
    const months=expected.map(({accountDigest,period},i)=>{
      const group=reconstruct(rows.slice(372*i,372*i+372),registry,accountDigest);
      assert.equal(group.country.period,period);
      return group;
    });
    const yr=yearAccounts(months,registry);
    for(const [i,q] of yr.leaves.concat(yr.cities,yr.states,yr.country).entries()){
      const full={...q,...figures(q)};
      assert.equal(cols.split(',').map(k=>full[k]??'').join(),years[i]);
    }
    for(const [row,key] of [[296,'nominal'],[0,'people'],[371,'priceDeflator']]){
      const data=rows.slice(0,372),values=data[row].split(',');
      values[cols.split(',').indexOf(key)]='1234';
      data[row]=values.join();
      assert.throws(()=>reconstruct(data,registry,expected[0].accountDigest));
    }
  });
});

test('the decade contains 63 cities each year, 120 identical-scope months and all five household profiles',async()=>{
  const {cityReport}=await import('../src/city-table.mjs');
  const data=name=>readFileSync(new URL('../evidence/'+name,import.meta.url));
  assert.equal(cityReport(data('decade-years.csv.gz'))+'\n',data('GDP.md').toString());
  const rows=name=>gunzipSync(data(name)).toString().trimEnd().split('\n');
  const months=rows('decade-months.csv.gz');
  assert.equal(months.length,44641);
  assert.deepEqual(months.slice(0,4465),rows('2026-months.csv.gz'));
  const profiles=rows('households.csv.gz').slice(1);
  assert.equal(profiles.length,120*63*5);
  assert.equal(new Set(profiles.map(line=>line.split(',').slice(0,3).join())).size,profiles.length);
});
