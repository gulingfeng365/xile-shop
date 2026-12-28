// Fixed route and private binding selection. No trust in a client role,
// arbitrary selection, identity, price, or clock. Page marking is tied to
// the existing authenticated UID and the explicit, unambiguous QA page flag.
export const serviceMode='isolated-nonplayer-v1';
const specs=Object.freeze({
 clinic:Object.freeze({kind:'clinic',path:'/api/world/world63/pop-service-pilot/clinic',flag:'pop-clinic-pilot',otherFlag:'pop-cleaning-pilot',db:'POP_CLINIC_PILOT_DB',prefix:'WORLD63_POP_CLINIC_',pilotId:'trial-clinic-city1',epoch:'synthetic.pop.clinic.city1.v1'}),
 cleaning:Object.freeze({kind:'cleaning',path:'/api/world/world63/pop-service-pilot/cleaning',flag:'pop-cleaning-pilot',otherFlag:'pop-clinic-pilot',db:'POP_CLEANING_PILOT_DB',prefix:'WORLD63_POP_CLEANING_',pilotId:'trial-cleaning-city1',epoch:'synthetic.pop.cleaning.city1.v1'})
});
export function serviceRoleForPath(path){
 return path===specs.clinic.path?'clinic':path===specs.cleaning.path?'cleaning':null;
}
export function serviceEndpoint(kind){return Object.hasOwn(specs,kind)?specs[kind].path:null}
export function serviceBinding(env,kind){
 if(!env||!Object.hasOwn(specs,kind))return null;
 const s=specs[kind],other=specs[kind==='clinic'?'cleaning':'clinic'],db=env[s.db],uid=env[s.prefix+'UID'];
 if(env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env[s.prefix+'ACTIVE']!==serviceMode||env[s.prefix+'ID']!==s.pilotId||env[s.prefix+'EPOCH']!==s.epoch||
    typeof uid!=='string'||!uid||!db?.prepare||!db?.batch||!env.XILE_DB?.prepare||!env.WORLD_CLOCK?.fetch||db===env.XILE_DB||db===env.POP_PILOT_DB||db===env[other.db])return null;
 return {kind,db,uid,pilotId:s.pilotId,epoch:s.epoch};
}
export function servicePageKind(url,env,authenticatedUid){
 if(url?.pathname!=='/open-world'||typeof authenticatedUid!=='string'||!authenticatedUid)return null;
 const q=url.searchParams;
 if(q.has('pop-pilot')||q.has('pop-service-pilot'))return null;
 for(const s of Object.values(specs)){
  if(q.getAll(s.flag).length===1&&q.get(s.flag)==='1'&&!q.has(s.otherFlag)&&serviceBinding(env,s.kind)?.uid===authenticatedUid)return s.kind;
 }
 return null;
}
