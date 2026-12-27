// Isolated food supply simulation. Reads a server-side society snapshot once,
// keeps only the fields below and never posts a sale, freight or inventory
// change to society_world. No implicit vehicle, route, money or free stock.
const schema = 'world63-supply-chain-v1';
import {shiftMs} from '../../../site/city2d-jobs.js';
import {access} from '../weather.mjs';
const nat = x => Number.isSafeInteger(x) && x >= 0;
const city = x => nat(x) && x < 63;
const key = x => typeof x === 'string' && x.length > 0 && x.length <= 160;
const order = (a,b) => a < b ? -1 : a > b ? 1 : 0;
function requireValue(ok, why) {
  if (!ok) throw new Error('supply-chain: ' + why);
}
function plus(x,y) {
  requireValue(nat(x) && nat(y) && nat(x+y), 'invalid quantity or time');
  return x+y;
}
const active = q => q.open === true && !q.sealed;

// Sector 7 is the mill. Sector 6 processes flour and is the existing bulk
// supplier for kind-1 stores. Sector 8 is a carrier, never a stock source.
// As in model.freight, only free inventory participates. Existing freight,
// held lots and enterprise deliveries belong exclusively to the old owner.
export function createSupplyChain(world, {shops, lanes, vehicles}) {
  requireValue(nat(world?.now) && Array.isArray(world.firms) &&
    Array.isArray(shops) && Array.isArray(lanes) && Array.isArray(vehicles), 'invalid snapshot');
  const nodes = {};
  function addFirm(id, sector) {
    const q = world.firms[id];
    requireValue(nat(id) && q?.sector === sector && city(q.city) &&
      nat(q.stock) && nat(q.cash), 'invalid firm');
    if (nodes[id]) return nodes[id];
    const node = nodes[id] = {id,sector,city:q.city,stock:q.stock,cash:q.cash,open:active(q)};
    if (sector === 8) {
      requireValue(id === q.city*12+8 && nat(q.worksUntil ?? 0), 'invalid carrier');
      node.readyAt = plus(0,(q.worksUntil ?? 0)*shiftMs);
      const d = world.districts?.[q.city];
      node.clearance = {passUntil:plus(0,d?.passUntil ?? 0),protectedUntil:plus(0,d?.protectedUntil ?? 0)};
    } else if (sector === 6) {
      const held = (q.formalReceivedBatches ?? []).filter(x => x.status === 'received').length;
      requireValue(nat(q.material ?? 0) && held <= (q.material ?? 0) &&
        nat(q.branches ?? 1) && (q.branches ?? 1) > 0, 'invalid materials');
      node.material = (q.material ?? 0)-held;
      node.capacity = plus(0,20*(q.branches ?? 1));
      node.waitForOwner = !!q.freight || held > 0;
      node.tuned = q.tuned === true;
    }
    return node;
  }
  for (const {door,city:town,target=6} of shops) {
    const q = world.enterprises?.[door];
    requireValue(key(door) && /^road-\d+$/.test(door) && !nodes[door] && city(town) &&
      q?.kind === 1 && nat(q.stock) && nat(q.cash) && nat(target) && target <= 24, 'invalid store');
    nodes[door] = {id:door,city:town,sector:'shop',stock:q.stock,cash:q.cash,open:active(q),
      target,waitForOwner:!!q.delivery,requested:0,fulfilled:0,shortage:0};
  }
  const routes = new Set();
  const paths = lanes.map(({routeId,from,to,km,readyAt=0}) => {
    requireValue(key(routeId) && !routes.has(routeId) && nat(readyAt) &&
      Number.isFinite(km) && km > 0, 'invalid route');
    routes.add(routeId);
    const mill = nat(to);
    if (mill) {
      addFirm(to,6);
      requireValue(world.firms[to].contract === from, 'factory contract mismatch');
    } else requireValue(typeof to === 'string' && nodes[to]?.sector === 'shop', 'unregistered store');
    const source = addFirm(from,mill ? 7 : 6);
    const carrier = source.city*12+8;
    addFirm(carrier,8);
    return {routeId,from,to,km,carrier,readyAt,travelMs:plus(0,Math.ceil(km*60000))};
  }).sort((a,b) => a.km-b.km || order(a.routeId,b.routeId));
  const ids = new Set();
  const fleet = vehicles.map(({id,style,carrier,capacity,availableAt=0,until=null}) => {
    addFirm(carrier,8);
    requireValue(key(id) && !ids.has(id) && ['truck','van'].includes(style) &&
      nat(carrier) && nodes[carrier]?.sector === 8 && nat(capacity) && capacity &&
      nat(availableAt) && (until === null || (nat(until) && until > availableAt)), 'invalid vehicle');
    ids.add(id);
    return {id,style,carrier,capacity,availableAt,until};
  }).sort((a,b) => a.capacity-b.capacity || order(a.id,b.id));
  const state = {schema,simulationOnly:true,now:world.now,nodes,lanes:paths,vehicles:fleet,
    sent:0,arrived:0,laneHistoryOffset:0,completedBatches:0,produced:0,extraPacks:0,output:0,tax:0};
  state.initial = inventory(state);
  return state;
}

