import test from 'node:test';
import assert from 'node:assert/strict';
import {bankNetwork,salaryDestination} from '../src/bank-network.mjs';
import {bankSource,bankCoverage} from '../fixtures/bank-market.mjs';
import proof from '../evidence/bank-market.json' with {type:'json'};

test('real national workplace keys map to exactly one proposed bank in the proper territory',async()=>{
  const prev=process.env.CITY_NATIONAL;
  try{
    process.env.CITY_NATIONAL='1';
    const input=await bankSource();
    const q=bankNetwork(input);
    assert.deepEqual(bankCoverage(q),proof);
    assert.equal(q.formal,false);assert.equal(q.central.retail,false);
    assert.deepEqual(q.totals.map(row=>row.banks),[9,6,63,296]);
    assert.equal(new Set(q.offices.map(o=>o.id)).size,7488);
    assert.equal(q.offices.length,7488);
    const bank=new Map(q.banks.map(b=>[b.id,b]));
    assert.equal(bank.size,374);
    const regional=q.banks.filter(b=>b.tier==='state');
    assert.equal(new Set(regional.flatMap(b=>b.serviceStates)).size,12);
    for(const b of q.banks.filter(b=>['national','state'].includes(b.tier))){
      const served=new Set(q.offices.filter(o=>o.bank===b.id).map(o=>o.state));
      if(b.tier==='national')assert.equal(served.size,12);
      else{
        assert.equal(b.serviceStates.length,2);
        assert.deepEqual(served,new Set(b.serviceStates));
        assert.deepEqual(b.serviceNames,b.serviceStates.map(id=>input.territories.find(t=>t.id===id).name));
      }
    }
    assert.deepEqual(q.totals.map(t=>t.branches),[4343,754,1436,955]);
    assert.equal(bank.has(q.central.id),false);
    for(const o of q.offices){
      const b=bank.get(o.bank);
      if(b.tier==='state')assert.ok(b.serviceStates.includes(o.state));
      else assert.equal(b.scope,({national:'YD',city:o.city,cooperative:o.district})[b.tier]);
      assert.ok(o.name.startsWith(b.name));
    }
    const offices=q.offices.slice().sort((a,b)=>a.id.localeCompare(b.id));
    const expected=input.markets.filter(m=>m.sector===3)
      .flatMap(m=>Array.from({length:m.units},(_,i)=>input.establishment(m.key,i)))
      .filter(f=>f.form==='银行').sort((a,b)=>a.id.localeCompare(b.id));
    const totals=a=>a.reduce((n,f)=>n+f.staff,0);
    assert.deepEqual(offices.map(o=>o.id),expected.map(f=>f.id));
    assert.equal(totals(q.banks),totals(expected));assert.equal(totals(q.cities),197568);
    assert.equal(totals(proof.districts),197568);
    for(const c of q.cities)assert.equal(bank.get(c.local).name,c.name.replace(/市$/,'')+'银行');
    assert.deepEqual(q.banks.slice(0,3).map(r=>r.name),['原耽银行','忘羡银行','薛洋银行']);
    assert.equal(bank.get('city/YD-XL-03').name,'松泽银行');
    assert.equal(bank.get('city/YD-XL-XLC').name,'喜乐城银行');
    assert.deepEqual(bankCoverage(bankNetwork({...input,markets:input.markets.slice().reverse()})),proof);
    assert.throws(()=>bankNetwork({...input,markets:[]}),/incomplete/);
    assert.throws(()=>bankNetwork({...input,directory:()=>[]}),/central/);
    assert.throws(()=>bankNetwork({...input,establishment:(k,i)=>({...input.establishment(k,i),id:'reused'})}),/workplace/);
  }finally{if(prev===undefined)delete process.env.CITY_NATIONAL;else process.env.CITY_NATIONAL=prev}
});

test('no payroll switch by location, directory membership, partner label or client claim',async()=>{
  const scope={world:'synthetic',epoch:'01',period:'2026-01',worker:'model-adult'};
  const original={...scope,bank:'yuandan',active:true,frozen:false,verified:true,salaryEnabled:true};
  const destination=patch=>salaryDestination(proof,{...scope,bank:'wangxian'},async req=>{
    assert.deepEqual(req,scope);
    return {...original,...patch};
  });
  assert.deepEqual(await destination({}),{bank:'yuandan'});
  for(const patch of [{verified:false},{worker:'other'},{world:'another'},{epoch:'02'},{period:'2026-02'},
    {frozen:true},{active:false},{salaryEnabled:false},{bank:'unknown'},{bank:'wanjia'},{bank:'state/YD-XL'},{bank:'wangxian'},{bank:'xueyang'},
    {bank:'YD/central-bank'},{bank:'city/YD-XL-03'}])assert.equal(await destination(patch),null);
  assert.equal(await salaryDestination(proof,scope,async()=>{throw Error('unavailable')}),null);
  assert.equal(await salaryDestination(proof,scope),null);
  assert.equal(await salaryDestination(proof,{},async()=>original),null);
});
