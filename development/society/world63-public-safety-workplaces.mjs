// Optional G09 #550 contract. No mandatory import of an unmerged map file.
// The same station ID, side, street foot, indoor landing and actual role
// desks must agree before a supplied workplace owner can confirm the site.
import {safetyStation} from './world63-public-safety-planning.mjs';
import {atDesk,insideDoor,responseProfile} from './world63-public-safety-authority.mjs';
const equal = (a,b) => Array.isArray(a) && a.length === 2 && a.every((v,i)=>v === b[i]);
export function approvedSafetySpace(map,city,kind,api) {
  const venue = safetyStation(map,city,kind);
  if (!venue || typeof api?.workplaceSpace !== 'function') return null;
  const site = api.workplaceSpace(map,venue.plotId,1);
  if (!site || site.scope !== 'world63-workplace-v1' || site.city !== city || site.sector !== 1 ||
      site.plotId !== venue.plotId || site.room !== venue.room || site.floor !== 1 ||
      site.type !== (kind === 'police' ? 'district' : 'fire') ||
      site.entrance?.room !== 'street' || site.entrance.facing !== venue.facing ||
      !equal(site.entrance.position,venue.door) || !equal(site.landing,insideDoor) ||
      !Array.isArray(site.stations) || site.stations.length > 48) return null;
  const assigned = (role,point,key) => site.stations.some(s=>s.room === site.room &&
    s.key === key && s.roles?.includes(role) && equal(s.position,point));
  if (kind === 'fire') {
    for (const key of ['extra:firefighter','extra:rescue-worker']) {
      if (!assigned(key,atDesk,'service') ||
          !assigned(key,responseProfile(key).workPoint,key === 'extra:firefighter' ? 'fire' : 'rescue')) return null;
    }
  } else if (!assigned('base:0',atDesk,'service')) return null;
  return site;
}
export function verifySafetySeat(map,city,member,api) {
  const space = approvedSafetySpace(map,city,member.kind,api);
  return !!space?.stations.some(s=>s.room === space.room && s.roles?.includes(member.key) &&
    equal(s.position,member.desk));
}