// Event sequences are local to each store or mill. A late duplicate has no
// effect. A missing sequence must be recovered before accepting a later one.
function accept(node, seq, units) {
  requireValue(nat(seq) && seq > 0 && nat(units) && units > 0, 'invalid event');
  if (seq <= (node.seq ?? 0)) {
    requireValue(seq !== node.seq || node.lastUnits === units, 'conflicting replay');
    return false;
  }
  requireValue(seq === (node.seq ?? 0)+1, 'sequence gap');
  node.seq = seq;
  node.lastUnits = units;
  return true;
}
function serve(store) {
  const units = Math.min(store.stock,store.shortage);
  store.stock -= units;
  store.shortage -= units;
  store.fulfilled += units;
}
// Orders become road traffic at the end of loading. Mark that transition
// exactly once even when a catch-up jumps straight past the return event.
function countDeparture(t,lane) {
  lane.departures = plus(lane.departures ?? 0,1);
  t.departed = true;
}
function settle(state,lanes) {
  const {now,nodes} = state;
  for (const v of state.vehicles) {
    const t = v.trip;
    if (!t) continue;
    if (!t.departed && !t.unloaded && t.departedAt <= now) countDeparture(t,lanes.get(t.routeId));
    if (t.due <= now && !t.unloaded) {
      const lane = lanes.get(t.routeId);
      lane.arrivals = plus(lane.arrivals ?? 0,1);
      const buyer = nodes[t.to];
      if (buyer.sector === 6) buyer.material++;
      else {
        buyer.stock += 6;
        state.completedBatches++;
        serve(buyer);
      }
      t.unloaded = true;
      state.arrived++;
      delete buyer.incoming;
    }
    if (t.returnAt <= now) delete v.trip;
  }
  for (const q of Object.values(nodes)) {
    if (q.bakeUntil <= now) {
      const packs = q.tuned ? 3 : 2;
      q.stock += packs;
      q.tuned = false;
      state.produced++;
      state.extraPacks += packs-2;
      delete q.bakeUntil;
    }
  }
}
function dispatch(state, route, vehicle) {
  const {now,nodes} = state;
  const from = nodes[route.from], to = nodes[route.to], carrier = nodes[route.carrier];
  const mill = from.sector === 7;
  const [units,price,fee] = mill ? [1,30,3] : [2,36,12];
  requireValue(!to.incoming && from.stock >= units && to.cash >= price+fee &&
    !vehicle.trip && vehicle.capacity >= units, 'unavailable shipment');
  const departedAt = plus(now,300000);
  const due = plus(departedAt,route.travelMs);
  const returnAt = plus(due,route.travelMs);
  from.stock -= units;
  to.cash -= price+fee;
  from.cash = plus(from.cash,price);
  carrier.cash = plus(carrier.cash,fee);
  to.incoming = ++state.sent;
  vehicle.availableAt = returnAt;
  vehicle.trip = {id:to.incoming,routeId:route.routeId,from:from.id,to:to.id,
    departedAt,due,returnAt,km:route.km,units,unloaded:false};
}

