/** Browser-safe building interaction contract. Interior geometry stays lazy. */

export const INTERACTION_SCHEMA = 'xile-city-building-interaction-v1';

const ACTIONS = Object.freeze({
  residential: [['enter', '进入住宅', 'resident-or-guest'], ['rest', '休息', 'resident']],
  retail: [['enter', '进入商店', 'public'], ['browse', '浏览商品', 'public'], ['checkout', '结账', 'public']],
  office: [['enter', '进入办公楼', 'permissioned'], ['reception', '前往前台', 'public']],
  education: [['enter', '进入校园', 'student-or-staff'], ['class', '前往教室', 'student-or-staff']],
  healthcare: [['enter', '进入医院', 'patient-or-staff'], ['check-in', '挂号', 'patient-or-staff']],
  industrial: [['enter', '进入工业设施', 'staff'], ['loading', '前往装卸区', 'staff']],
  civic: [['enter', '进入公共服务设施', 'public'], ['service', '办理服务', 'public']],
  station: [['enter', '进入车站', 'public'], ['ticket', '购票', 'public'], ['platform', '前往站台', 'ticketed-public']],
  hotel: [['enter', '进入酒店', 'public'], ['check-in', '办理入住', 'guest-or-staff']],
  park: [['enter', '进入公园', 'public'], ['viewpoint', '使用观景点', 'public']]
});

export function createBuildingInteractionProfile(building, { interiorId = `${building?.buildingId || 'building'}-interior-lazy` } = {}) {
  if (!building?.buildingId || !building?.use) throw new TypeError('a functional building is required');
  const actions = ACTIONS[building.use] || ACTIONS.civic;
  return {
    schema: INTERACTION_SCHEMA,
    schemaVersion: 1,
    buildingId: building.buildingId,
    use: building.use,
    interiorId,
    entry: building.entrances?.[0] ? { ...building.entrances[0], action: 'enter', access: building.entrances[0].access || 'public' } : { action: 'enter', access: 'public' },
    interactions: actions.map(([action, label, access], index) => ({ interactionId: `${building.buildingId}-action-${String(index + 1).padStart(2, '0')}`, action, label, access, floorNumber: index ? Math.min(building.floors || 1, index + 1) : 1, lazy: true })),
    permissions: [...new Set(actions.map(action => action[2]))]
  };
}

export function interactWithBuilding(profile, { requestId, interactionId, actorId = 'player-demo', role = 'public' } = {}) {
  if (!profile?.buildingId || !Array.isArray(profile.interactions)) throw new TypeError('a building interaction profile is required');
  if (!requestId) throw new TypeError('requestId is required for idempotent interaction');
  const interaction = profile.interactions.find(item => item.interactionId === interactionId) || profile.interactions[0];
  const allowed = interaction.access === 'public' || interaction.access === role || (interaction.access === 'resident-or-guest' && ['resident', 'guest'].includes(role)) || (interaction.access === 'student-or-staff' && ['student', 'staff'].includes(role)) || (interaction.access === 'patient-or-staff' && ['patient', 'staff'].includes(role)) || (interaction.access === 'guest-or-staff' && ['guest', 'staff'].includes(role)) || (interaction.access === 'ticketed-public' && role === 'ticketed-public');
  if (!allowed) return { accepted: false, requestId, actorId, buildingId: profile.buildingId, reason: 'permission-denied' };
  return { accepted: true, requestId, actorId, buildingId: profile.buildingId, interactionId: interaction.interactionId, action: interaction.action, interiorId: profile.interiorId, lazyLoad: true };
}

