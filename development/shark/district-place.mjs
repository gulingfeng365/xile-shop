// Read-only join for isolated Place/Demand integration. Physical anchors and
// lease links are server inputs, never player payloads or inferred from doorXY.
const number = x => Number.isSafeInteger(x) && x >= 0;
const id = x => typeof x === 'string' && x.trim() !== '';
const no = (code, candidates) => Object.freeze({
  ok:false, code, ...(candidates ? {candidates:Object.freeze([...candidates])} : {})
});
const sameRevision = (place, ref) => !!ref &&
  place.buildingId === ref.buildingId && place.revision === ref.placeRevision &&
  place.sourcePlotId === ref.sourcePlotId;

export function joinCandidatePlace({place, anchor, space, demand, context}) {
  if (!place || !['available','active'].includes(place.state) ||
      !id(place.buildingId) || !id(place.sourcePlotId) || !number(place.revision))
    return no('place-not-active');
  if (!anchor) return no('place-anchor-missing');
  if (!sameRevision(place, anchor)) return no('place-anchor-stale');
  if (place.settlementLevel !== 'city' || place.settlementId !== anchor.cityId || !id(anchor.cityId))
    return no('place-city-unverified');
  const meta=space?.metadata;
  if (anchor.frame !== 'XL-KM-SE-1' || !id(anchor.geoVersion) || !id(anchor.sourceRevision) ||
      anchor.frame !== meta?.frame || anchor.geoVersion !== meta.version ||
      anchor.sourceRevision !== meta.sourceRevision || meta.status !== 'candidate')
    return no('space-version-mismatch');
  const point = anchor.pointEastSouthKm;
  if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite))
    return no('place-anchor-invalid');
  if (demand?.schema !== 'xile-macro-candidate-demand-fixture/1' ||
      demand.status !== 'candidate' || demand.productionApproved !== false ||
      demand.sourceRevision !== meta.version || !Array.isArray(demand.districts))
    return no('demand-version-mismatch');
  let found, boundary;
  try {
    found=space.districtAt(...point,context);
    if (found.ambiguous) return no('district-ambiguous',found.candidates);
    if (!found.districtId) return no('district-unlocated');
    boundary=space.getDistrictBoundary(found.districtId,context);
  } catch {
    return no('space-unavailable');
  }
  if (boundary?.cityId !== anchor.cityId) return no('district-city-mismatch');
  const rows=demand.districts.filter(row=>row.districtId===found.districtId);
  if (rows.length !== 1) return no('district-demand-missing-or-duplicate');
  const row=rows[0];
  if (row.period !== demand.period || !number(row.residents) ||
      !number(row.urban) || !number(row.rural) || row.residents !== row.urban + row.rural ||
      (row.ruralHouseholds === null ? row.ruralHouseholdsStatus !== 'unknown' : !number(row.ruralHouseholds)))
    return no('district-demand-invalid');
  return Object.freeze({
    ok:true, status:'candidate', canWrite:false, districtId:found.districtId, cityId:anchor.cityId,
    geoVersion:meta.version, buildingId:place.buildingId, placeRevision:place.revision,
    sourcePlotId:place.sourcePlotId, legacyAddress:place.legacyAddress,
    demand:Object.freeze({period:row.period,residents:row.residents,urban:row.urban,
      rural:row.rural,ruralHouseholds:row.ruralHouseholds})
  });
}

// Reads an existing lease (unit/city/until). A matching city alone does not
// identify a building. No returned preview confers eviction or payment rights.
export function inspectCandidateLease({lease,tick,unitCityId,link,placement}) {
  if (!placement?.ok || placement.status !== 'candidate' || placement.canWrite !== false)
    return no('place-not-resolved');
  if (!number(tick) || !number(lease?.unit) || !number(lease.city) ||
      !number(lease.until) || lease.until <= tick)
    return no('lease-missing-or-expired');
  if (!link) return no('lease-place-link-missing');
  if (unitCityId !== placement.cityId || link.geoVersion !== placement.geoVersion ||
      link.unit !== lease.unit || link.cityId !== placement.cityId ||
      link.buildingId !== placement.buildingId || link.sourcePlotId !== placement.sourcePlotId ||
      link.placeRevision !== placement.placeRevision)
    return no('lease-place-link-mismatch');
  return Object.freeze({ok:true,status:'candidate',canWrite:false,unit:lease.unit,
    buildingId:placement.buildingId,placeRevision:placement.placeRevision,
    districtId:placement.districtId,legacyAddress:placement.legacyAddress});
}
