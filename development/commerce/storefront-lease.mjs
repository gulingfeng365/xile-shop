// Server-side candidate, no HTTP route. The owner (not request JSON) supplies
// revision-pinned buildingSpace() objects and original commercial listings.
// Housing leases, company incorporation, closed counters and unstaffed retail
// geometry alone are not permission to offer a unit.
const id = x => typeof x === 'string' && x.trim()===x && x.length>0 && x.length<=160;
const nat = n => Number.isSafeInteger(n) && n>=0;
const positive = n => nat(n) && n>0;
const failure = reason => ({ok:false,reason});
const locationMatches = (s,l) => s && l && s.kind==='building' &&
  s.use==='retail' && id(s.id) && s.id===l.buildingId && s.door?.id===s.id &&
  s.district===l.district && id(s.district) && Number.isFinite(s.usableM2) &&
  s.usableM2>0 && Array.isArray(s.door.point) && s.door.point.length===2 &&
  s.door.point.every(Number.isFinite);
function validListing(s,l,now) {
  return locationMatches(s,l) && id(l.unitId) && id(l.id) && id(l.revision) &&
    id(l.rightId) && l.canLet===true && l.use==='commercial' &&
    l.occupancy==='vacant' && l.existingOperator===null && l.tenant===null &&
    l.currency==='联邦币' && nat(l.rent) && nat(l.deposit) && positive(l.periodMs) &&
    nat(l.startsAt) && l.startsAt<=now && positive(l.endsAt) && now<l.endsAt &&
    Number.isFinite(l.letM2) && l.letM2>0 && l.letM2<=s.usableM2;
}
// Compare the decimal values in the owner records exactly, including exponent
// notation. 324 decimal places cover the smallest positive finite JS number.
function areaUnits(n){
  const [mantissa,power='0']=String(n).split('e');
  const [whole,fraction='']=mantissa.split('.');
  return BigInt(whole+fraction)*10n**BigInt(324+Number(power)-fraction.length);
}
// One record per physical unit, regardless of vacancy, quote dates or tenant.
// A public page can detect contradictions, never certify an entire building.
// Owners must also apply this to their full immutable inventory before paging.
export function inventorySpaces(units,locate){
  const spaces=new Map(),remaining=new Map();
  for(const unit of units){
    const {buildingId:key,district,letM2}=unit;
    if(!spaces.has(key)){
      const space=locate(district,key);
      spaces.set(key,space);
      if(locationMatches(space,unit))remaining.set(key,areaUnits(space.usableM2));
    }
    const space=spaces.get(key);
    if(!locationMatches(space,unit)||!Number.isFinite(letM2)||letM2<=0){
      spaces.set(key,null);continue;
    }
    const rest=remaining.get(key)-areaUnits(letM2);
    if(rest<0n)spaces.set(key,null);
    remaining.set(key,rest);
  }
  return spaces;
}
// Bound the input at the owner query by district and cursor. Do not scan the
// entire national map. Inconsistent or duplicate public listings are withheld.
export function directory({district, listings, locate, now}) {
  if(!id(district)||!nat(now)||!Array.isArray(listings)||listings.length>128||
     typeof locate!=='function') throw RangeError('expected one bounded owner page');
  const units=new Set(), ids=new Set(), duplicates=new Set(), duplicateIds=new Set();
  for(const l of listings){
    if(!l||l.district!==district)continue;
    if(units.has(l.unitId))duplicates.add(l.unitId);
    if(ids.has(l.id))duplicateIds.add(l.id);
    units.add(l.unitId);ids.add(l.id);
  }
  const spaces=inventorySpaces(listings.filter(l=>l?.district===district),locate);
  const rows=[];
  for(const l of listings){
    if(!l||l.district!==district||duplicates.has(l.unitId)||duplicateIds.has(l.id))continue;
    const s=spaces.get(l.buildingId);
    if(!validListing(s,l,now))continue;
    // Publish no principal, owner-right key or internal booking receipt.
    rows.push({id:l.id,revision:l.revision,unitId:l.unitId,buildingId:s.id,
      district,door:[...s.door.point],letM2:l.letM2,rent:l.rent,deposit:l.deposit,
      currency:l.currency,periodMs:l.periodMs,validUntil:l.endsAt});
  }
  return rows;
}
// A sales scenario, NOT income, not a purchase, and neither predicted visits
// nor indoor entries are settled sales. Values refer to the same rent period.
export function scenario({rent,otherFixed,salePrice,unitCost,visits,conversion}){
  if(![rent,otherFixed,salePrice,unitCost,visits].every(nat)||
    !Number.isFinite(conversion)||conversion<0||conversion>1)return null;
  const units=Math.floor(visits*conversion),margin=salePrice-unitCost,cost=rent+otherFixed;
  const estimatedNet=units*margin-cost,breakEvenUnits=margin>0?Math.ceil(cost/margin):cost===0?0:null;
  if(![cost,units*margin,estimatedNet].every(Number.isSafeInteger))return null;
  return {units,estimatedNet,breakEvenUnits,bookedRevenue:null};
}
// Connection point for original commercial-property/enterprise/financial
// owners. 'session' must be resolved server-side. One atomic transaction must
// cover rights, affordability, occupancy, tenant, company binding & replay.
// No fallback transaction or credit. Use cumulative game time, not wall time.
export async function takeListing(owner,session,req){
  session={principal:session?.principal,role:session?.role};
  req={requestId:req?.requestId,listingId:req?.listingId,revision:req?.revision,unitId:req?.unitId,firmId:req?.firmId};
  if(!id(session?.principal)||!id(session?.role)||!id(req?.requestId)||
    !id(req.listingId)||!id(req.revision)||!id(req.unitId)||!id(req.firmId))
    return failure('invalid-request');
  if(typeof owner?.transaction!=='function')return failure('commercial-owner-unavailable');
  const key=JSON.stringify([session.principal,session.role,req.requestId]);
  const fingerprint=JSON.stringify([req.listingId,req.revision,req.unitId,req.firmId]);
  return owner.transaction(async tx=>{
    const previous=await tx.replay(key);
    if(previous)return previous.fingerprint===fingerprint?previous.result:failure('request-id-reused');
    const [listing,firm,now]=await Promise.all([tx.listing(req.listingId),tx.managedFirm(session,req.firmId),tx.elapsed()]);
    if(!firm||firm.id!==req.firmId||!nat(firm.city)||firm.sealed!==false)return failure('not-managed');
    if(!listing||listing.id!==req.listingId||listing.unitId!==req.unitId||
       listing.revision!==req.revision||listing.city!==firm.city)return failure('stale-or-ineligible');
    const space=await tx.space(listing.district,listing.buildingId);
    if(!nat(now)||!validListing(space,listing,now))return failure('not-vacant-or-expired');
    if(typeof tx.coversUnit!=='function'||await tx.coversUnit(listing)!==true)
      return failure('unverified-building-inventory');
    // Owner atomically rechecks exclusivity across ALL listings of the unit,
    // debits actual terms, records original lease and binds the managed firm.
    // Commit idempotency key+fingerprint+result in the same transaction.
    return tx.accept({key,fingerprint,session,firm,listing});
  });
}