// One inbound order per destination. Arrival, unloading and vehicle return
// are distinct events. The same truck cannot appear at its origin instantly.
// Use the existing weather access rule. Test dispatch, loaded departure
// and predicted delivery before reserving an intercity vehicle. The same
// city pass or completed protection works that open regular freight apply.
function openWindow(hub,at,travelMs) {
  const districts = {[hub.city]:hub.clearance};
  for (let i=0; i<42; i++) {
    const blocked = [0,300000,300000+travelMs].find(delta =>
      !access({tick:Math.floor(plus(at,delta)/shiftMs),districts},hub.city));
    if (blocked === undefined) return at;
    at = (Math.floor((at+blocked)/shiftMs)+1)*shiftMs-blocked;
  }
  return Infinity;
}
function schedule(state, incoming, fleet) {
  const {nodes,now} = state;
  let next = Infinity;
  const wake = at => { if (at > now && at < next) next = at; };
  const booked = new Map();
  for (const v of state.vehicles) if (v.booking) booked.set(v.booking.shop,v);
  function release(shop) {
    const v = booked.get(shop.id);
    if (v) {
      delete v.booking;
      booked.delete(shop.id);
    }
    if (shop.supplier !== undefined) {
      delete nodes[shop.supplier].reservedFor;
      delete shop.supplier;
    }
  }
  function truckFor(lane,units,earliest=now,upstream=null) {
    const hub = nodes[lane.carrier];
    if (!hub.open) return;
    let future;
    for (const v of fleet.get(lane.carrier) ?? []) {
      if (v.capacity < units) continue;
      // With one shared vehicle it must get back from the mill before it
      // can load a store order, even if the baker has already finished.
      const back = v === upstream?.vehicle ? now+300000+2*upstream.route.travelMs : now;
      let at = Math.max(earliest,v.availableAt,lane.readyAt,hub.readyAt,back);
      if (nodes[lane.from].city !== nodes[lane.to].city) at=openWindow(hub,at,lane.travelMs);
      if (!Number.isFinite(at)) continue;
      const backAt = at+300000+2*lane.travelMs;
      if (v.until !== null && backAt > v.until) continue;
      // A shorter job may use a booked van if it can get back in time.
      // Never promise the same finite last-mile shift to two bakeries.
      if (v.booking && v.booking.shop !== lane.to && (earliest > now || backAt > v.booking.at)) continue;
      if (at === now) return {vehicle:v,at};
      if (earliest === now) wake(at);
      if (!future || at < future.at) future = {vehicle:v,at};
    }
    return future;
  }
  // Check both legs before buying a batch. Do not reserve a mill's stock
  // when the only last-mile shift ends before processing can finish.
  function plan(bakery,lane) {
    if (bakery.waitForOwner || bakery.stock+(bakery.tuned ? 3 : 2) > bakery.capacity) return;
    if (bakery.material) {
      const delivery = truckFor(lane,2,now+shiftMs);
      if (bakery.cash >= 32 && delivery) return {bakery,delivery};
    } else if (bakery.cash >= 80) {
      for (const route of incoming.get(bakery.id) ?? []) {
        const mill = nodes[route.from];
        if (!mill.open || !mill.stock) continue;
        const first = truckFor(route,1);
        if (first?.at !== now) continue;
        const load = {bakery,route,vehicle:first.vehicle};
        const delivery = truckFor(lane,2,now+300000+route.travelMs+shiftMs,load);
        if (delivery) return {...load,delivery};
      }
    }
  }
  const stores = Object.values(nodes).filter(q => q.sector === 'shop')
    .sort((a,b) => (a.waitingSince ?? now)-(b.waitingSince ?? now) || order(a.id,b.id));
  // A snapshot made before vehicle bookings may contain a reserved batch
  // whose only courier has finished work. Release the association, not the
  // inventory. Another shop or supplier can still make use of that stock.
  for (const shop of stores) if (shop.supplier !== undefined) {
    const q = nodes[shop.supplier];
    if (q.bakeUntil || q.incoming) continue;
    const earliest = q.stock >= 2 ? now : now+shiftMs;
    if (!(incoming.get(shop.id) ?? []).some(l => l.from === q.id && truckFor(l,2,earliest)))
      release(shop);
  }
  for (const shop of stores) {
    if (!shop.open || shop.waitForOwner || shop.incoming || shop.stock > 18 ||
        shop.cash < 48 || shop.stock >= Math.max(shop.target,shop.shortage)) continue;
    shop.waitingSince ??= now;
    let fallback;
    for (const lane of incoming.get(shop.id) ?? []) {
      const bakery = nodes[lane.from];
      if (!bakery.open || (bakery.reservedFor && bakery.reservedFor !== shop.id) ||
          (shop.supplier !== undefined && shop.supplier !== bakery.id) ||
          bakery.incoming || bakery.bakeUntil) continue;
      if (bakery.stock >= 2) {
        const offer = truckFor(lane,2);
        if (offer?.at !== now) continue;
        dispatch(state,lane,offer.vehicle);
        delete shop.waitingSince;
        release(shop);
        break;
      }
      fallback ??= plan(bakery,lane);
    }
    if (shop.incoming || !fallback) continue;
    const {bakery,route,vehicle,delivery} = fallback;
    if (route) dispatch(state,route,vehicle);
    else {
      bakery.material--;
      bakery.cash -= 2;
      state.tax += 2;
      bakery.bakeUntil = plus(now,shiftMs);
    }
    // Binding a production batch to its store avoids ordering twice if
    // stock becomes available elsewhere during the manufacturing shift.
    release(shop);
    if (delivery.vehicle.until !== null) {
      delivery.vehicle.booking = {shop:shop.id,at:delivery.at};
      booked.set(shop.id,delivery.vehicle);
    }
    bakery.reservedFor = shop.id;
    shop.supplier = bakery.id;
  }
  for (const q of Object.values(nodes)) wake(q.bakeUntil);
  for (const v of state.vehicles) if (v.trip) {
    wake(v.trip.due);
    wake(v.trip.returnAt);
  }
  return next;
}

