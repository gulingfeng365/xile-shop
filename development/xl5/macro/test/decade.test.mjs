import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import report from '../evidence/comparison.json' with {type:'json'};
const file=name=>readFileSync(new URL('../evidence/'+name,import.meta.url));
const table=name=>{
  const [heading,...data]=gunzipSync(file(name+'.csv.gz')).toString().trimEnd().split('\n');
  const keys=heading.split(',');
  return data.map(line=>{
    const values=line.split(',');
    assert.equal(values.length,keys.length);
    return Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
  });
};

test('eight archived files agree with the isolated benchmark including every restored row',()=>{
  assert.equal(Object.keys(report.files).length,8);
  for(const [name,meta] of Object.entries(report.files)){
    const data=file(name);
    assert.equal(data.length,meta.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'),meta.sha256);
  }
  const [continuous,restart,...others]=report.audits;
  assert.equal(restart.first,7);
  assert.equal(continuous.chain,restart.chain);
  assert.equal(restart.mismatches,0);
  assert.equal(continuous.root,restart.root);
  assert.equal(restart.regionalMonths,42408);
  for(const trial of [continuous,restart,...others]){
    assert.ok(trial.retries.at(-1).retry);
    assert.equal(trial.last,trial.series==='joint-distress'?24:120);
  }
});
test('unshocked operation, contraction, reduced employment, recovery and insolvency are distinguishable',()=>{
  const overview=table('series'),gaps=table('shock-gaps');
  const rows=name=>overview.filter(q=>q.series===name);
  assert.equal(overview.length,1344);
  for(const k of ['joint-baseline','physical-baseline']){
    const normal=rows(k);
    assert.equal(normal.length,120);
    assert.ok(normal.every(q=>q.active==='1184'&&+q.profit>0&&+q.creditGap===0));
  }
  for(const k of ['joint-demand','joint-supply']){
    const diff=gaps.filter(q=>q.series===k);
    assert.ok(diff.slice(0,3).every(q=>+q.real===0&&+q.employed===0));
    assert.ok(+diff[5].employed<0&&+diff[5].realChange<-.1);
    assert.equal(rows(k)[5].phase,'contraction');
    assert.ok(Math.abs(+diff[119].realChange)<.01);
    assert.equal(+diff[5].pricePoints>0,k==='joint-supply');
  }
  const forced=rows('joint-distress');
  assert.equal(forced.length,24);
  assert.ok(forced.some(q=>+q.creditGap>0));
  assert.ok(+forced.at(-1).active<1184);
  const cities=table('cities');
  assert.equal(cities.length,52*63);
  const sector=table('industries');
  assert.equal(sector.length,624*4);
  for(const q of sector){
    assert.equal(+q.opening + +q.output,+q.sales + +q.stock + +q.loss + +q.estateStock);
    assert.equal(+q.basic,+q.gross - +q.material);
    assert.ok(+q.output<=+q.capacity);
  }
});
