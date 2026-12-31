// Candidate building inventory. The design namespace is intentionally disjoint
// from street addresses. A design unit is neither an additional on-map property
// nor evidence of occupancy, a deed, a tenancy or permission to allocate.
const kinds = ['main','satellite','town','village','hamlet','dispersed'];
const types = ['detached','low-rise','high-rise'];
const indexes = new WeakMap();
const sum = a => a.reduce((x,y) => x+y,0);
const capacity = (type,levels,perFloor) => type === 0 ? 1 : levels[type]*perFloor[type];
const valid = (n,count) => Number.isSafeInteger(n) && n >= 0 && n < count;

function unpack(snapshot,row) {
  const [start,districtIndex,kindIndex,serial,name,center,homes,addedHomes,levels,perFloor,
    bySize,singleTenants,multiTenants,occupancyPercent] = row;
  const kind = kinds[kindIndex];
  const settlementId = snapshot.cityId+'/'+kind+'/'+String(serial).padStart(4,'0');
  const locality = kindIndex < 3 ? 'urban' : 'rural';
  const baseUnits = sum(homes.map((n,t) => n*capacity(t,levels,perFloor)));
  const addedUnits = sum(addedHomes.map((n,t) => n*capacity(t,levels,perFloor)));
  const floors = sum(homes.map((n,t) => (n+addedHomes[t])*levels[t]));
  const units = baseUnits + addedUnits;
  const households = sum(bySize), people = sum(bySize.map((n,i) => n*(i+1)));
  const tenantTarget = singleTenants + multiTenants;
  const spare = Math.max(0,units-households);
  return {start,city:snapshot.city,settlementId,district:snapshot.districts[districtIndex].district,
    name,kind,locality,center,homes,addedHomes,levels,perFloor,occupancyPercent,
    bySize,people,households,singleHouseholds:bySize[0],multiHouseholds:households-bySize[0],
    singleTenants,multiTenants,tenantTarget,ownerTarget:households-tenantTarget,
    baseUnits,addedUnits,units,buildings:sum(homes)+sum(addedHomes),addedBuildings:sum(addedHomes),
    floors,beds:people+spare,spare,shortage:Math.max(0,households-units),
    onMap:false,mayAllocate:false,mayEnter:false,mayRegister:false,maySignLease:false};
}

// Only decode selected cities. Each settlement takes constant space even for
// a capital with over a million units. Snapshots are read-only once constructed.
function index(snapshot) {
  let cache = indexes.get(snapshot);
  if (!cache) {
    const rows = snapshot.rows.map(row => unpack(snapshot,row));
    const lookup = new Map(rows.map(r => [r.settlementId,r]));
    cache = {rows,lookup};
    indexes.set(snapshot,cache);
  }
  return cache;
}
export function settlements(snapshot) {
  return index(snapshot).rows.map(r => ({...r,center:[...r.center],homes:[...r.homes],
    addedHomes:[...r.addedHomes],levels:[...r.levels],perFloor:[...r.perFloor],bySize:[...r.bySize]}));
}

// Original buildings precede infill, so expanding a settlement does not
// renumber the original homes. A detached duplex has one street-level door,
// and upper floors are internal to that same home.
function locate(row, number, byBuilding) {
  let building = 1, first = row.start;
  for (const counts of [row.homes,row.addedHomes]) {
    for (let t=0; t<3; t++) {
      const count = counts[t], width = capacity(t,row.levels,row.perFloor);
      const offset = byBuilding ? number-building : Math.floor((number-first)/width);
      if (valid(offset,count)) {
        return {building:building+offset,first:first+offset*width,levels:row.levels[t],
          perFloor:row.perFloor[t],type:types[t],added:counts===row.addedHomes,units:width};
      }
      building += count;
      first += count*width;
    }
  }
  return null;
}

export function buildingAt(snapshot,settlementId,building) {
  const row = index(snapshot).lookup.get(settlementId);
  if (!row || !Number.isSafeInteger(building) || building<1) return null;
  return locate(row,building,true);
}

// Evenly spread each quota over the remaining slots. A change in cumulative
// counts tags exactly one address. No household, person or lease is selected.
const before = (slot,quota,total) => Math.floor(slot*quota/total);
function plan(row,slot) {
  const used = before(slot,row.households,row.units);
  if (used===before(slot+1,row.households,row.units)) return {beds:1,tenure:'reserve'};
  let rank = used, remaining = row.households;
  for (let i=0; i<4; i++) {
    const n = row.bySize[i], previous = before(rank,n,remaining);
    if (previous !== before(rank+1,n,remaining)) {
      const offset = i===0 ? 0 : row.multiHouseholds-remaining;
      const quota = i===0 ? row.singleTenants : row.multiTenants;
      const total = i===0 ? row.singleHouseholds : row.multiHouseholds;
      const rental = before(offset+previous,quota,total)!==before(offset+previous+1,quota,total);
      return {beds:i+1,tenure:rental?'rental':'owned'};
    }
    rank -= previous;
    remaining -= n;
  }
  throw new Error('Inconsistent household size quota');
}

function unit(row,b,num) {
  const slot = num-b.first, floor = 1+Math.floor(slot/b.perFloor);
  const room = floor*100+1+slot%b.perFloor;
  const homeId = 'design/'+row.settlementId+'/B'+b.building+'#'+room;
  const {beds,tenure} = plan(row,num-row.start);
  return {homeId,index:num,city:row.city,district:row.district,settlementId:row.settlementId,
    name:row.name,kind:row.kind,locality:row.locality,center:[...row.center],
    building:b.building,type:b.type,levels:b.levels,added:b.added,
    floor,room,beds,tenure,tenureIsPlan:true,onMap:false,mayAllocate:false,
    mayEnter:false,mayRegister:false,maySignLease:false,rightsAssigned:false,
    actualOwnership:null,actualTenancy:null,actualOccupants:null,actualVacancy:null};
}

// Zero-based index within a city. Building, floor and door numbers are one-based.
export function homeAt(snapshot,num) {
  if (!valid(num,snapshot.summary.units)) return null;
  const {rows} = index(snapshot);
  let lo=0,hi=rows.length;
  while (lo+1<hi) {
    const mid = Math.floor((lo+hi)/2);
    if (rows[mid].start<=num) lo=mid;
    else hi=mid;
  }
  const row=rows[lo];
  return unit(row,locate(row,num,false),num);
}

export function resolveHome(snapshot,homeId) {
  if (typeof homeId!=='string' || homeId.length>128) return null;
  const match = /^design\/(.+)\/B([1-9]\d*)#([1-9]\d{2,4})$/.exec(homeId);
  if (!match) return null;
  const row=index(snapshot).lookup.get(match[1]);
  if (!row) return null;
  const b=locate(row,Number(match[2]),true);
  if (!b) return null;
  const room=Number(match[3]),floor=Math.floor(room/100),door=room%100;
  const slot=(floor-1)*b.perFloor+door-1;
  if (door<1 || door>b.perFloor || !valid(slot,b.units)) return null;
  const result = unit(row,b,b.first+slot);
  return result.homeId===homeId ? result : null;
}
