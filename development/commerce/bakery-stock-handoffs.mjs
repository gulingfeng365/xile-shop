const freightSchema = 'world63-formal-batch-freight-v1';
const manufacturingSchema = 'world63-formal-manufacturing-lot-v1';
const ingredient = 'city-commodity:7';
const finishedGoods = 'city-commodity:6';
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isKey = value => typeof value === 'string' && value.length > 0 && value.length <= 160;

function sourceTransfer(firms, buyer, tag, tick) {
  if (tag?.schema !== freightSchema || tag.buyerFirmId !== buyer || !isCount(tag.sourceFirmId) ||
      !isKey(tag.transferId) || !isKey(tag.lotId) || tag.quantity !== 1) return null;
  const source = firms[tag.sourceFirmId];
  if (source?.sector !== 7 || source.city === firms[buyer].city || !Array.isArray(source.formalManufacturingLots)) return null;
  const lots = source.formalManufacturingLots.filter(lot => lot?.id === tag.lotId);
  if (lots.length !== 1) return null;
  const lot = lots[0];
  if (lot.schema !== manufacturingSchema || lot.formal !== true || lot.firmId !== tag.sourceFirmId ||
      !isCount(lot.units) || lot.units < 2 || lot.units > 3 || ![lot.held,lot.shipped,lot.released].every(isCount) ||
      lot.shipped < 1 || lot.held + lot.shipped + lot.released !== lot.units ||
      !['passed','shipped','mixed'].includes(lot.status) ||
      !isKey(lot.operator?.cid) || !isCount(lot.operator?.generation) || lot.operator.generation < 1 ||
      lot.inspection?.scope !== 'formal-stock-source-consistency-v1' || !isKey(lot.inspection.cid) ||
      !isCount(lot.inspection.generation) || lot.inspection.generation < 1 || lot.inspection.role !== 2 ||
      lot.inspection.verifiedHeld !== lot.units || lot.inspection.siteSample !== true ||
      lot.inspection.cid === lot.operator.cid && lot.inspection.generation === lot.operator.generation ||
      !Array.isArray(lot.freightTransfers) || lot.freightTransfers.length > lot.shipped) return null;
  const transfers = lot.freightTransfers.filter(item => item?.id === tag.transferId);
  if (transfers.length !== 1) return null;
  const transfer = transfers[0];
  if (transfer.schema !== freightSchema || transfer.lotId !== tag.lotId || transfer.sourceFirmId !== tag.sourceFirmId ||
      transfer.buyerFirmId !== buyer || transfer.quantity !== tag.quantity || !isCount(transfer.dispatchedTick) ||
      transfer.dispatchedTick > tick || transfer.id !== `freight:${buyer}:${transfer.dispatchedTick}:${lot.id}` ||
      transfer.initialCarrierId !== source.city * 12 + 8 || firms[transfer.initialCarrierId]?.sector !== 8 ||
      transfer.transportEvidence !== 'existing-timed-freight' || transfer.vehicleRouteVerified !== false ||
      transfer.transportTaskId !== null || transfer.sourcePayment !== 30 || transfer.carrierFee !== 3) return null;
  return transfer;
}

function arrivedReceipt(tag, transfer, firms, tick) {
  if (!isCount(tag.arrivedTick) || tag.arrivedTick <= transfer.dispatchedTick || tag.arrivedTick > tick ||
      transfer.arrivedTick !== tag.arrivedTick || !isCount(transfer.arrivedCarrierId) || firms[transfer.arrivedCarrierId]?.sector !== 8)
    return false;
  if (tag.status === 'received') return transfer.status === 'arrived' && tag.consumedTick == null && transfer.consumedTick == null;
  return tag.status === 'consumed' && transfer.status === 'consumed' && isCount(tag.consumedTick) &&
    tag.consumedTick >= tag.arrivedTick && tag.consumedTick <= tick && tag.consumedTick === transfer.consumedTick;
}

