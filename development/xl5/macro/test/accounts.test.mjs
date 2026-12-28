import test from 'node:test';
import assert from 'node:assert/strict';
import {withEngine,available} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {priceIndex,cycle} from '../src/indicators.mjs';
import {calibration} from '../src/calibration.mjs';
import {scenarioSession} from '../src/simulation.mjs';
import {figures,rollup,yearAccounts} from '../src/accounts.mjs';
import {checkStocks} from '../src/stock.mjs';

test('Laspeyres 60% × 110 + 40% × 95 = 104 with explicit sample breaks',()=>{
  const items=[{id:'a',weight:60,base:100,current:110},{id:'b',weight:40,base:100,current:95}];
  assert.equal(priceIndex(items).index,104);
  const remaining=priceIndex([items[0],{...items[1],current:null}]);
  assert.deepEqual(remaining,{coverage:.6,index:110,sample:true});
  assert.equal(priceIndex([]).index,null);
  assert.throws(()=>priceIndex(items.concat(items[0])));
  const series=[100,100,100,98,95,93].map(n=>({series:'base',priceCoverage:631,real:n,employed:n}));
  assert.equal(cycle(series[5],series.slice(0,5)).phase,'contraction');
  assert.equal(cycle({...series[5],series:'other-base'},series.slice(0,5)).phase,'insufficient-history');
});
test('known transfer and storage loss conserve physical quantities at both ends',()=>{
  const move={reference:'shipment',from:'D1',to:'D2',units:7};
  const common={product:'rice',period:'2026-01',unit:'kg',movements:[move]};
  const a={...common,district:'D1',opening:10,output:8,sales:6,loss:1,closing:4};
  const b={...common,district:'D2',opening:20,output:2,sales:10,loss:3,closing:16};
  const t=checkStocks([a,b]).get('rice');
  assert.equal(t.closing,20);assert.equal(t.sent,7);assert.equal(t.received,7);
  for(const invalid of [[a],[a,a],[a,{...b,unit:'g'}],[a,{...b,closing:17}],
    [a,{...b,movements:[{...move,units:5}]}],[a,{...b,movements:[move,move]}]])
    assert.throws(()=>checkStocks(invalid));
});
test('exact month, cross-year continuity, every district and the checkpoint chain', {
  skip:available()?false:'requires #26 source objects'
},async()=>{
  await withEngine(async ctx=>{
    const params=await calibration(ctx.source);
    const s=scenarioSession(ctx,params,'baseline'),months=[];
    let save,year;
    const registry=ctx.api.APPROVED_TERRITORY_ROWS;
    for(let i=0;i<12;i++){
      const {accounts,record,annual}=s.advance();
      months.push(accounts);
      assert.equal(accounts.country.exits,0);
      assert.equal(accounts.country.nominal,record.scenarioFlows.expenditure);
      assert.equal(accounts.country.real,record.scenarioFlows.real);
      if(!i){
        assert.equal(accounts.country.openingPeople,25000000);
        assert.equal(record.prices.index,100);
        assert.equal(record.prices.medianGross,757476);
        assert.ok(Math.abs(record.incomeEstimate.gini-.249)<.002);
        assert.equal(accounts.country.nominal,accounts.country.real);
      }
      if(i===5)save=s.save();
      if(i===11)year=annual;
    }
    assert.equal(year.country.days,365);
    assert.equal(year.country.nominal,months.reduce((n,m)=>n+m.country.nominal,0));
    assert.equal(year.country.stock,months.at(-1).country.stock);
    assert.equal(year.country.employed,months.at(-1).country.employed);
    assert.equal(figures(year.country).averagePeople,year.country.personDays2/730);
    assert.equal(year.cities.length,63);assert.equal(year.states.length,12);assert.equal(year.leaves.length,296);
    assert.throws(()=>rollup(year.leaves.slice(1),registry));
    assert.throws(()=>rollup([year.leaves[0],...year.leaves.slice(0,-1)],registry));
    assert.throws(()=>yearAccounts(months.slice(0,-1),registry));
    assert.throws(()=>scenarioSession(ctx,params,'demand',save));
    assert.throws(()=>scenarioSession(ctx,params,'baseline',{...save,checksum:'wrong'}));
    assert.throws(()=>s.advance(2));assert.ok(s.retry());
    const resumed=scenarioSession(ctx,params,'baseline',JSON.parse(JSON.stringify(save)));
    assert.ok(resumed.retry());
    let last;
    while(resumed.index<12)last=resumed.advance();
    assert.equal(s.chain,resumed.chain);
    assert.deepEqual(year,last.annual);
  },adaptEngine);
});