function group(items,field) {
  const map = new Map();
  for (const x of items) {
    if (!map.has(x[field])) map.set(x[field],[]);
    map.get(x[field]).push(x);
  }
  return map;
}

// Demand represents units requested, not receipts or free sales. Production
// notifications only replenish the simulation's free mill stock. Neither
// stream authorizes initiating a real shop order on a player's behalf.
export function advanceSupplyChain(previous,{now,demand=[],output=[]}) {
  requireValue(previous?.schema === schema && previous.simulationOnly === true &&
    nat(now) && now >= previous.now, 'invalid clock or snapshot');
  checkSupplyChain(previous);
  const state = structuredClone(previous);
  const incoming = group(state.lanes,'to'), fleet = group(state.vehicles,'carrier');
  const lanes = new Map(state.lanes.map(l => [l.routeId,l]));
  // Old v1 snapshots retain the global totals, but completed historical
  // shipments cannot be assigned to any particular lane retrospectively.
  state.laneHistoryOffset ??= state.arrived;
  while (state.now < now) {
    settle(state,lanes);
    const next = schedule(state,incoming,fleet);
    state.now = Math.min(next,now);
  }
  settle(state,lanes);
  for (const {door,seq,units} of demand) {
    const shop = state.nodes[door];
    requireValue(typeof door === 'string' && shop?.sector === 'shop' && shop.open, 'invalid demand');
    if (!accept(shop,seq,units)) continue;
    shop.requested = plus(shop.requested,units);
    shop.shortage += units;
    serve(shop);
  }
  for (const {firm,seq,units} of output) {
    const mill = state.nodes[firm];
    requireValue(nat(firm) && mill?.sector === 7 && mill.open, 'invalid factory');
    if (!accept(mill,seq,units)) continue;
    mill.stock = plus(mill.stock,units);
    state.output = plus(state.output,units);
  }
  schedule(state,incoming,fleet);
  checkSupplyChain(state);
  return state;
}

