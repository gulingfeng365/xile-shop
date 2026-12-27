// National read adapter. These are logistics distances, not road geometry.
// The caller passes simulated shops and a dedicated, non-overlapping fleet.
// Never substitute the planning population or ambient traffic for vehicles.
import {address,industries} from '../../../site/city2d-jobs.js';
import {national,streetTop} from '../../../site/city2d-grid.js';
import {byDoor} from '../../../site/city2d-development.js';
import {travelKm} from '../../../site/city2d-nation.js';
import {licences,orderCost} from '../../../site/city2d-enterprise.js';
import {createSupplyChain} from './world63-supply-chain.mjs';

export function createNationalSupplyChain(world,{shops,vehicles}) {
  if (!national || licences[1].input !== 6 || orderCost !== 48 || industries[6].input !== 7)
    throw new Error('supply-chain: national food supply configuration required');
  const firms = world.firms, lanes = [], hubs = new Set();
  const storeRows = shops.map(({door,target}) => {
    const parcel = byDoor.get(door), lot = world.development?.[door];
    if (!parcel || lot?.kind !== 1 || lot.phase !== 'open' || world.enterprises?.[door]?.kind !== 1)
      throw new Error('supply-chain: actual food store required');
    return {door,target,city:parcel.city};
  });
  // Secondary branches with no verified standard address are not moved to
  // their city centre. This adapter handles the existing primary sites only.
  function primary(i,sector) {
    const f = firms[i];
    return Number.isInteger(i) && i >= 0 && i < 63*12 && f?.sector === sector &&
      i === f.city*12+sector && f.open === true && !f.sealed;
  }
  function connect(from,to,destination) {
    const source = firms[from], carrier = source.city*12+8;
    if (!primary(carrier,8)) return;
    const {i,j} = address(source.city,source.sector);
    // Same origin, parcel and national distance lookup as enterprise.order.
    const km = travelKm(i*840+300,streetTop(j)+360,destination);
    if (!Number.isFinite(km) || km <= 0) return;
    lanes.push({routeId:'supply:'+from+':'+to,from,to,km});
    hubs.add(carrier);
  }
  for (const [id,firm] of firms.entries()) {
    if (!primary(id,6)) continue;
    if (primary(firm.contract,7))
      connect(firm.contract,id,address(firm.city,6));
    for (const {door} of storeRows) connect(id,door,byDoor.get(door));
  }
  return createSupplyChain(world,{shops:storeRows,lanes,
    vehicles:vehicles.filter(v => hubs.has(v.carrier))});
}
