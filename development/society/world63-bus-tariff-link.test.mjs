import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectProductionBusTariffLink as read} from './world63-bus-tariff-link.mjs';

const d='a'.repeat(64);
const route={source:'silver-reviewed-timetable-v1',route:'silver-bus:01',routeRevision:'silver-right-berths-v1',worldMs:1200};
const operator={source:'approved-world63-transit-operator-v1',operatorId:'fixture-company',revenueLedgerId:'fixture-ledger',
 operatorAuthorizationId:'fixture-auth',authorizationDigest:d};
const decision={source:'verified-world63-fare-decision-v1',decisionId:'fixture-decision',approvalDigest:'b'.repeat(64),
 tariffId:'fixture-fare',tariffRevision:'fixture-rev-1',route:route.route,routeRevision:route.routeRevision,
 operatorId:operator.operatorId,revenueLedgerId:operator.revenueLedgerId,operatorAuthorizationId:operator.operatorAuthorizationId,
 operatorAuthorizationDigest:d,effectiveMs:1200,endsMs:1800};
const inspect=(part={})=>read({route,operator,decision,...part});
function closed(out){assert.equal(out.mayCharge,false);assert.equal(out.mayEdit,false);assert.equal(Object.hasOwn(out,'fare'),false)}
test('the default production bridge has no fare and cannot link or pay the retired four stops',()=>{
 const blank=read();closed(blank);assert.equal(blank.status,'unavailable');assert.equal(blank.missing.length,3);
 const old=inspect({route:{...route,route:'Y1'},decision:{...decision,route:'Y1'}});
 closed(old);assert.equal(old.status,'unavailable');assert.deepEqual(old.missing,['reviewed-physical-route']);
});
test('even an explicitly linked fixture is read-only; wrong actor, route revision or decision window stay closed',()=>{
 const linked=inspect();closed(linked);assert.deepEqual(linked,{status:'linked-review-only',missing:[],mayCharge:false,mayEdit:false});
 for(const part of [{operator:{...operator,source:'user-role-claim'}},{operator:{...operator,revenueLedgerId:'wrong'}},
  {operator:{...operator,authorizationDigest:'c'.repeat(64)}},{route:{...route,routeRevision:'other'}},
  {route:{...route,worldMs:1199}},{route:{...route,worldMs:1800}},
  {decision:{...decision,operatorAuthorizationId:'revoked'}},{decision:{...decision,approvalDigest:'unsigned'}}]){
  const result=inspect(part);closed(result);assert.equal(result.status,'unavailable');
 }
});
