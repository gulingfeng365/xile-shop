import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {posting} from '../site/city2d-life.js';
import {cityNames} from '../site/city2d-cities.js';

const source=readFileSync(new URL('../site/city2d-everyday.js',import.meta.url),'utf8');
const body=source.match(/function cityJobReceiptDisplay\([\s\S]*?(?=\nexport function everyday)/)?.[0];
assert.ok(body);
const format=Function('posting','cityNames',body+'\nreturn cityJobReceiptDisplay')(posting,cityNames);
const day=1,previous=Object.freeze({day,city:0,index:1});
const job=posting(previous.city,previous.index,day);
const prefix=job.title+' · '+job.task+'完成，报酬 ';
const completed=Object.freeze({gigDay:day});
test('both actual receipt denominations change only the immediately shown unit, not the returned history',()=>{
 for(const amount of [8,10]){
  const receipt=prefix+amount+' 元';
  const row=Object.freeze({me:Object.freeze({history:Object.freeze([receipt]),daily:completed})});
  assert.equal(format(row.me.history[0],true,'job','deliver',day,previous,row.me.daily),prefix+amount+' 联邦币');
  assert.equal(row.me.history[0],receipt);
 }
 assert.match(source,/const result=await post\(\{type:'daylife',op,index,day,kinKey\}\);[\s\S]*cityJobReceiptDisplay\(result.me.history\[0\],document.body.hasAttribute\('data-world63-owner-play'\),\s*section,op,day,book.gig,result.me.daily\);\s*lifeMenu\(section,back,receipt,result\)/);
});
test('preview, sandbox, school, other commands or a mismatched / unconfirmed settlement do not change any receipt',()=>{
 const receipt=prefix+'8 元';
 for(const args of [
  [false,'job','deliver',day,previous,completed],
  [true,'school','deliver',day,previous,completed],
  [true,'job','applyGig',day,previous,completed],
  [true,'job','deliver',day,{...previous,index:7},completed],
  [true,'job','deliver',day,previous,{gigDay:day-1}],
  [true,'job','deliver',day,previous,{...completed,gig:previous}],
  [true,'job','deliver',day,undefined,completed]
 ])assert.equal(format(receipt,...args),receipt);
 assert.equal(format('其它施工结束，报酬 8 元',true,'job','deliver',day,previous,completed),'其它施工结束，报酬 8 元');
});
