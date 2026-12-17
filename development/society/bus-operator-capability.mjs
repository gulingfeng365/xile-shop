// Read-only contract for actual city-bus routes. The catalog is supplied by the
// server, not the route planner client. The authority adapter must return a
// single trusted snapshot of the clock, verified grants and current firms.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,95}$/.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0;
const city=v=>Number.isInteger(v)&&v>=0&&v<63;
const whole=(row,key)=>Object.hasOwn(row??{},key);
function output(routeId,status,extra={}){
 return Object.freeze({routeId,status,mayOperate:status==='authorized',...extra})
}
export function makeBusOperatorCapabilityReader({officialCityBusRoutes,readVerifiedAuthority}){
 if(!Array.isArray(officialCityBusRoutes)||typeof readVerifiedAuthority!=='function')throw Error('Invalid bus authority dependencies');
 const catalog=new Map();
 for(const route of officialCityBusRoutes){
  if(!id(route?.key)||route.mode!=='公交'||!Array.isArray(route.stops)||route.stops.length<2||
     !city(route.stops[0]?.city)||!route.stops.every(stop=>stop?.city===route.stops[0].city)||
     catalog.has(route.key))throw Error('Invalid official city bus route');
  catalog.set(route.key,route.stops[0].city);
 }
 return async function readBusOperator(routeId){
  if(!id(routeId)||!catalog.has(routeId))return output(id(routeId)?routeId:null,'unknown-route');
  const cityId=catalog.get(routeId);
  let snapshot;
  try{snapshot=await readVerifiedAuthority({routeId,cityId})}catch{return output(routeId,'authority-unavailable')}
  if(!time(snapshot?.worldNowMs)||!Array.isArray(snapshot.grants)||!Array.isArray(snapshot.firms))
   return output(routeId,'authority-unavailable');
  const now=snapshot.worldNowMs;
  const routeGrants=snapshot.grants.filter(g=>g?.routeId===routeId);
  // Do not silently discard a corrupt approval for this route, or turn an old
  // / revoked grant into an active operator. Upper bounds are exclusive.
  if(routeGrants.some(g=>!id(g.id)||!id(g.firmId)||g.cityId!==cityId||
    !time(g.fromMs)||!time(g.untilMs)||g.untilMs<=g.fromMs||
    !whole(g,'revokedMs')||(g.revokedMs!==null&&!time(g.revokedMs))))
   return output(routeId,'authority-unavailable');
  const active=routeGrants.filter(g=>g.fromMs<=now&&now<g.untilMs&&(g.revokedMs===null||now<g.revokedMs));
  if(active.length===0)return output(routeId,'no-authority');
  if(active.length!==1)return output(routeId,'ambiguous-authority');
  const grant=active[0];
  const firms=snapshot.firms.filter(f=>f?.id===grant.firmId);
  if(firms.length>1)return output(routeId,'authority-unavailable');
  const firm=firms[0];
  if(!firm||firm.status!=='operating')return output(routeId,'firm-unavailable');
  return output(routeId,'authorized',{firmId:grant.firmId,grantId:grant.id});
 }
}
