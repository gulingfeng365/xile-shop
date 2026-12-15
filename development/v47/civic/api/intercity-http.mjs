// Pure HTTP adapter for the existing intercity planner. No clock, wallet or database access.
export const INTERCITY_PLAN_PATH = '/api/world/intercity-plan';
const queryKeys = new Set(['from','to','depart','maxTransfers']);
const areaId = /^YD(?:-[A-Z0-9]{1,24}){1,4}$/;
const unsigned = /^(?:0|[1-9][0-9]{0,6})$/;

function send(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: {
    'cache-control': 'public, max-age=120',
    'x-content-type-options': 'nosniff',
    'x-xile-intercity-api': 'planning-v1',
    ...headers
  } });
}
const fail = (error, status, headers) => send({error}, status, {'cache-control':'no-store',...headers});

export function createIntercityHttp({getPlanner}) {
  return async function handle(request) {
    const url = new URL(request.url);
    if (url.pathname !== INTERCITY_PLAN_PATH) return fail('NOT_FOUND',404);
    if (request.method !== 'GET') return fail('METHOD_NOT_ALLOWED',405,{allow:'GET'});
    const p = url.searchParams;
    if (url.search.length > 320 || [...p].some(([k])=>!queryKeys.has(k)||p.getAll(k).length!==1))
      return fail('INVALID_QUERY',400);
    const fromId = p.get('from'), toId = p.get('to');
    const rawDepart = p.get('depart'), rawMax = p.get('maxTransfers');
    if (!areaId.test(fromId ?? '') || !areaId.test(toId ?? '') || !unsigned.test(rawDepart ?? '') ||
      Number(rawDepart)>1_000_000 || (rawMax !== null && !/^[0-6]$/.test(rawMax)))
      return fail('INVALID_QUERY',400);
    try {
      const planner = await getPlanner();
      if (!planner.resolve(fromId) || !planner.resolve(toId)) return fail('UNKNOWN_ENDPOINT',404);
      const result = planner.plan({fromId,toId,departMinute:Number(rawDepart),
        maxTransfers:rawMax === null ? 4 : Number(rawMax)});
      return send({schema:'xile-intercity-api/1', ...result, bookable:false});
    } catch {
      return fail('PLANNER_UNAVAILABLE',503);
    }
  };
}
