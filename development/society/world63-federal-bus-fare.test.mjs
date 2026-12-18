import assert from 'node:assert/strict';
import test from 'node:test';
import {readFederalBusFare} from './world63-federal-bus-fare.mjs';

const routeKey='federal-avenue-bus:01',serviceId=routeKey+':synthetic:8:0';
const service={serviceId,routeKey,status:'operating',worldEpoch:'fixture-world',operatorId:'fixture-operator',
 openedWorldMs:100,departWorldMs:190};
const rate={routeKey,worldEpoch:service.worldEpoch,operatorId:service.operatorId,
 state:'approved',fareVersion:'fixture-v1',approvalId:'fixture-approval-1',
 amount:17,currency:'federal-coins',receivableRef:'fixture-payee',validFromWorldMs:110,validUntilWorldMs:200};
const payee={ref:rate.receivableRef,kind:'operator-receivable',state:'active',currency:rate.currency,
 operatorId:service.operatorId,worldEpoch:service.worldEpoch};
const input={serviceId,worldMs:110};
const reads={readOperatingService:async()=>({...service}),
 readApprovedFares:async()=>[{...rate}],readOfficialReceivable:async()=>({...payee})};

test('existing schedule shape and absent authoritative approved tariff cannot return any fare',async()=>{
 let lookedUp=false;
 const publicTimetable={serviceId,routeKey,openedWorldMs:100,departWorldMs:190,doors:true};
 for(const q of [
  await readFederalBusFare(input),
  await readFederalBusFare(input,{...reads,readOperatingService:async()=>publicTimetable,
   readApprovedFares:async()=>{lookedUp=true;return [rate]}}),
  await readFederalBusFare(input,{...reads,readApprovedFares:async()=>[]})
 ]){
  assert.equal(q.ok,false); assert.equal(q.state,'unavailable'); assert.ok(!('amount' in q)); assert.ok(!('receivableRef' in q));
 }
 assert.equal(lookedUp,false);
});
test('synthetic rate must be exact for service, operator, approved version and half-open window',async()=>{
 const open=await readFederalBusFare({...input,amount:999,operatorId:'ignored'},reads);
 assert.deepEqual(open,{ok:true,state:'quoted',routeKey,serviceId,worldEpoch:'fixture-world',operatorId:'fixture-operator',
  fareVersion:'fixture-v1',approvalId:'fixture-approval-1',amount:17,currency:'federal-coins',receivableRef:'fixture-payee',
  validFromWorldMs:110,validUntilWorldMs:190});
 assert.equal((await readFederalBusFare({...input,worldMs:109},reads)).code,'rate-unavailable');
 assert.equal((await readFederalBusFare({...input,worldMs:190},reads)).code,'service-not-current');
 const short={...reads,readApprovedFares:async()=>[{...rate,validUntilWorldMs:125}]};
 assert.equal((await readFederalBusFare({...input,worldMs:124},short)).ok,true);
 assert.equal((await readFederalBusFare({...input,worldMs:125},short)).code,'rate-unavailable');
 assert.equal((await readFederalBusFare({...input,serviceId:serviceId+'1'},reads)).code,'service-not-current');
});
test('ambiguity, pending approval, fake free amounts and wrong receivable all reject',async()=>{
 for(const [rates,code] of [
  [[rate,{...rate,fareVersion:'fixture-v2'}],'rate-ambiguous'],
  [[{...rate,state:'pending'}],'rate-invalid'],
  [[{...rate,approvalId:''}],'rate-invalid'],
  [[{...rate,amount:0}],'rate-invalid'],
  [[{...rate,operatorId:'different'}],'rate-unavailable'],
  [[{...rate,worldEpoch:'different'}],'rate-unavailable'],
 ]){
  assert.deepEqual(await readFederalBusFare(input,{...reads,readApprovedFares:async()=>rates}),
   {ok:false,state:'unavailable',code});
 }
 for(const worse of [{state:'frozen'},{ref:'unrelated'},{operatorId:'wrong'},{worldEpoch:'wrong'}]){
  assert.equal((await readFederalBusFare(input,{...reads,
   readOfficialReceivable:async()=>({...payee,...worse})})).code,'payee-unverified');
 }
 assert.equal((await readFederalBusFare(input,{...reads,readApprovedFares:async()=>{throw Error('fixture source offline')}})).code,
  'fare-authority-unavailable');
});

test('other route is refused; a preexisting ticket is not a quote field and is never repriced',async()=>{
 assert.equal((await readFederalBusFare(input,{...reads,
  readOperatingService:async()=>({...service,routeKey:'apricot-north-bus:06'})})).code,'service-not-current');
 const originalTicket=Object.freeze({serviceId,fareVersion:'old-issued-version',amount:11});
 const q=await readFederalBusFare({...input,originalTicket},{...reads,
  readApprovedFares:async()=>[{...rate,amount:19,fareVersion:'fixture-new-version'}]});
 assert.equal(q.amount,19);
 assert.deepEqual(originalTicket,{serviceId,fareVersion:'old-issued-version',amount:11});
 assert.ok(!('originalTicket' in q));
});
