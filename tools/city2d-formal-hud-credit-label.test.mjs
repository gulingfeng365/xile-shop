import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

test('formal world HUD keeps the clock and companion, not local travel credits',()=>{
 const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=app.indexOf('function ledger(){'),end=app.indexOf("import {homeLeaseTiming,nightLighting}",start);
 assert.ok(start>=0&&end>start);
 const code=app.slice(start,end)+'\nledger()';
 for(const mode of ['owner','read-only','legacy','fixture'])for(const friend of [null,{name:'同行玩家'}]){
  const wallet={},book={credit:147},clock='18 时';
  runInNewContext(code,{world63OwnerPlay:mode==='owner',world63ReadOnly:mode==='read-only',friend,book,
   clockLabel:()=>clock,$:(el)=>{assert.equal(el,'wallet');return wallet}});
  const credit=mode==='legacy'||mode==='fixture'?' · 147 联邦币':'';
  assert.equal(wallet.textContent,clock+credit+(friend?' · 同行玩家同行':''));
  assert.equal(book.credit,147);
 }
});
