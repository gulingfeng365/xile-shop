export const lifecycleEndpoint='/api/world63/occupation-lifecycle-pilot';
export function lifecycleBinding(env){
 const db=env?.POP_LIFECYCLE_DB,uid=env?.WORLD63_POP_LIFECYCLE_UID;
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||env?.WORLD63_POP_LIFECYCLE_ACTIVE!=='isolated-pop-lifecycle-clock-v1'||env?.WORLD63_POP_LIFECYCLE_ID!=='trial-pop-lifecycle-national'||env?.WORLD63_POP_LIFECYCLE_EPOCH!=='synthetic.pop.lifecycle.national.v1'||typeof uid!=='string'||!uid||!db?.prepare||!db?.batch||!env.XILE_DB?.prepare||db===env.XILE_DB||db===env.POP_PILOT_DB||db===env.POP_CLINIC_PILOT_DB||db===env.POP_CLEANING_PILOT_DB||db===env.POP_MARKET_PILOT_DB)return null;
 return {uid,db};
}
export function lifecyclePage(url,env,uid){
 const q=url.searchParams;
 return url.pathname==='/open-world'&&q.getAll('pop-lifecycle-pilot').length===1&&q.get('pop-lifecycle-pilot')==='1'&&!['pop-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-service-pilot','pop-market-pilot'].some(k=>q.has(k))&&!!uid&&lifecycleBinding(env)?.uid===uid;
}
