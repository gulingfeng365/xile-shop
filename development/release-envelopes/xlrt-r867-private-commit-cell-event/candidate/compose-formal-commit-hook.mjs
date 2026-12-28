// Pure exact source composition. Shared runtime owner must supply actual
// trusted private publisher and execution-context defer; no new public API.
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('unique original gateway anchor absent');return s.replace(a,b)};
export function composeFormalCommitHook(source){
 let s=one(source,'{authorize,readAuthority}){','{authorize,readAuthority,onCommittedMotion=null}){');
 s=one(s,'readFixedInitialSceneCandidate=async()=>null}){','readFixedInitialSceneCandidate=async()=>null,onCommittedMotion=null}){');
 s=one(s,'return async(request,env)=>{\n  const url=new URL(request.url);if(url.pathname!==formalEncounterPath','return async(request,env,defer=null)=>{\n  const url=new URL(request.url);if(url.pathname!==formalEncounterPath');
 s=one(s,'  return reply(r,r.ok?200:r.receiptSaved||r.recoverable?202:409);','  if(input?.op===\'step\'&&r?.ok===true&&r.replayed===false&&typeof defer===\'function\'&&typeof onCommittedMotion?.queue===\'function\'){try{onCommittedMotion.queue(request,env,{uid,q,input,result:r},defer)}catch{}}\n  return reply(r,r.ok?200:r.receiptSaved||r.recoverable?202:409);');
 s=one(s,'const fetchFormalEncounter=routes.createFormalEncounterGateway({authorize,','const fetchFormalEncounter=routes.createFormalEncounterGateway({authorize,onCommittedMotion,');
 return s
}
