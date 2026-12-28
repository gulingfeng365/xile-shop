import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditOpeningWallets} from './national-wallet-audit.mjs';
import {adultShare,bandSizes} from './national-wallets.mjs';

test('every adult has a share in one joint balance, including any integer remainder',()=>{
 for(let n=1;n<=4;n++)for(const balance of [0,1,12,33,41,500]){
  const values=Array.from({length:n},(_,i)=>adultShare(balance,n,i));
  assert.equal(values.reduce((a,b)=>a+b,0),balance);
  assert.ok(Math.max(...values)-Math.min(...values)<=1);
  if(balance>=n)assert.ok(values.every(Boolean));
 }
 for(const args of [[5,0,0],[4,2,2],[-1,1,0],[4,2,1.5]])assert.throws(()=>adultShare(...args),/adult-share/);
});

test('income bands preserve both size counts and population, even with empty cells',()=>{
 const g=[{households:0,people:0},
  {households:3,people:6,singleHouseholds:1,multiHouseholds:2},
  {households:2,people:8,singleHouseholds:0,multiHouseholds:2}];
 assert.deepEqual(bandSizes(g,[1,1,1,2]),[[0,0,0,0],[1,1,1,0],[0,0,0,2]]);
 assert.throws(()=>bandSizes(g,[1,0,3,1]));
 assert.throws(()=>bandSizes([g[0],{...g[1],singleHouseholds:undefined},g[2]],[1,1,1,2]));
});

test('all C38 households open once with funded adults, exact area bands and calibrated income and savings',
 {skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 const result=await auditOpeningWallets();
 assert.equal(result.modeledEquivalentIncome.median,528);
 assert.equal(result.openingEquivalentCash.median,132);
 assert.ok(result.onRestDay>0&&result.minimumAdult>0);
 assert.deepEqual(result,JSON.parse(readFileSync(new URL('./national-coverage/wallets.json',import.meta.url))));
});
