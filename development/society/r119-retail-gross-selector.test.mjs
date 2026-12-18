import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeBoundedRetailGrossSelect} from './r119-retail-gross-selector.mjs';

const window={from_iso:'2026-12-11T06:00:00.000Z',until_iso:'2026-12-18T06:00:00.000Z'};
function fake(rows){
 const binds=[];
 return {binds,prepare:()=>({bind:(...args)=>{binds.push(args);return {all:async()=>({results:rows})}}})};
}
test('binds canonical seven-day window and only the trusted budget',async()=>{
 const a=fake([{kind:0,status:'ok'},{kind:1,sku:'sku'}]);
 assert.deepEqual(await makeBoundedRetailGrossSelect('reviewed source',3)(a,window),
  {status:'ok',results:[{kind:1,sku:'sku'}]});
 assert.deepEqual(a.binds,[[window.from_iso,window.until_iso,3]]);
});
test('unrecognized status, no status, invalid server budget and invalid period fail closed',async()=>{
 assert.throws(()=>makeBoundedRetailGrossSelect('source',0));
 const a=fake([{kind:0,status:'unknown'}]);
 await assert.rejects(makeBoundedRetailGrossSelect('source')(a,window));
 await assert.rejects(makeBoundedRetailGrossSelect('source')(fake([]),window));
 const empty=fake([]);
 await assert.rejects(makeBoundedRetailGrossSelect('source')(empty,{...window,from_iso:'2026-12-10T06:00:00.000Z'}));
 assert.deepEqual(empty.binds,[]);
});
test('over budget strips all report rows without returning a partial result',async()=>{
 const a=fake([{kind:0,status:'over-budget'},{kind:1,sku:'should-not-display'}]);
 assert.deepEqual(await makeBoundedRetailGrossSelect('source')(a,window),{status:'over-budget'});
});
