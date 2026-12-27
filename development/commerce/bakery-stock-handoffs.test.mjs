import assert from 'node:assert/strict';
import test from 'node:test';
import {act, create, performFormalNpcRetailProduction, quote} from '../society/model.mjs';
import {offerFormalBatchFreight, chooseFormalBatchFreight, dispatchFormalBatchFreight,
  markFormalBatchArrival} from '../society/world63-formal-batch-freight.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {reconcileBakeryStock} from './bakery-stock-handoffs.mjs';

const sourceFirm = 7;
const carrierFirm = 8;
const buyerFirm = 18;
const lotId = 'lot:tagged-flour-test';

function beginFreight() {
  const state = create(shiftMs);
  const source = state.firms[sourceFirm];
  const buyer = state.firms[buyerFirm];
  const carrier = state.firms[carrierFirm];
  buyer.stock = 0;
  buyer.contract = sourceFirm;
  const localManager = 'isolated-test-manager';
  state.people[localManager] = {
    cid: 'isolated-test-manager-cid', generation: 1, firm: sourceFirm, role: 4,
    work: {done: false, last: state.now, elapsed: 1000}
  };
  source.staff.push(localManager);
  source.formalManufacturingLots = [{
    id: lotId, schema: 'world63-formal-manufacturing-lot-v1', formal: true, firmId: sourceFirm,
    status: 'passed', units: 2, held: 2, shipped: 0, released: 0,
    operator: {cid: 'isolated-test-producer', generation: 1},
    inspection: {cid: 'isolated-test-inspector', generation: 1, role: 2, verifiedHeld: 2,
      siteSample: true, scope: 'formal-stock-source-consistency-v1'}
  }];
  const spot = {room: 'district-0-7:1', x: 120, y: 80};
  const options = {spot, atWork: (firm, position) => position.room === `district-${firm.city}-${firm.sector}:1`};
  const offer = offerFormalBatchFreight(state, localManager, sourceFirm, buyerFirm, lotId, 'offer-test-flour', options);
  assert.equal(offer.ok, true);
  const selected = chooseFormalBatchFreight(state, buyerFirm);
  const dispatched = dispatchFormalBatchFreight(state, selected, carrierFirm, () => {
    buyer.cash -= 33;
    source.cash += 30;
    carrier.cash += 3;
    source.stock--;
    source.orders++;
    buyer.freight = {carrier: carrierFirm, source: sourceFirm, due: state.tick + 1, delayed: false};
  });
  assert.equal(dispatched.ok, true);
  return {state, source, carrier, buyer};
}

function postArrival({state, buyer}) {
  const pending = buyer.freight;
  state.tick = pending.due;
  state.now = state.tick * shiftMs;
  buyer.material = 1;
  buyer.received = 1;
  assert.equal(markFormalBatchArrival(state, buyerFirm, pending, 0, 0), true);
  delete buyer.freight;
}