function inventory(s) {
  const totals = {cash:s.tax,flour:0,packs:0,meals:0,requested:0,fulfilled:0,shortage:0,inTransit:0};
  for (const q of Object.values(s.nodes)) {
    totals.cash = plus(totals.cash,q.cash);
    if (q.sector === 7) totals.flour = plus(totals.flour,q.stock);
    if (q.sector === 6) {
      totals.flour = plus(totals.flour,plus(q.material,Number(q.bakeUntil !== undefined)));
      totals.packs = plus(totals.packs,q.stock);
    }
    if (q.sector === 'shop') {
      totals.meals = plus(totals.meals,q.stock);
      for (const field of ['requested','fulfilled','shortage']) totals[field] = plus(totals[field],q[field]);
      requireValue(q.requested === q.fulfilled+q.shortage, 'unbalanced store demand');
    }
  }
  const underway = new Set();
  for (const {trip} of s.vehicles) if (trip && !trip.unloaded) {
    requireValue(!underway.has(trip.id) && s.nodes[trip.to]?.incoming === trip.id, 'duplicate or orphan shipment');
    underway.add(trip.id);
    totals.inTransit++;
    const kind = s.nodes[trip.from].sector === 7 ? 'flour' : 'packs';
    totals[kind] = plus(totals[kind],trip.units);
  }
  for (const q of Object.values(s.nodes)) if (q.incoming) {
    requireValue(underway.has(q.incoming),'missing shipment');
  }
  return totals;
}

export function checkSupplyChain(s) {
  const t = inventory(s);
  requireValue(t.cash === s.initial.cash && s.arrived+t.inTransit === s.sent &&
    t.flour+s.produced === s.initial.flour+s.output &&
    t.packs+2*s.completedBatches === s.initial.packs+2*s.produced+s.extraPacks &&
    t.meals+t.fulfilled === s.initial.meals+6*s.completedBatches, 'inventory reconciliation failed');
  if (s.laneHistoryOffset !== undefined) {
    let arrivals = plus(0,s.laneHistoryOffset);
    const moving = new Map();
    for (const {trip} of s.vehicles) if (trip && !trip.unloaded) {
      requireValue(!!trip.departed === (trip.departedAt <= s.now), 'departure mismatch');
      if (trip.departed) moving.set(trip.routeId,(moving.get(trip.routeId) ?? 0)+1);
    }
    for (const lane of s.lanes) {
      arrivals = plus(arrivals,lane.arrivals ?? 0);
      requireValue((lane.departures ?? 0) === plus(lane.arrivals ?? 0,moving.get(lane.routeId) ?? 0),
        'lane reconciliation failed');
      moving.delete(lane.routeId);
    }
    requireValue(!moving.size && arrivals === s.arrived,'arrival mismatch');
  }
  return t;
}

// Cumulative loaded trips. Subtract two snapshots to feed utility windows.
// Empty returns, dispatch reservations, and repeated scene reads add nothing.
export function supplyChainLaneTotals(state) {
  const legacy = new Map();
  if (state.laneHistoryOffset === undefined) {
    for (const {trip} of state.vehicles) if (trip && !trip.unloaded && trip.departedAt <= state.now)
      legacy.set(trip.routeId,(legacy.get(trip.routeId) ?? 0)+1);
  }
  return state.lanes.map(({routeId,from,to,departures,arrivals}) => ({
    routeId,from,to,fromCity:state.nodes[from].city,toCity:state.nodes[to].city,
    departures:departures ?? legacy.get(routeId) ?? 0,arrivals:arrivals ?? 0
  }));
}

// Anonymous route progress only. A caller must independently match routeId
// with a verified road path. A timer by itself cannot prove street position.
export function supplyChainTraffic(state) {
  const traffic = [];
  for (const v of state.vehicles) {
    const t = v.trip;
    if (!t || state.now < t.departedAt || state.now >= t.returnAt) continue;
    const returning = state.now >= t.due;
    const departedAt = returning ? t.due : t.departedAt;
    const due = returning ? t.returnAt : t.due;
    traffic.push({id:'supply:'+t.id,vehicleId:v.id,style:v.style,routeId:t.routeId,km:t.km,
      fromCity:state.nodes[returning ? t.to : t.from].city,
      toCity:state.nodes[returning ? t.from : t.to].city,
      departedAt,due,returning,progress:(state.now-departedAt)/(due-departedAt)});
  }
  return traffic;
}
