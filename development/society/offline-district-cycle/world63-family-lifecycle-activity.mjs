// Private projection for one isolated roster snapshot. Schedules specify
// departures at the platform, never a boarding, fare, trip completion or job.
// Reproject if any roster, housing, shift or vehicle assignment changes.
const nat=n=>Number.isSafeInteger(n) && n>=0;
const key=v=>typeof v==='string' && v.length>0 && v.length<=512 && v.trim()===v;
function check(ok,message) { if(!ok) throw new RangeError('family activity: '+message); }

export function projectFamilyActivity(snapshot,{
  worldMs,endMs=worldMs+60000,bindings=[],privateCarCids=[],busyCids=[]
}={}) {
  check(snapshot?.scope==='isolated-world63-family-lifecycle-v1' && snapshot.formal===false &&
    snapshot.authorizesPayment===false && snapshot.authorizesHousingRights===false &&
    key(snapshot.epochId) && snapshot.epochId.startsWith('synthetic.') && nat(snapshot.epochAt) &&
    nat(snapshot.revision) && nat(snapshot.worldVersion) && snapshot.worldVersion>0 &&
    Array.isArray(snapshot.households) && snapshot.households.length>0,'isolated snapshot required');
  check(nat(worldMs) && worldMs===snapshot.processedWorldMs && worldMs>=snapshot.epochAt &&
    nat(endMs) && endMs>worldMs,'clock or snapshot mismatch');
  check(Array.isArray(bindings) && Array.isArray(privateCarCids) && privateCarCids.every(key) &&
    Array.isArray(busyCids) && busyCids.every(key),'invalid bindings or exclusions');
  const excluded=new Set([...privateCarCids,...busyCids]);
  const people=new Map(),areas=new Map(),homes=new Set(),families=new Set(),ordinals=new Set();
  let mealDemand=0;
  for(const h of snapshot.households) {
    const food=h.basket?.needs?.food;
    check(key(h.householdId) && key(h.district) && key(h.homeId) && !homes.has(h.homeId) &&
      !families.has(h.householdId) && h.basket?.key===h.householdId && h.basket.count===1 &&
      Array.isArray(h.members) && h.members.length>0 && h.members.length===h.counts?.people &&
      food===h.members.length,'inconsistent household');
    homes.add(h.homeId);
    families.add(h.householdId);
    const d=areas.get(h.district)??{population:0,households:0,mealDemand:0,commuters:0};
    areas.set(h.district,d);
    d.households++;
    d.population+=h.members.length;
    d.mealDemand+=food;
    mealDemand+=food;
    for(const m of h.members) {
      check(nat(m?.generation) && m.generation>0,'missing member generation');
      check(key(m.cid) && !people.has(m.cid) && nat(m.ordinal) && m.ordinal>0 &&
        !ordinals.has(m.ordinal) && m.household===h.householdId &&
        (m.homeId===null || m.homeId===h.homeId),'duplicate or inconsistent member');
      ordinals.add(m.ordinal);
      people.set(m.cid,{m,district:h.district});
    }
  }
  check(snapshot.national?.people===people.size && snapshot.national.households===families.size &&
    areas.size===Object.keys(snapshot.districts??{}).length,'population totals');
  for(const [id,row] of areas) {
    check(snapshot.districts[id]?.people===row.population &&
      snapshot.districts[id]?.households===row.households,'district totals');
  }

  const trips=new Map(),commuters=new Set();
  for(const b of bindings) {
    const {m,district}=people.get(b?.cid)??{};
    // Old home, changed assignment, removed roster or undated age cannot
    // schedule travel. A pending resident is counted for meals only.
    if(!m || m.generation!==b.generation || !key(m.homeId) || m.homeId!==b.homeId ||
      district!==b.district || m.retired!==false || m.lifeState!=='active' ||
      !nat(m.age) || m.age<18 || !key(m.occupation?.assignmentId) ||
      m.occupation.assignmentId!==b.assignmentId || excluded.has(m.cid)) continue;
    for(const leg of [b.outbound,b.inbound]) {
      if(leg==null) continue;
      check(nat(leg.atMs) && key(leg.service) && key(leg.from) && key(leg.to) &&
        leg.from!==leg.to,'invalid directed journey');
      if(leg.atMs<worldMs || leg.atMs>=endMs) continue;
      const {atMs,service,from,to}=leg;
      // Stable across observation windows, refreshes and unrelated changes.
      // A second route for this person at this instant cannot silently win.
      const id=['family',snapshot.epochId,snapshot.epochAt,m.ordinal,m.generation,atMs].join(':');
      const prior=trips.get(id);
      if(prior) {
        check(prior.service===service && prior.from===from && prior.to===to,'conflicting departure');
        continue;
      }
      trips.set(id,{id,cid:m.cid,count:1,service,from,to,atMs});
      if(!commuters.has(m.cid)) {
        commuters.add(m.cid);
        areas.get(district).commuters++;
      }
    }
  }
  const arrivals=[...trips.values()].sort((a,b)=>a.atMs-b.atMs || (a.id<b.id?-1:1));
  // One daily basket requirement per resident. This is a level, not an
  // increment per projection. A round trip counts as one unique commuter.
  return {worldMs,endMs,population:people.size,mealDemand,
    mealDay:Math.floor((worldMs+28800000)/86400000),districts:Object.fromEntries(areas),arrivals};
}