test('one existing paid flour dispatch arrives, produces meals and supports a household purchase without reposting freight', () => {
  const fixture = beginFreight();
  const {state, source, carrier, buyer} = fixture;
  const paid = [source.cash, carrier.cash, buyer.cash];
  const onRoute = reconcileBakeryStock(state, buyerFirm);
  assert.equal(onRoute.inTransit.status, 'in-transit');
  assert.equal(onRoute.inTransit.sku, 'city-commodity:7');
  assert.equal(onRoute.material.onHand, null);
  assert.equal(onRoute.finishedGoods.onHand, 0);
  assert.equal(onRoute.inTransit.vehicleRouteVerified, false);
  assert.deepEqual(onRoute.arrivals, []);

  // A changed agreement does not erase the already-paid delivery.
  buyer.contract = undefined;
  postArrival(fixture);
  const snapshot = structuredClone(state);
  const arrived = reconcileBakeryStock(state, buyerFirm);
  assert.equal(arrived.status, 'reconciled');
  assert.deepEqual(arrived, reconcileBakeryStock(state, buyerFirm));
  assert.deepEqual(state, snapshot);
  assert.equal(arrived.inTransit, null);
  assert.equal(arrived.arrivals[0].transferId, onRoute.inTransit.transferId);
  assert.equal(arrived.arrivals[0].status, 'arrived');
  assert.deepEqual(arrived.material, {sku: 'city-commodity:7', onHand: 1, taggedOnHand: 1, attributionGap: 0});
  assert.equal(arrived.finishedGoods.onHand, 0);
  assert.deepEqual([source.cash, carrier.cash, buyer.cash], paid);

  const output = performFormalNpcRetailProduction(state, buyerFirm, 0);
  assert.deepEqual([output.inputUnits, output.outputUnits, output.sourceCredit, output.firmCost], [1, 2, 0, 2]);
  const cooked = reconcileBakeryStock(state, buyerFirm);
  assert.equal(cooked.arrivals[0].status, 'consumed');
  assert.equal(cooked.material.onHand, 0);
  assert.equal(cooked.material.taggedOnHand, 0);
  assert.equal(cooked.finishedGoods.onHand, 2);
  const price = quote(buyer);
  const actor = 'fixture-household-member';
  assert.equal(act(state, actor, {type: 'shop', firm: buyerFirm, price}), -price);
  assert.equal(state.people[actor].bag[6], 1);
  assert.equal(reconcileBakeryStock(state, buyerFirm).finishedGoods.onHand, 1);
  assert.equal(act(state, actor, {type: 'eat'}), 0);
  assert.equal(state.people[actor].bag[6], 0);
  assert.deepEqual([source.cash, carrier.cash, buyer.cash], [paid[0], paid[1], paid[2] - 2 + price]);
  assert.equal(source.formalManufacturingLots[0].freightTransfers.length, 1);
  assert.doesNotMatch(JSON.stringify(cooked), /isolated-test-manager-cid|isolated-test-inspector/);
});

test('duplicate, foreign and immature receipts cannot multiply counted stock', () => {
  const fixture = beginFreight();
  postArrival(fixture);
  const {state, buyer, source} = fixture;
  const good = buyer.formalReceivedBatches[0];
  buyer.formalReceivedBatches = [good, {...good}];
  let result = reconcileBakeryStock(state, buyerFirm);
  assert.equal(result.status, 'partial');
  assert.equal(result.rejectedClaims, 2);
  assert.deepEqual(result.arrivals, []);
  assert.equal(result.material.attributionGap, 1);

  buyer.formalReceivedBatches = [{...good, buyerFirmId: 6}];
  result = reconcileBakeryStock(state, buyerFirm);
  assert.equal(result.rejectedClaims, 1);
  assert.deepEqual(result.arrivals, []);

  buyer.formalReceivedBatches = [{...good, arrivedTick: state.tick + 1}];
  source.formalManufacturingLots[0].freightTransfers[0].arrivedTick = state.tick + 1;
  assert.equal(reconcileBakeryStock(state, buyerFirm).rejectedClaims, 1);
});

test('unverified old orders and mismatched material counters preserve raw stock and withhold attribution', () => {
  const fixture = beginFreight();
  const {state, buyer} = fixture;
  const unverified = structuredClone(state);
  delete unverified.firms[buyerFirm].freight.formalBatch;
  assert.deepEqual(reconcileBakeryStock(unverified, buyerFirm).inTransit, {status: 'unverified'});
  assert.equal(reconcileBakeryStock(unverified, buyerFirm).status, 'untracked');
  const conflicted = structuredClone(state);
  const active = conflicted.firms[buyerFirm];
  active.formalReceivedBatches = [{...active.freight.formalBatch, status: 'received', arrivedTick: state.tick}];
  assert.equal(reconcileBakeryStock(conflicted, buyerFirm).rejectedClaims, 2);

  postArrival(fixture);
  buyer.material = 0;
  const mismatch = reconcileBakeryStock(state, buyerFirm);
  assert.equal(mismatch.status, 'inconsistent');
  assert.equal(mismatch.material.onHand, 0);
  assert.equal(mismatch.material.taggedOnHand, null);
  assert.deepEqual(mismatch.arrivals, []);
  assert.deepEqual(reconcileBakeryStock(state, sourceFirm), {status: 'unavailable'});
});
