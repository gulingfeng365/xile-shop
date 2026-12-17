import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteBusFare,sameBusFare} from './bus-fare-policy.mjs';
const base={line:{id:'city-silver-1',kind:'city',status:'running',serviceRevision:1,stops:['ginkgo','university']},
 fromStop:'ginkgo',toStop:'university',clock:{paused:false,revision:2,worldMs:1802480205842}};
const tariff={state:'approved',revision:1,effectiveWorldMs:1802479753842,byLine:{},defaults:{city:1}};
test('no official policy, future policy, draft, paused and unimplemented routes fail closed',()=>{
 for(const p of [undefined,{}, {...tariff,state:'draft'},{...tariff,effectiveWorldMs:base.clock.worldMs+1}])
   assert.equal(quoteBusFare({...base,policy:p}).code,'tariff-unavailable');
 assert.equal(quoteBusFare({...base,policy:tariff,clock:{...base.clock,paused:true}}).code,'clock-unavailable');
 assert.equal(quoteBusFare({...base,policy:tariff,line:{...base.line,status:'announced'}}).code,'service-unavailable');
 assert.equal(quoteBusFare({...base,policy:tariff,toStop:'ginkgo'}).code,'invalid-stops');
});
test('approved city fare is bidirectional; an unpriced coach cannot inherit the city amount',()=>{
 assert.equal(quoteBusFare({...base,policy:tariff}).amount,1);
 assert.equal(quoteBusFare({...base,policy:tariff,fromStop:'university',toStop:'ginkgo'}).amount,1);
 assert.equal(quoteBusFare({...base,policy:tariff,line:{...base.line,kind:'intercity'}}).code,'tariff-unavailable');
});
test('an explicit free route differs from absent, decimal or negative prices',()=>{
 for(const price of [-1,.1,undefined,'1'])assert.equal(quoteBusFare({...base,policy:{...tariff,byLine:{'city-silver-1':price}}}).code,'tariff-unavailable');
 assert.equal(quoteBusFare({...base,policy:{...tariff,byLine:{'city-silver-1':0}}}).amount,0);
});
test('boarding cannot reuse a stale quote after revision, endpoints or service changes',()=>{
 const approved=quoteBusFare({...base,policy:tariff});
 assert.equal(sameBusFare(approved,quoteBusFare({...base,policy:tariff})),true);
 for(const q of [
  quoteBusFare({...base,policy:{...tariff,revision:2}}),
  quoteBusFare({...base,policy:tariff,line:{...base.line,serviceRevision:2}}),
  quoteBusFare({...base,policy:tariff,fromStop:'university',toStop:'ginkgo'}),
 ])assert.equal(sameBusFare(approved,q),false);
});
