// One named, externally attested service entrance. The map's neighborhood
// names and the census districts are different. Neither residence, distance,
// nor a numeric suffix on a civic plot confers jurisdiction.
import {directory} from '../../site/city2d-institutions.js';
import {territories} from '../../site/city2d-territories.js';
import {address, cities, shiftMs} from '../../site/city2d-jobs.js';
import {originY, width} from '../../site/city2d-region.js';
import {byCity} from '../../site/city2d-employment.js';
import {civicWorksite, scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {pilotSceneMap, pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {city, districtId, deny, reporter, sector, startClock} from './world63-public-safety-authority.mjs';
import {matchShiftScope, shiftRealm, shiftScope, windows} from './world63-public-safety-shift-authority.mjs';
import {safetyStation} from './world63-public-safety-planning.mjs';
import {responseTarget} from './world63-public-safety-walk.mjs';

export const approvedAidBootstrap = Symbol('approved-isolated-municipal-aid');
export const recipient = 'YD-XL-02-D02';
export const agreementType = 'single-entrance-mutual-aid-v1';
const zone = (id, parent) => territories.find(t => t.tier === 'district' && t.id === id && t.parentId === parent);
const department = id => directory(id).find(t => t.territory === id && t.id === id + '/police');
const key = s => typeof s === 'string' && /^[a-zA-Z0-9_.:-]{1,96}$/.test(s);
const pair = (a,b) => a?.length === 2 && a[0] === b[0] && a[1] === b[1];
function serviceArea(map) {
  const parent = cities[city].id, coordinating = department(parent);
  const from = zone(districtId, parent), to = zone(recipient, parent);
  const sending = department(districtId), receiving = department(recipient);
  if (!from || !to || !coordinating || sending?.coordination !== coordinating.id ||
      receiving?.coordination !== coordinating.id || from.id === to.id ||
      ![from,to].every(t => byCity[city].some(r => r.sector === sector && r.id === t.id && r.name === t.name)))
    return null;
  const site = address(city, 3), tile = map.at(site.i * width, originY(site.j));
  const lot = tile.lots.find(p => p.plotId === site.id && p.city === city && p.sector === 3);
  const entrance = tile.stops?.[site.id]?.slice(0,2), spot = entrance && map.at(...entrance);
  if (!lot || lot.closed || lot.site || !entrance || !entrance.every(Number.isSafeInteger) ||
      !civicWorksite(map,{city,sector:3,plotId:site.id,floor:1}) ||
      (spot?.place?.area?.city ?? spot?.place?.city ?? spot?.urbanCity) !== city ||
      !pilotScenePath(map,'street',city,entrance,entrance)) return null;
  const starts = scheduleIntent(windows,1,startClock)?.shiftStart;
  const ends = scheduleIntent(windows,0,startClock)?.shiftStart + shiftMs;
  return {sending:sending.id,receiving:receiving.id,coordinating:coordinating.id,from:from.name,to:to.name,
    plotId:site.id,entrance,place:lot.name,starts,ends};
}
// Check both signatures, the site and route before admitting any new
// combined-trial identity. The returned closure is operator-only.
export function prepareAid(scope, approval, authority) {
  if (authority !== approvedAidBootstrap || !matchShiftScope(scope) || approval?.version !== agreementType ||
      approval.isolated !== true || approval.approved !== true || approval.city !== city ||
      approval.limitOut !== 1 || approval.retained !== 3 || approval.receiving?.availableResponders !== 0 ||
      approval.receiving.approved !== true || approval.sending?.approved !== true ||
      ![approval.id,approval.sending.receipt,approval.receiving.receipt].every(key) ||
      new Set([approval.id,approval.sending.receipt,approval.receiving.receipt]).size !== 3)
    return deny('two-district-approval-required');
  const map = pilotSceneMap(), a = serviceArea(map);
  if (!a || approval.sending.department !== a.sending || approval.receiving.department !== a.receiving ||
      approval.coordinating !== a.coordinating || approval.starts !== a.starts || approval.ends !== a.ends ||
      approval.plotId !== a.plotId || !pair(approval.entrance,a.entrance)) return deny('outside-approved-area');
  const home = readLocalResidentEvidence({city,localId:reporter}), station = safetyStation(map,city,'police');
  if (!station || !home.ok || home.home.plotId === a.plotId ||
      !pilotScenePath(map,'street',city,home.home.door,a.entrance)) return deny('aid-route-unavailable');
  try {
    const target = responseTarget(map,station,a.entrance);
    if (!pilotScenePath(map,'street',city,target,station.door)) return deny('aid-return-unavailable');
  } catch { return deny('aid-return-unavailable'); }
  const {id,limitOut,retained} = approval;
  const requesting = approval.receiving.receipt, sending = approval.sending.receipt;
  return async db => {
    try {
      const r = await db.prepare(`INSERT INTO pop_pilot_safety_shift_aid SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?
        WHERE ` + shiftRealm + ' RETURNING agreement').bind(shiftScope.epoch,id,
        requesting,sending,a.receiving,a.sending,a.coordinating,a.plotId,
        ...a.entrance,a.starts,a.ends,limitOut,retained).first();
      if (r?.agreement === id)
        return {ok:true,synthetic:true,formal:false,site:a.plotId,limitOut,retained};
    } catch { return deny('fresh-aid-store-required'); }
    return deny('aid-authority-unavailable');
  };
}
export async function bootstrapAid(db, scope, approval, authority) {
  const prepared = prepareAid(scope,approval,authority);
  return typeof prepared === 'function' ? prepared(db) : prepared;
}

// Read-only source for the current head. The signed agreement authorizes at
// most one departure; it cannot make an unqualified or absent worker available.
export async function readAgreement(f) {
  const a = serviceArea(f.map);
  if (!a) return null;
  const row = await f.db.prepare(`SELECT * FROM pop_pilot_safety_shift_aid WHERE epoch=?
    AND (SELECT count(*) FROM pop_pilot_safety_shift_aid)=1
    AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN (
      'pop_pilot_safety_shift_aid_gate','pop_pilot_safety_shift_aid_fixed',
      'pop_pilot_safety_shift_aid_initial','pop_pilot_safety_shift_aid_keep'))=4`).bind(shiftScope.epoch).first();
  if (!row || !key(row.agreement) || !key(row.requesting_receipt) || !key(row.sending_receipt) ||
      row.requesting_receipt === row.sending_receipt || row.sending !== a.sending || row.receiving !== a.receiving ||
      row.coordinating !== a.coordinating || row.incident_site !== a.plotId || row.starts !== a.starts ||
      row.ends !== a.ends || row.limit_out !== 1 || row.retained !== 3 ||
      !pair(a.entrance,[row.door_x,row.door_y])) return null;
  return {...a,id:row.agreement,max:row.limit_out,retained:row.retained};
}
