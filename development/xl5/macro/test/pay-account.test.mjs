import test from 'node:test';
import assert from 'node:assert/strict';
import {personals,accountLayout} from '../src/pay-account.mjs';

const slots=[{district:'a',firstHome:0,flags:Uint8Array.of(4,1,0),records:Uint32Array.of(64001,0,0),
 families:Uint32Array.of(0,3)},{district:'b',firstHome:1,flags:Uint8Array.of(2),records:Uint32Array.of(0),
 families:Uint32Array.of(0,1)}];
function setup(month=1,previous=null,areas=slots){
 const data={slots:areas,homes:{size:[3,1],kids:[1,0],older:[0,1]},
  receipt:{month,gross:1000,previous:month===1?undefined:'first'},
  adultShare:(value,n,i)=>Math.floor(value/n)+Number(i<value%n)};
 return personals(data,{month,wages:1000,deductions:200,consumption:410,returns:107},previous);
}
function close(a){
 a.inspect(0,1000,400,800,0,7,1407);a.inspect(1,139,10,0,100,0,229);
 return a.finish();
}
const prior=()=>({month:1,head:'first',areas:[accountLayout(slots[0],Uint32Array.of(980,0,20)),
 accountLayout(slots[1],Uint32Array.of(139))]});
test('one first split, no monthly redistribution of a spouse’s wages, no child charges',()=>{
 const first=setup(),r=close(first);
 assert.deepEqual([...r[0].opening],[500,0,500]);
 assert.deepEqual([...r[0].charges],[200,0,0]);assert.deepEqual([...r[0].spend],[200,0,200]);
 assert.deepEqual([...r[0].returned],[4,0,3]);assert.deepEqual([...r[1].returned],[100]);
 assert.throws(()=>first.finish());
 const next=close(setup(2,prior()));
 assert.deepEqual([...next[0].opening],[980,0,20]);
 assert.deepEqual([...next[0].spend],[392,0,8]);assert.equal(next[0].charges[0],200);
});
test('moved funds, wrong district or family, repeated or skipped months and unpaid purchases fail closed',()=>{
 const bad=prior();bad.areas[0].balance.set([20,0,980]);
 assert.throws(()=>setup(2,bad),/carry/);
 for(const prop of [{district:'new'},{flags:Uint8Array.of(1,4,0)},{families:Uint32Array.of(0,2,3)}]){
  const affected=[{...slots[0],...prop},slots[1]];
  assert.throws(()=>setup(2,prior(),affected),/carry/);
 }
 assert.throws(()=>setup(1,prior()));assert.throws(()=>setup(3,prior()));assert.throws(()=>setup(2));
 assert.throws(()=>setup(2,{...prior(),head:'other'}));
 assert.throws(()=>setup().inspect(0,1000,1001,800,0,7,806),/bill/);
 assert.throws(()=>setup().inspect(1,139,10,0,100,0,229),/order/);
 assert.throws(()=>setup().finish(),/totals/);
});
