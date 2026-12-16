// Isolated server harness: no HTTP route or production binding. Uses the existing
// society_world snapshot, version guard and receipts; housing does not own money.
import {readSharedClock} from '../society/authority-read.mjs';
import {readState,writeState} from '../society/storage.mjs';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {cities,shiftMs} from '../../site/city2d-jobs.js';

const int=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==='string'&&s.length>0&&s.length<=180;
const deny=code=>({ok:false,code});
const validUnit=n=>int(n)&&!!wards[n];
const codeFor=n=>cities[apartment(n)?.city]?.id;
const keys=['cityId','districtId','geoVersion','buildingId','placeRevision','sourcePlotId'];
const same=(a,b)=>!!a&&!!b&&keys.every(key=>a[key]===b[key]);

export async function applyIsolatedHousing(env,principal,request,providers={}) {
  if (env?.SOCIETY!=='sandbox') return deny('isolation-required');
  const {action,requestId,tenant,unit,from,until}=request??{};
  if (!text(principal)||(typeof requestId!=='string'||!/^[-a-zA-Z0-9]{8,64}$/.test(requestId))||
      !['bind','move'].includes(action)||!validUnit(unit)||
      (action==='move'&&(!text(tenant)||!validUnit(from)||from===unit||!int(until))))
    return deny('invalid-request');
  const command=Object.freeze(action==='bind'?{type:'isolated-housing-bind',unit}:
    {type:'isolated-housing-move',tenant,from,unit,until});
  const raw=JSON.stringify(command);
  if (typeof providers.authorize!=='function'||
      await providers.authorize(Object.freeze({principal,...command}))!==true) return deny('not-authorized');
  if (typeof providers.readPlacement!=='function') return deny('placement-provider-missing');
  const clockResult=await readSharedClock(env);
  if (!clockResult.ok) return deny(clockResult.code);
  const {clock}=clockResult;
  if (clock.paused) return deny('world-paused');
  const currentTick=Math.floor(clock.worldMs/shiftMs);
  const db=env.XILE_DB;
  const query=(sql,...args)=>db.prepare(sql).bind(...args);
  async function locate(n) {
    const p=await providers.readPlacement(n,Object.freeze({eventId:requestId,clock}));
    if (!p?.ok||p.status!=='candidate'||p.canWrite!==false||p.cityId!==codeFor(n)||
        !int(p.placeRevision)||keys.filter(k=>k!=='placeRevision').some(k=>!text(p[k]))) return null;
    return Object.fromEntries(keys.map(k=>[k,p[k]]));
  }
  for (let attempt=0;attempt<5;attempt++) {
    const row=await readState(db);
    if (!row.state||!int(row.version)||!int(row.state.now)||!int(row.state.tick)) return deny('world-unavailable');
    if (row.state.now>clock.worldMs||row.state.tick>currentTick) return deny('clock-behind-state');
    const receipt=await query('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?',principal,requestId).first();
    if (receipt) {
      if (receipt.command!==raw) return deny('request-id-reused');
      if (row.version<receipt.version) continue;
      return {ok:true,replay:true,version:receipt.version};
    }
    const state=row.state;
    const refs=state.candidateHousingBindings??{};
    const to=await locate(unit);
    if (!to) return deny('destination-placement-missing');
    if (action==='bind') {
      if (refs[unit]&&!same(refs[unit],to)) return deny('unit-bind-conflict');
      state.candidateHousingBindings={...refs,[unit]:to};
    } else {
      const existing=state.people?.[tenant]?.lease;
      if (!existing||existing.unit!==from||existing.until!==until||
          existing.city!==apartment(from).city||until<=currentTick) return deny('lease-changed-or-expired');
      if (!same(refs[unit],to)||!same(refs[from],await locate(from))) return deny('stale-or-missing-unit-binding');
      if (refs[from].cityId!==to.cityId||refs[from].geoVersion!==to.geoVersion) return deny('unsupported-cross-city-move');
      if (Object.values(state.people).some(person=>person.lease?.unit===unit&&person.lease.until>currentTick))
        return deny('destination-occupied');
      state.people[tenant].lease={...existing,unit,city:apartment(unit).city};
    }
    // Recheck after provider awaits so a pause/change during lookup cannot commit.
    const latest=await readSharedClock(env);
    if (!latest.ok) return deny(latest.code);
    if (latest.clock.paused) return deny('world-paused');
    if (latest.clock.revision!==clock.revision||latest.clock.worldMs<clock.worldMs||
        Math.floor(latest.clock.worldMs/shiftMs)!==currentTick) return deny('clock-changed');
    const version=row.version+1;
    try {
      await db.batch([
        query('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',principal,requestId,raw,0,version,clock.worldMs),
        ...writeState(db,state,version,row.previous)
      ]);
      return {ok:true,replay:false,version};
    } catch(error) {
      if (/society_conflict|UNIQUE constraint/.test(String(error?.message))) continue;
      throw error;
    }
  }
  return deny('world-conflict');
}