function evidence(tag, transfer) {
  return {
    transferId: tag.transferId, lotId: tag.lotId, sourceFirmId: tag.sourceFirmId, buyerFirmId: tag.buyerFirmId,
    sku: ingredient, quantity: tag.quantity, status: transfer.status, dispatchedTick: transfer.dispatchedTick,
    arrivedTick: transfer.arrivedTick ?? null, consumedTick: transfer.consumedTick ?? null,
    transportEvidence: 'existing-timed-freight', vehicleRouteVerified: false
  };
}

// Read one authoritative world snapshot supplied by its existing server owner.
// The canonical logistics and bakery model have already posted every valid
// event. The result is evidence for reconciliation, never an instruction to
// add stock, accept a delivery, charge freight or attribute finished batches.
export function reconcileBakeryStock(snapshot, buyerFirmId) {
  const firms = snapshot?.firms;
  const tick = snapshot?.tick;
  const buyer = firms?.[buyerFirmId];
  if (!Array.isArray(firms) || !isCount(tick) || !isCount(buyerFirmId) || buyer?.sector !== 6 ||
      !isCount(buyer.city) || !isCount(buyer.stock)) return {status: 'unavailable'};

  const pending = buyer.freight;
  const history = buyer.formalReceivedBatches;
  const validHistory = history === undefined || (Array.isArray(history) && history.length <= 512);
  const arrivals = validHistory && history !== undefined ? history : [];
  const claims = [pending?.formalBatch, ...arrivals];
  const counts = new Map();
  for (const claim of claims) if (isKey(claim?.transferId)) counts.set(claim.transferId, (counts.get(claim.transferId) ?? 0) + 1);

  const booked = [];
  let inTransit = null;
  let rejectedClaims = 0;
  let taggedAtBakery = 0;
  for (const [index, tag] of claims.entries()) {
    if (index === 0 && tag == null) continue;
    const transfer = counts.get(tag?.transferId) === 1 ? sourceTransfer(firms, buyerFirmId, tag, tick) : null;
    if (!transfer) {
      rejectedClaims++;
      continue;
    }
    if (index === 0) {
      if (transfer.status === 'in-transit' && transfer.arrivedTick == null && transfer.consumedTick == null &&
          pending.source === tag.sourceFirmId && isCount(pending.carrier) && firms[pending.carrier]?.sector === 8 &&
          isCount(pending.due) && pending.due > transfer.dispatchedTick) inTransit = {...evidence(tag, transfer), dueTick: pending.due};
      else rejectedClaims++;
    } else if (arrivedReceipt(tag, transfer, firms, tick)) {
      booked.push(evidence(tag, transfer));
      if (tag.status === 'received') taggedAtBakery += tag.quantity;
    } else rejectedClaims++;
  }
  const materialOnHand = isCount(buyer.material) ? buyer.material : null;
  const totalReceived = isCount(buyer.received) ? buyer.received : null;
  const countersAgree = booked.length === 0 || (totalReceived !== null && totalReceived >= booked.length &&
    materialOnHand !== null && materialOnHand >= taggedAtBakery);
  const status = !validHistory || !countersAgree ? 'inconsistent' : rejectedClaims > 0 ? 'partial' :
    inTransit || booked.length > 0 ? 'reconciled' : 'untracked';
  return {
    buyerFirmId, tick, status, coverage: 'recorded-tagged-transfers-only',
    finishedGoods: {sku: finishedGoods, onHand: buyer.stock},
    material: {sku: ingredient, onHand: materialOnHand, taggedOnHand: validHistory && countersAgree ? taggedAtBakery : null,
      attributionGap: materialOnHand !== null && validHistory && countersAgree ? materialOnHand - taggedAtBakery : null},
    inTransit: inTransit ?? (pending != null ? {status: 'unverified'} : null),
    arrivals: validHistory && countersAgree ? booked : [], rejectedClaims
  };
}
