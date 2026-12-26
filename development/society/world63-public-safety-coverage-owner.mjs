// Optional replacement for the original gateway's pilot factory ONLY.
// The gateway still owns authorization, routing, request size and selection.
// No second path, no new session, no database upgrade.
import {byCity} from '../../site/city2d-employment.js';
import {city, districtId, deny} from './world63-public-safety-authority.mjs';
import {createSafetyPilot as existing} from './world63-public-safety-pilot.mjs';
import {createSafetyDispatch} from './world63-public-safety-dispatch.mjs';
export {safetyCommands} from './world63-public-safety-pilot.mjs';

const region = Object.freeze({city,districtId});
const districtName = byCity[city]?.find(d=>d.id === districtId && d.sector === 1)?.name;
const kind = op => op === 'dispatch-call' ? 'police' : op === 'crew-dispatch' ? 'fire' : null;
const seatStages = new Set(['quiet','ready','queued','reviewed']);
const inspect = s => s.capabilities.some(kind) || seatStages.has(s.stage) &&
  !s.capabilities.some(op=>op === 'advance-commute' || op === 'wait-for-shift') ||
  s.stage === 'arrived' && s.response?.stage === 'requested' && !s.capabilities.includes('crew-commute');

export function createSafetyPilot(db,scope,workplaces) {
  const owner = existing(db,scope);
  const district = createSafetyDispatch(db,scope,null,workplaces);
  async function project(s) {
    if (!s.ok || !inspect(s)) return s;
    const result = await district.view(region);
    if (!result.ok || result.selection !== s.selection || result.worldMs !== s.worldMs || !districtName)
      return deny('district-snapshot-unavailable');
    return {...s,capabilities:s.capabilities.filter(op=>!kind(op) || result.dispatchKind === kind(op)),
      coverage:{name:districtName,jurisdictionVerified:result.jurisdictionVerified,
        units:result.units.filter(u=>u.approvedSeats).map(u=>({kind:u.kind,registered:u.registered,
          signed:u.signed,onSite:u.onSite,dispatchEligible:u.dispatchEligible}))}};
  }
  async function action(op,q) {
    const target = kind(op);
    if (!target) return project(await owner.action(op,q));
    if (!q || Object.keys(q).length !== 2 || !Object.hasOwn(q,'selection') || !Object.hasOwn(q,'requestId'))
      return deny('invalid-command');
    // Derive the number from the owner. Even an old panel cannot send a
    // different case, a budget, a station, or a proposed staffing figure.
    const s = await owner.view();
    if (!s.ok || !s.call) return deny('no-current-call');
    const receipt = await district.dispatch(region,{...q,caseNumber:s.call.number,kind:target});
    if (!receipt.ok) return deny(receipt.reason);
    return project({...await owner.view(),replayed:receipt.replayed});
  }
  return Object.freeze({view:async()=>project(await owner.view()),action});
}
