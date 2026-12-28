import test from 'node:test';
import assert from 'node:assert/strict';
import {available,withEngine} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {calibration} from '../src/calibration.mjs';
import {firmQuote,sectorPressure} from '../src/firm-inputs.mjs';
import {scenarioSession} from '../src/simulation.mjs';
import {impactReport} from '../src/burden.mjs';

test('cent quote follows the full index, disrupted capacity changes the next signal',()=>{
  const firm={price:1,xl5:{normalUnits:1000},capacity:1200};
  assert.equal(sectorPressure({demand:1000},[firm]),0);
  assert.ok(sectorPressure({demand:1000},[{...firm,capacity:810}])>0);
  assert.equal(firmQuote(100,99.75,.01),1);
  assert.equal(firmQuote(100,99.5,.01),1);
  assert.equal(firmQuote(100,99.25,.01),.99);
  assert.equal(firmQuote(100,101.5,.01),1.02);
  assert.throws(()=>firmQuote(100,NaN,.01));
  assert.equal(sectorPressure({demand:200},[]),0);
});

test('supply shock moves transaction prices after the close, all five household budgets reconcile', {skip:!available()},async()=>{
  await withEngine(async ctx=>{
    const params=await calibration(ctx.source);
    const s=scenarioSession(ctx,params,'supply');
    const base=impactReport(params);
    let last;
    for(let month=1;month<=5;month++){
      const {record:q,industries,households}=s.advance();
      assert.equal(households.length,315);
      assert.equal(new Set(households.map(h=>h.city+'/'+h.profile)).size,315);
      for(const h of households){
        assert.equal(h.remaining,h.net-h.essentials);
        assert.equal(h.rentShare,h.rent/h.net);
        assert.equal(h.essentialShare,h.essentials/h.net);
        assert.equal(h.netFoodBaskets,h.net/h.basket);
        if(month===1){
          const c=base.cities.find(c=>c.id===h.city);
          assert.equal(h.remaining,c.burden[h.profile].remaining);
        }
      }
      for(const r of industries){
        assert.equal(r.opening+r.output,r.sales+r.stock+r.loss+r.estateStock);
        assert.ok(r.utilization<=1);
        assert.equal(r.grossMarginPerProducedUnit,(r.gross-r.material)/r.output);
      }
      if(month===4){
        assert.ok(q.real<last.real);
        assert.ok(q.producerIndex>last.producerIndex);
        assert.ok(q.prices.tradedProducer<100);
      }
      if(month===5)assert.ok(q.prices.prices.food>last.prices.prices.food);
      last=q;
    }
  },adaptEngine);
});
