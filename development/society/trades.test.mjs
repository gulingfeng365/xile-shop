import test from 'node:test';
import assert from 'node:assert/strict';
import {create,advance,act} from './model.mjs';
import {industries,shiftMs} from '../../site/city2d-jobs.js';
import {tagChoices,trades} from '../../site/city2d-trades.js';
test('Each trade supplies a distinct downstream employer, tags cannot be skipped, expiry releases reserved stock',()=>{
 for(let city=0;city<3;city++)for(const cross of [false,true])for(const [i,t] of trades.entries()){
  const s=create(1),source=city*12+i;
  const take={type:'takeTrade',resident:source*5+1,cross};
  act(s,'a',take);
  const q=s.people.a.trade,number=q.number,target=q.target,f=s.firms[source],g=s.firms[target];
  assert.equal(g.city,cross?(city+1)%3:city);
  assert.equal(industries[g.sector].input,i);
  assert.equal(f.stock,7);assert.throws(()=>act(s,'b',take));
  const cancel=structuredClone(s);act(cancel,'a',{type:'cancelTrade',number});
  assert.equal(cancel.firms[source].stock,8);
  assert.throws(()=>act(cancel,'a',{type:'cancelTrade',number}));
  const stale=structuredClone(s);advance(stale,q.until);
  assert.ok(!stale.people.a.trade&&!stale.firms[source].packageNo);
  const tag=tagChoices(q).indexOf(industries[i].product);
  assert.ok(tag>=0);
  const pack={type:'packTrade',number,tag};
  const end={type:'deliverTrade',number,target};
  assert.throws(()=>act(s,'a',pack));
  advance(s,q.ready);
  act(s,'a',{...pack,tag:(tag+1)%3});assert.equal(q.stage,'pack');
  advance(s,q.ready);act(s,'a',pack);
  assert.throws(()=>act(s,'a',end));
  advance(s,q.ready);assert.throws(()=>act(s,'a',{...end,target:999}));
  const paid=act(s,'a',end);
  assert.equal(paid,cross?7:4);assert.equal(g.material,1);assert.equal(f.cash+g.cash+paid,12000);
  assert.throws(()=>act(s,'a',end));assert.throws(()=>act(s,'a',take));
  assert.equal(q.until,(cross?3:2)*shiftMs)
 }
})
